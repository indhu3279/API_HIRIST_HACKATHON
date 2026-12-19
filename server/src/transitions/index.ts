import { Router, type Response } from 'express';
import { z } from 'zod';
import { MAX_PROFILE_SKILLS, type HistoryAnalysis, type Issue, type TransitionAnalysis } from '../../../shared/api.js';
import { ApiError, sendData } from '../http.js';
import { HiristError, resolveCity, resolveDomain, resolveProfileDomain, resolveSkills } from '../hirist/index.js';
import { rankPaths } from './ranking.js';
import { getPathTrend } from './trend.js';

type GetHistory = (sourceDomainId: string, signal?: AbortSignal) => Promise<HistoryAnalysis>;

const professionalTerm = z.string().trim().min(1).max(60).regex(/^[\p{L}\p{M}\p{N}.+#&()/'’ _-]+$/u);
const transitionInput = z.object({
  profile: z.object({
    currentRole: z.string().trim().min(1).max(150),
    currentDomain: z.string().trim().min(1).max(100),
    experienceYears: z.number().min(0).max(60).nullable(),
    skills: z.array(professionalTerm).min(1).max(MAX_PROFILE_SKILLS),
  }),
  preferences: z.object({ city: professionalTerm.nullable().optional() }).optional(),
});
const trendInput = z.object({
  domainId: z.string().min(1).max(50),
  city: professionalTerm.nullable().optional(),
});

const unavailableHistory: HistoryAnalysis = {
  status: 'unavailable', sourceDomain: null, cohortSize: null, switchBreakdown: null, transitions: [],
  explanation: 'Hirist switch history is temporarily unavailable.',
};

function providerFailure(error: unknown): ApiError {
  const code = error instanceof HiristError ? error.code : 'HIRIST_UNAVAILABLE';
  if (code === 'UPSTREAM_TIMEOUT') return new ApiError(504, code, 'Hirist took too long. Try loading paths again.', true);
  if (code === 'UPSTREAM_RATE_LIMITED') return new ApiError(503, code, 'Hirist is limiting requests. Try again shortly.', true);
  return new ApiError(503, code, 'Hirist evidence is temporarily unavailable. Try again shortly.', true);
}

function waitFor<T>(result: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new HiristError('UPSTREAM_TIMEOUT'));
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    void result.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

function responseSignals(res: Response, timeout: number) {
  const disconnect = new AbortController();
  res.once('close', () => disconnect.abort());
  return {
    disconnected: disconnect.signal,
    signal: AbortSignal.any([disconnect.signal, AbortSignal.timeout(timeout)]),
  };
}

export function createTransitionsRouter(getHistory?: GetHistory): Router {
  const router = Router();

  router.post('/api/transitions', async (req, res) => {
    const parsed = transitionInput.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(400, 'INVALID_INPUT', 'Confirm your role, domain, experience, skills and optional city before loading paths.');
    }
    const { profile, preferences } = parsed.data;
    const source = resolveProfileDomain(profile.currentDomain, profile.currentRole);
    if (!source) {
      throw new ApiError(422, 'DOMAIN_UNRECOGNISED', 'Switch Radar could not match your role to a supported job function. Edit Current domain in your profile, for example Full-Stack Development, Data Engineering, or Functional / Technical Consulting.', false, 'currentDomain');
    }

    const { signal, disconnected } = responseSignals(res, 90_000);
    const enteredCity = preferences?.city ?? null;
    const [skillMatches, city] = await waitFor(Promise.all([
      resolveSkills(profile.skills, signal), resolveCity(enteredCity, signal),
    ]), signal).catch(error => { throw providerFailure(error); });
    if (disconnected.aborted) return;
    if (enteredCity && !city) throw new ApiError(422, 'CITY_UNRECOGNISED', 'Edit your city and use an exact city supported by Hirist.', false, 'city');
    const resolvedSkills = [...new Set(skillMatches.flatMap(skill => skill.canonical ? [skill.canonical] : []))];
    const unmatchedSkills = skillMatches.filter(skill => !skill.canonical).map(skill => skill.entered);
    if (!resolvedSkills.length) {
      throw new ApiError(422, 'SKILLS_UNRECOGNISED', 'Edit your skills and include at least one skill Hirist recognizes.', false, 'skills');
    }

    const historyResult = getHistory
      ? waitFor(Promise.resolve().then(() => getHistory(source.id, signal)), signal).catch(() => unavailableHistory)
      : Promise.resolve(unavailableHistory);
    const rankingResult = rankPaths({ source, city, experienceYears: profile.experienceYears, skills: resolvedSkills }, signal);
    const [ranking, history] = await Promise.allSettled([rankingResult, historyResult]);
    if (disconnected.aborted) return;
    const historyData = history.status === 'fulfilled' ? history.value : unavailableHistory;
    if (ranking.status === 'rejected' && historyData.status === 'unavailable') throw providerFailure(ranking.reason);

    const issues: Issue[] = [];
    if (historyData.status === 'unavailable') issues.push({
      section: 'history', code: 'HISTORY_UNAVAILABLE', message: unavailableHistory.explanation!, retryable: true,
    });
    if (ranking.status === 'fulfilled') issues.push(...ranking.value.issues);
    else {
      const failure = providerFailure(ranking.reason);
      issues.push({ section: 'switchPaths', code: failure.code, message: failure.message, retryable: failure.retryable });
    }
    sendData<TransitionAnalysis>(res, {
      status: issues.length ? 'partial' : 'complete',
      paths: ranking.status === 'fulfilled' ? ranking.value.paths : [],
      history: historyData, resolvedSkills, unmatchedSkills, issues,
    });
  });

  router.post('/api/transitions/trend', async (req, res) => {
    const parsed = trendInput.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'INVALID_INPUT', 'Choose a supported switch path and optional city.');
    const domain = resolveDomain(parsed.data.domainId);
    if (!domain || domain.id !== parsed.data.domainId) throw new ApiError(422, 'DOMAIN_UNRECOGNISED', 'Choose a supported switch path.');
    const { signal, disconnected } = responseSignals(res, 30_000);
    const city = await waitFor(resolveCity(parsed.data.city ?? null, signal), signal)
      .catch(error => { throw providerFailure(error); });
    if (parsed.data.city && !city) throw new ApiError(422, 'CITY_UNRECOGNISED', 'Confirm a supported Hirist city.');
    const trend = await waitFor(getPathTrend(domain, city), signal).catch(error => { throw providerFailure(error); });
    if (!disconnected.aborted) sendData(res, trend);
  });

  return router;
}
