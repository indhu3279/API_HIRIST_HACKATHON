import type { HistoryAnalysis, ObservedTransition } from '../../../shared/api.js';
import { HISTORY_BANDS, MIN_HISTORY_GROUP } from './history-sql.js';

export interface HistoryDomain { id: string; label: string }

function invalidAggregate(): never {
  throw new Error('Invalid history aggregate');
}

function publicCount(value: unknown): number | null {
  if (value === null) return null;
  const count = typeof value === 'string' && /^\d+$/u.test(value) ? Number(value) : value;
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < MIN_HISTORY_GROUP) {
    return invalidAggregate();
  }
  return count;
}

export function unavailableHistory(sourceDomain: HistoryDomain | null = null): HistoryAnalysis {
  const source = sourceDomain && { id: sourceDomain.id, label: sourceDomain.label };
  return { status: 'unavailable', sourceDomain: source, cohortSize: null, switchBreakdown: null, transitions: [], explanation: null };
}

function readBreakdown(row: Record<string, unknown>, cohortSize: number | null): HistoryAnalysis['switchBreakdown'] {
  const switched = publicCount(row.switched_count);
  const sameDomainOnly = publicCount(row.same_domain_only_count);
  if (switched === null && sameDomainOnly === null) return null;
  if (cohortSize === null || switched === null || sameDomainOnly === null
    || sameDomainOnly !== cohortSize - switched) return invalidAggregate();
  return { switched, sameDomainOnly, sharePercent: 100 * switched / cohortSize };
}

export function parseHistoryRows(
  rows: unknown,
  source: HistoryDomain,
  domains: readonly HistoryDomain[],
  retrievedAt: string,
): HistoryAnalysis {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > Math.max(1, domains.length - 1)) {
    return invalidAggregate();
  }

  const aggregateRows = rows.map((row: unknown) => {
    if (row === null || typeof row !== 'object' || Array.isArray(row)) return invalidAggregate();
    return row as Record<string, unknown>;
  });
  const status = aggregateRows[0].history_status;
  const cohortSize = publicCount(aggregateRows[0].cohort_size);
  const switchBreakdown = readBreakdown(aggregateRows[0], cohortSize);
  const sourceDomain = { id: source.id, label: source.label };
  if (status === 'empty' || status === 'suppressed') {
    const [row] = aggregateRows;
    if (aggregateRows.length !== 1 || row.target_domain_id !== null || row.distinct_candidates !== null
      || (status === 'empty' && (cohortSize !== null || switchBreakdown !== null))
      || HISTORY_BANDS.some(({ column }) => row[column] !== null)) return invalidAggregate();
    return { status, sourceDomain, cohortSize, switchBreakdown, transitions: [], explanation: null };
  }
  if (status !== 'available' || cohortSize === null) return invalidAggregate();

  const targets = new Map(domains.map((domain) => [domain.id, domain.label]));
  const seen = new Set<string>();
  const transitions: ObservedTransition[] = aggregateRows.map((row) => {
    const targetId = row.target_domain_id;
    const count = publicCount(row.distinct_candidates);
    const rowBreakdown = readBreakdown(row, cohortSize);
    if (row.history_status !== 'available' || publicCount(row.cohort_size) !== cohortSize
      || rowBreakdown?.switched !== switchBreakdown?.switched
      || typeof targetId !== 'string' || targetId === source.id || seen.has(targetId)
      || count === null) return invalidAggregate();
    const remainder = (switchBreakdown?.switched ?? cohortSize) - count;
    if (remainder < MIN_HISTORY_GROUP && !(switchBreakdown && remainder === 0)) return invalidAggregate();
    const targetLabel = targets.get(targetId);
    if (!targetLabel) return invalidAggregate();
    seen.add(targetId);

    const experienceBands = HISTORY_BANDS.flatMap(({ column, label }) => {
      const bandCount = publicCount(row[column]);
      return bandCount === null ? [] : [{ label, count: bandCount }];
    });
    const unshown = count - experienceBands.reduce((sum, band) => sum + band.count, 0);
    if (unshown < 0 || (unshown > 0 && unshown < MIN_HISTORY_GROUP)) return invalidAggregate();

    return {
      sourceDomainId: source.id,
      sourceLabel: source.label,
      targetDomainId: targetId,
      targetLabel,
      distinctCandidates: count,
      cohortSize,
      experienceBands,
      evidence: {
        source: 'Hirist candidate_experience aggregates',
        filters: {
          sourceDomainId: source.id,
          targetDomainId: targetId,
          chronology: 'Consecutive classified roles with non-overlapping years',
          experienceYears: null,
          experienceBandBasis: 'Years since first recorded role at earliest observed switch on this route',
        },
        period: null,
        retrievedAt,
        sampleSize: cohortSize,
        coverage: 'complete',
      },
    };
  });

  transitions.sort((left, right) => right.distinctCandidates - left.distinctCandidates
    || left.targetDomainId.localeCompare(right.targetDomainId));
  return { status, sourceDomain, cohortSize, switchBreakdown, transitions, explanation: null };
}
