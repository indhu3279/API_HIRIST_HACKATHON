import { useEffect, useRef, useState } from 'react';
import type { DomainAnalysis, Roadmap } from '../../../shared/api';
import { postApi } from '../api';
import type { SelectedPathProps } from '../feature-contract';

function gapClaim(path: DomainAnalysis, skill: string) {
  const gap = path.skillGaps.find((item) => item.skill.toLowerCase() === skill.toLowerCase());
  const evidence = gap?.evidence;
  const openings = path.activeOpenings;
  const count = gap?.requiredByJobs;
  const total = gap?.eligibleOpenings;
  if (!path.gapsAvailable || !evidence || evidence.source !== 'Hirist run_sql' || evidence.coverage !== 'complete'
    || openings.evidence?.source !== evidence.source || openings.evidence.coverage !== 'complete'
    || evidence.filters.domainId !== path.domainId || evidence.filters.status !== 'active'
    || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0
    || typeof total !== 'number' || !Number.isSafeInteger(total) || total <= 0
    || count > total || total !== openings.value) {
    return null;
  }
  const sameFilters = Object.keys(evidence.filters).length === Object.keys(openings.evidence.filters).length
    && Object.entries(evidence.filters).every(([key, value]) => openings.evidence?.filters[key] === value);
  if (!sameFilters || evidence.period?.from !== openings.evidence.period?.from
    || evidence.period?.to !== openings.evidence.period?.to) {
    return null;
  }
  return {
    percent: new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 }).format(count / total),
    count,
    total,
    city: evidence.filters.city,
    experienceYears: evidence.filters.experienceYears,
  };
}

function RoadmapContent({ profile, selectedPath }: SelectedPathProps) {
  const controller = useRef<AbortController | null>(null);
  const [roadmap, setRoadmap] = useState<Roadmap>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => () => controller.current?.abort(), []);

  async function generate() {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setPending(true);
    setError(undefined);
    try {
      const result = await postApi<Roadmap>('roadmap', { profile, selectedPath }, request.signal);
      if (result.domainId !== selectedPath.domainId) throw new Error('The roadmap did not match this path. Try again.');
      if (!request.signal.aborted) setRoadmap(result);
    } catch (failure) {
      if (!request.signal.aborted) {
        setError(failure instanceof Error ? failure.message : 'Unable to generate your roadmap. Try again.');
      }
    } finally {
      if (!request.signal.aborted) setPending(false);
    }
  }

  return (
    <section aria-labelledby="roadmap-heading" className="space-y-5">
      <div>
        <h2 id="roadmap-heading" className="text-2xl font-bold text-slate-900">Your roadmap</h2>
        <p className="mt-1 text-slate-600">{selectedPath.label}</p>
      </div>
      {!selectedPath.gapsAvailable ? (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-slate-700">
          Skill gap evidence is unavailable for this path. You can still open Jobs to try now.
        </p>
      ) : null}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">{error}</p>}
      {selectedPath.gapsAvailable && !roadmap && (
        <button type="button" className="btn" onClick={generate} disabled={pending}>
          {pending ? 'Generating roadmap…' : error ? 'Retry roadmap' : 'Generate roadmap'}
        </button>
      )}
      {pending && <p role="status" className="text-slate-600">Preparing learning milestones for {selectedPath.label}.</p>}
      {roadmap?.note && <p className="rounded-xl border border-slate-200 bg-white p-5 text-slate-700">{roadmap.note}</p>}
      {roadmap?.status === 'available' && (
        <ol className="space-y-3">
          {roadmap.milestones.map((milestone) => {
            const claim = gapClaim(selectedPath, milestone.skill);
            return (
              <li key={milestone.order} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-50 font-bold text-blue-800">
                  {milestone.order}
                </span>
                <div className="min-w-0 space-y-2 break-words">
                  <h3 className="font-bold text-slate-900">{milestone.skill}</h3>
                  {claim && (
                    <p className="text-sm font-medium text-blue-800">
                      Required by {claim.percent} of eligible openings ({claim.count.toLocaleString('en-IN')} of {claim.total.toLocaleString('en-IN')})
                      {typeof claim.city === 'string' && ` · ${claim.city}`}
                      {typeof claim.experienceYears === 'number' && ` · Matching ${claim.experienceYears} years of experience`}
                    </p>
                  )}
                  <p className="text-slate-700"><strong>Objective</strong> · {milestone.objective}</p>
                  <p className="text-slate-700"><strong>Practice</strong> · {milestone.practice}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function RoadmapScreen(props: SelectedPathProps) {
  const path = props.selectedPath;
  const key = JSON.stringify([props.profile, props.preferences, path.domainId, path.gapsAvailable, path.skillGaps, path.transferableSkills]);
  return <RoadmapContent key={key} {...props} />;
}
