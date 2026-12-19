import { useEffect, useState } from 'react';
import {
  MARKET_BATCH_SIZE, type ConfirmedProfile, type EvidenceScope, type MarketSkill,
  type Metric, type SkillMarketResponse,
} from '../../../shared/api';
import { postApi } from '../api';

const formatNumber = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

function label(metric: Metric, suffix = '') {
  return metric.value === null ? 'Unavailable' : formatNumber.format(metric.value) + suffix;
}

function scopeLabel(evidence: EvidenceScope | null) {
  if (!evidence) return 'Period unavailable';
  const period = evidence.period;
  const date = period?.from && period.to && period.from !== period.to ? period.from + ' to ' + period.to
    : period?.from ?? period?.to ?? 'Snapshot retrieved ' + evidence.retrievedAt.slice(0, 10);
  const city = evidence.filters.city;
  const scope = typeof city === 'string' && city ? city : 'All cities';
  const status = typeof evidence.filters.status === 'string' ? evidence.filters.status : null;
  return [date, scope, status].filter(Boolean).join(' · ');
}

type Row = MarketSkill | { status: 'failed'; message: string };

export function MarketScreen({ confirmed }: { confirmed: ConfirmedProfile }) {
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [retry, setRetry] = useState<{ skills: string[] } | null>(null);
  const skills = confirmed.profile.skills;
  const city = confirmed.preferences.city;

  useEffect(() => {
    const controller = new AbortController();
    const expected = retry?.skills ?? skills;

    async function load() {
      for (let offset = 0; offset < expected.length && !controller.signal.aborted; offset += MARKET_BATCH_SIZE) {
        const batch = expected.slice(offset, offset + MARKET_BATCH_SIZE);
        let entries: [string, Row][];
        try {
          const result = await postApi<SkillMarketResponse>('skills/market', {
            mode: 'market', skills: batch, city,
          }, controller.signal);
          entries = batch.map((skill) => [skill, result.rows.find((row) => row.entered === skill) ??
            { status: 'failed', message: 'Hirist returned no row for this skill.' }]);
        } catch (error) {
          entries = batch.map((skill) => [skill, { status: 'failed', message: (error as Error).message }]);
        }
        if (!controller.signal.aborted) setRows((previous) => ({ ...previous, ...Object.fromEntries(entries) }));
      }
    }

    void load();
    return () => controller.abort();
  }, [skills, city, retry]);

  const pending = skills.some((skill) => !Object.hasOwn(rows, skill));
  const retryable = skills.filter((skill) => {
    const row = rows[skill];
    return Object.hasOwn(rows, skill) && (row.status === 'failed' || !!row.issue?.retryable);
  });

  return (
    <section className="panel" aria-labelledby="market-title">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-radar text-xs font-bold text-white">2</span>
          <div>
            <h2 id="market-title" className="font-bold">Your skills’ market health</h2>
            <p className="text-sm text-muted">{confirmed.profile.currentRole} · {city ?? 'Any city'}</p>
          </div>
        </div>
        {!pending && retryable.length > 0 && <button className="btn-secondary shrink-0" onClick={() => {
          setRows((previous) => Object.fromEntries(Object.entries(previous).filter(([skill]) => !retryable.includes(skill))));
          setRetry({ skills: retryable });
        }}>Retry rows</button>}
      </div>
      {pending && <p role="status" className="mb-3 text-sm text-muted">Loading Hirist evidence. You can continue to switch paths.</p>}
      <div className="overflow-x-auto rounded-xl border border-slate-200 focus-visible:outline-2 focus-visible:outline-radar" tabIndex={0} role="region" aria-label="Skill market table">
        <table className="w-full min-w-[760px] text-left text-sm">
          <caption className="sr-only">Hirist market evidence by entered skill</caption>
          <thead className="bg-page text-muted">
            <tr>
              {['Entered skill', 'Period and scope', 'Job demand', 'Candidate supply', 'Jobs per candidate', 'Median disclosed salary'].map((item) => (
                <th key={item} scope="col" className="px-3 py-3 text-xs font-semibold">{item}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {skills.map((skill) => {
              const row = Object.hasOwn(rows, skill) ? rows[skill] : undefined;
              return <tr key={skill}>
                <th scope="row" className="px-3 py-3 font-semibold">{skill}
                  {row && 'canonical' in row && row.canonical && row.canonical !== skill &&
                    <span className="block text-xs font-normal text-muted">{row.canonical}</span>}
                </th>
                {row?.status === 'available' ? <>
                  <td className="px-3 py-3 text-xs text-muted">{scopeLabel(row.jobs.evidence ?? row.candidates.evidence ?? row.medianSalaryLpa.evidence)}</td>
                  <td className="px-3 py-3">{label(row.jobs)}{row.jobs.evidence?.filters.demandUnit && <span className="block text-xs text-muted">{String(row.jobs.evidence.filters.demandUnit)}</span>}{row.latestMonthlyPostings.value !== null && <span className="mt-1 block text-xs text-muted">{label(row.latestMonthlyPostings)} postings in {row.latestMonthlyPostings.evidence?.period?.from}</span>}</td>
                  <td className="px-3 py-3">{label(row.candidates)}</td>
                  <td className="px-3 py-3">{label(row.demandPerCandidate)}</td>
                  <td className="px-3 py-3">{label(row.medianSalaryLpa, ' LPA')}</td>
                </> : <td colSpan={5} className="px-3 py-3 text-muted">
                  {!row ? 'Pending' : row.status === 'unmatched' ? 'Unmatched in Hirist'
                    : row.status === 'failed' ? row.message : row.issue?.message ?? 'Market evidence unavailable'}
                </td>}
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
