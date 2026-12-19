import { Router } from 'express';
import { z } from 'zod';
import {
  MARKET_BATCH_SIZE, MAX_PROFILE_SKILLS, type EvidenceScope, type MarketSkill,
  type Metric, type SkillMarketResponse, type SkillResolutionResponse,
} from '../../../shared/api.js';
import { callHiristTool, resolveCity, resolveSkills } from '../hirist/index.js';
import { ApiError, sendData } from '../http.js';

const filter = z.string().trim().min(1).max(60).regex(/^[\p{L}\p{M}\p{N}.+#&()/'’ _-]+$/u);
const cityFilter = filter.nullable().optional();
const requestSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('resolve'), skills: z.array(filter).max(MAX_PROFILE_SKILLS), city: cityFilter }).strict(),
  z.object({ mode: z.literal('market'), skills: z.array(filter).min(1).max(MARKET_BATCH_SIZE), city: cityFilter }).strict(),
]);

const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullish();
const insightSchema = z.object({
  skill: z.string(),
  city: z.string().nullable(),
  functional_area_id: z.number().nullable(),
  demand: z.object({
    active_jobs: count,
    total_jobs: count,
    monthly_postings: z.array(z.object({ month: z.string(), jobs: count })).nullish(),
  }).nullish(),
  supply: z.object({
    candidates: count,
    candidates_per_active_job: z.number().nonnegative().finite().nullish(),
  }).nullish(),
});

const unavailable: Metric = { value: null, evidence: null };
type MarketEvidence = Omit<MarketSkill, 'entered' | 'canonical' | 'status' | 'issue'>;
const cache = new Map<string, { expires: number; result: Promise<MarketEvidence> }>();
const TTL = 5 * 60_000;

function evidenceFor(skill: string, city: string | null): Promise<MarketEvidence> {
  const key = JSON.stringify([skill, city]);
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached.result;
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);

  const result = loadEvidence(skill, city);
  const entry = { expires: Date.now() + TTL, result };
  cache.set(key, entry);
  void result.catch(() => { if (cache.get(key) === entry) cache.delete(key); });
  return result;
}

async function loadEvidence(skill: string, city: string | null): Promise<MarketEvidence> {
  const raw = await callHiristTool('skill_market_insights', { skill, ...(city ? { city } : {}) },
    undefined, `Compare openings and candidate supply for ${skill}.`);
  const parsed = insightSchema.safeParse(raw);
  if (!parsed.success) throw new Error('Unrecognized skill market response');
  if (parsed.data.skill !== skill || parsed.data.city !== city || parsed.data.functional_area_id !== null) {
    throw new Error('Unexpected skill market scope');
  }
  const { demand, supply } = parsed.data;
  const active = demand?.active_jobs ?? null;
  const candidateCount = supply?.candidates ?? null;
  const retrievedAt = new Date().toISOString();
  const scope: EvidenceScope = {
    source: 'skill_market_insights', filters: { skill, city }, period: null, retrievedAt,
    sampleSize: null, coverage: 'unknown',
  };

  const reportedRatio = supply?.candidates_per_active_job;
  // Hirist rounds its reciprocal ratio to one decimal place.
  const comparable = active !== null && active > 0 && candidateCount !== null && candidateCount > 0 &&
    reportedRatio != null && Math.abs(reportedRatio - candidateCount / active) <= 0.05 + Number.EPSILON;
  const latestPosting = (demand?.monthly_postings ?? [])
    .filter((point) => /^\d{4}-(0[1-9]|1[0-2])$/.test(point.month) && point.jobs != null)
    .sort((a, b) => b.month.localeCompare(a.month))[0];

  return {
    jobs: active === null ? unavailable : {
      value: active, evidence: { ...scope, filters: { ...scope.filters, demandUnit: 'active jobs' } },
    },
    candidates: candidateCount === null ? unavailable : { value: candidateCount, evidence: scope },
    demandPerCandidate: comparable ? {
      value: active / candidateCount, evidence: { ...scope, filters: { ...scope.filters, demandUnit: 'active jobs' } },
    } : unavailable,
    // The tool's expected CTC median and average job salary endpoints do not provide this statistic.
    medianSalaryLpa: unavailable,
    latestMonthlyPostings: latestPosting ? {
      value: latestPosting.jobs!, evidence: {
        ...scope, filters: { ...scope.filters, demandUnit: 'job postings' },
        period: { from: latestPosting.month, to: latestPosting.month },
      },
    } : unavailable,
  };
}

export const skillMarketRouter = Router();
skillMarketRouter.post('/api/skills/market', async (req, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    throw new ApiError(400, 'INVALID_INPUT', field === 'city' ? 'Enter a professional city label of up to 60 characters.'
      : 'Enter skills of up to 60 characters each and check the batch size.', false, typeof field === 'string' ? field : undefined);
  }
  const { mode, skills, city = null } = parsed.data;
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  const [resolvedSkills, resolvedCity] = await Promise.all([
    resolveSkills(skills, controller.signal), resolveCity(city, controller.signal),
  ]).catch(() => {
    throw new ApiError(503, 'HIRIST_UNAVAILABLE', 'Could not check the Hirist references. Try again.', true);
  });
  if (controller.signal.aborted) return;
  if (mode === 'resolve') {
    sendData<SkillResolutionResponse>(res, {
      mode, skills: resolvedSkills, city: { entered: city, canonical: resolvedCity?.name ?? null },
    });
    return;
  }
  if (city && !resolvedCity) {
    throw new ApiError(422, 'CITY_UNRECOGNISED', 'Edit your profile and select a city Hirist recognizes.', false, 'city');
  }

  const rows = await Promise.all(resolvedSkills.map(async (resolution): Promise<MarketSkill> => {
    const blank = {
      jobs: unavailable, candidates: unavailable, demandPerCandidate: unavailable,
      medianSalaryLpa: unavailable, latestMonthlyPostings: unavailable,
    };
    if (!resolution.canonical) return { ...resolution, ...blank, status: 'unmatched' };
    try {
      const metrics = await evidenceFor(resolution.canonical, resolvedCity?.name ?? null);
      const hasEvidence = [metrics.jobs, metrics.candidates, metrics.latestMonthlyPostings].some((metric) => metric.value !== null);
      return { ...resolution, ...metrics, status: hasEvidence ? 'available' : 'unavailable' };
    } catch {
      return {
        ...resolution, ...blank, status: 'unavailable',
        issue: { section: 'market', code: 'MARKET_UNAVAILABLE', message: 'Hirist market evidence could not be loaded. Retry this row.', retryable: true },
      };
    }
  }));
  if (!controller.signal.aborted) sendData<SkillMarketResponse>(res, { mode, rows });
});
