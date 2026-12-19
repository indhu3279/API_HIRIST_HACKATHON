import { Router } from 'express';
import { z } from 'zod';
import type { JobListing, JobsResponse } from '../../../shared/api.js';
import { callHiristTool, HiristError, resolveCity, resolveDomain } from '../hirist/index.js';
import { ApiError, sendData } from '../http.js';

const requestBody = z.strictObject({
  domainId: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(60).nullish(),
  experienceYears: z.number().min(0).max(50).nullish(),
});

const returnedText = z.string().trim().min(1).max(240);
const jobRow = z.object({
  id: z.union([z.number().int().positive(), z.string().trim().min(1).max(120)]),
  title: returnedText,
  status: z.string().trim().toLowerCase().pipe(z.enum(['active', 'closed'])),
  company: returnedText.nullish().catch(null),
  cities: returnedText.nullish().catch(null),
  posted_on: returnedText.nullish().catch(null),
  min_experience_yrs: z.number().min(0).nullish().catch(null),
  max_experience_yrs: z.number().min(0).nullish().catch(null),
  url: z.string().max(2048).nullish().catch(null),
  listing_url: z.string().max(2048).nullish().catch(null),
  job_url: z.string().max(2048).nullish().catch(null),
});

function listingLink(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const link = new URL(value);
    if (link.protocol === 'https:' && ['hirist.com', 'www.hirist.com'].includes(link.hostname)
      && !link.username && !link.password && !link.port && link.pathname !== '/') {
      return link.href;
    }
  } catch {
    // Keep the listing details available when a link is missing or invalid.
  }
  return null;
}

function experienceLabel(min: number | null | undefined, max: number | null | undefined): string | null {
  if (min == null) return max == null ? null : `Up to ${max} years`;
  if (max == null) return `${min}+ years`;
  if (min > max) return null;
  return min === max ? `${min} years` : `${min}–${max} years`;
}

export function parseJobListings(value: unknown): JobListing[] {
  const payload = z.object({ results: z.array(z.unknown()) }).safeParse(value);
  const rows = payload.success ? payload.data.results : [];
  const listings = new Map<string, JobListing>();
  let validRows = 0;
  for (const raw of rows) {
    const row = jobRow.safeParse(raw);
    if (!row.success) continue;
    validRows++;
    const job = row.data;
    const id = String(job.id);
    if (job.status !== 'active' || listings.has(id)) continue;
    const date = job.posted_on?.slice(0, 10);
    listings.set(id, {
      id,
      title: job.title,
      company: job.company ?? null,
      location: job.cities ?? null,
      url: listingLink(job.listing_url) ?? listingLink(job.job_url) ?? listingLink(job.url),
      postedAt: date && z.iso.date().safeParse(date).success ? date : null,
      experience: experienceLabel(job.min_experience_yrs, job.max_experience_yrs),
    });
    if (listings.size === 5) break;
  }
  if (!payload.success || (rows.length > 0 && validRows === 0)) {
    throw new ApiError(502, 'PROVIDER_RESPONSE_INVALID', 'Hirist returned unreadable job listings. Try again.', true);
  }
  return [...listings.values()];
}

export const jobsRouter = Router();

jobsRouter.post('/api/jobs', async (req, res) => {
  const input = requestBody.safeParse(req.body);
  if (!input.success) {
    throw new ApiError(400, 'INVALID_INPUT', 'Choose a supported path, a valid city, and experience between zero and fifty years if supplied.', false, input.error.issues[0]?.path.join('.'));
  }
  const { domainId, city, experienceYears } = input.data;
  const domain = resolveDomain(domainId);
  if (!domain || domain.id !== domainId) {
    throw new ApiError(422, 'DOMAIN_UNRECOGNISED', 'Choose a supported switch path.', false, 'domainId');
  }

  const controller = new AbortController();
  const abort = () => controller.abort();
  res.once('close', abort);
  try {
    const location = city ? await resolveCity(city, controller.signal) : null;
    if (city && !location) {
      throw new ApiError(422, 'CITY_UNRECOGNISED', 'Review the preferred city in your profile and try again.', false, 'city');
    }
    const result = await callHiristTool('search_jobs', {
      functional_area_id: domain.primaryAreaId,
      status: 'active',
      sort: 'newest',
      limit: 10,
      ...(location && { city: location.name, include_anywhere: false }),
      ...(experienceYears != null && { experience_years: experienceYears }),
    }, controller.signal, `Find active listings for ${domain.label}.`);
    if (controller.signal.aborted) return;
    const jobs = parseJobListings(result);
    sendData<JobsResponse>(res, {
      domainId,
      jobs,
      evidence: {
        source: 'Hirist search_jobs',
        filters: {
          domainId,
          functionalAreaId: domain.primaryAreaId,
          functionalArea: domain.primaryAreaName,
          primaryAreaOnly: domain.areaIds.length > 1,
          status: 'active',
          city: location?.name ?? null,
          experienceYears: experienceYears ?? null,
        },
        period: null,
        retrievedAt: new Date().toISOString(),
        sampleSize: jobs.length,
        coverage: 'sample',
      },
    });
  } catch (error) {
    if (controller.signal.aborted) return;
    if (!(error instanceof HiristError)) throw error;
    if (error.code === 'UPSTREAM_TIMEOUT') {
      throw new ApiError(504, error.code, 'Hirist took too long to load jobs. Try again.', true);
    }
    if (error.code === 'UPSTREAM_RATE_LIMITED') {
      throw new ApiError(503, error.code, 'Hirist is rate limited. Try again shortly.', true);
    }
    if (error.code === 'HIRIST_RESPONSE_INVALID') {
      throw new ApiError(502, error.code, 'Hirist returned unreadable job data. Try again.', true);
    }
    throw new ApiError(503, 'HIRIST_UNAVAILABLE', 'Hirist jobs are temporarily unavailable. Try again.', true);
  } finally {
    res.off('close', abort);
  }
});
