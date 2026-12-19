import type { DomainAnalysis, TrendPoint } from '../../../shared/api.js';
import { callHiristTool, readCount, readObject, type HiristCity, type HiristDomain } from '../hirist/index.js';

const unavailable: DomainAnalysis['trend'] = {
  direction: 'unavailable', changePercent: null, evidence: null, points: [],
};

const trends = new Map<string, { until: number; result: Promise<DomainAnalysis['trend']> }>();
const ttl = 30 * 60_000;
const validMonth = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

function monthIndex(month: string): number {
  const [year, index] = month.split('-').map(Number);
  return year * 12 + index;
}

function lastCompleteMonth(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  const next = new Date(date.getTime() + 86_400_000);
  const month = monthIndex(value.slice(0, 7));
  return next.getUTCDate() === 1 ? month : month - 1;
}

export function readHiristTrend(
  value: unknown, domain: HiristDomain, city: HiristCity | null,
): DomainAnalysis['trend'] {
  const data = readObject(value);
  const cutoff = lastCompleteMonth(data?.data_through);
  if (cutoff === null || !Array.isArray(data?.jobs_per_month)) return unavailable;
  const unique = new Map<string, TrendPoint>();
  for (const raw of data.jobs_per_month) {
    const row = readObject(raw);
    if (!row || !validMonth(row.month)) return unavailable;
    const count = readCount(row.jobs);
    if (count === null || unique.has(row.month)) return unavailable;
    unique.set(row.month, { month: row.month, count });
  }
  const points = [...unique.values()].filter(point => monthIndex(point.month) <= cutoff)
    .sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  if (!points.length) return unavailable;

  const comparable = points.length === 6 && points.every((point, index) => index === 0
    || monthIndex(point.month) === monthIndex(points[index - 1].month) + 1);
  const sum = (period: readonly TrendPoint[]) => period.reduce((total, point) => total + point.count, 0);
  const prior = sum(points.slice(0, 3));
  const difference = sum(points.slice(3)) - prior;
  const changePercent = comparable && prior > 0 ? difference / prior * 100 : null;
  const direction = changePercent === null ? 'unavailable'
    : changePercent > 0 ? 'growing' : changePercent < 0 ? 'declining' : 'stable';
  return {
    direction, changePercent, points,
    evidence: {
      source: 'Hirist hiring_trends',
      filters: {
        functionalAreaId: domain.primaryAreaId,
        functionalArea: domain.primaryAreaName,
        city: city?.name ?? null,
        cityScope: city?.region ?? city?.name ?? null,
        experienceYears: null,
        status: 'all postings',
        dataThrough: data.data_through as string,
      },
      period: { from: points[0].month, to: points[points.length - 1].month },
      retrievedAt: new Date().toISOString(),
      sampleSize: sum(points),
      coverage: comparable ? 'complete' : 'unknown',
    },
  };
}

export async function getPathTrend(domain: HiristDomain, city: HiristCity | null): Promise<DomainAnalysis['trend']> {
  const key = `${domain.primaryAreaId}:${city?.id ?? ''}`;
  const cached = trends.get(key);
  if (cached && cached.until > Date.now()) return cached.result;
  if (trends.size >= 128) trends.delete(trends.keys().next().value!);
  const result = callHiristTool('hiring_trends', {
    functional_area_id: domain.primaryAreaId, ...(city ? { city: city.name } : {}), top: 5,
  }, undefined, `Show monthly posting activity for ${domain.label}.`)
    .then(value => readHiristTrend(value, domain, city))
    .catch(() => unavailable)
    .then(trend => {
      if (!trend.evidence && trends.get(key)?.result === result) trends.delete(key);
      return trend;
    });
  trends.set(key, { result, until: Date.now() + ttl });
  return result;
}
