import { useEffect, useState } from 'react';
import type { JobsRequest, JobsResponse } from '../../../shared/api';
import { postApi } from '../api';
import type { SelectedPathProps } from '../feature-contract';

const jobSearches = new Map<string, JobsResponse>();

function JobsContent({ profile, preferences, selectedPath }: SelectedPathProps) {
  const domainId = selectedPath.domainId;
  const city = preferences.city;
  const experienceSupported = profile.experienceYears === null || profile.experienceYears <= 50;
  const experienceYears = experienceSupported ? profile.experienceYears : null;
  const [result, setResult] = useState<JobsResponse>();
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    const filters: JobsRequest = { domainId, city, experienceYears };
    const key = JSON.stringify(filters);

    // Let the discarded Strict Mode effect cancel before it starts a request.
    queueMicrotask(async () => {
      if (request.signal.aborted) return;
      try {
        const cached = jobSearches.get(key);
        const response = cached ?? await postApi<JobsResponse>('jobs', filters, request.signal);
        if (request.signal.aborted) return;
        if (response.domainId !== domainId) throw new Error('The listings did not match this path. Try again.');
        if (!cached) jobSearches.set(key, response);
        setResult(response);
      } catch (failure) {
        if (!request.signal.aborted) {
          setError(failure instanceof Error ? failure.message : 'Unable to load jobs. Try again.');
        }
      }
    });
    return () => request.abort();
  }, [domainId, city, experienceYears, attempt]);

  const appliedArea = result?.evidence.filters.functionalArea;
  const appliedCity = result?.evidence.filters.city;
  const appliedExperience = result?.evidence.filters.experienceYears;

  return (
    <section aria-labelledby="jobs-heading" className="space-y-5">
      <div>
        <h2 id="jobs-heading" className="text-2xl font-bold text-slate-900">Jobs to try now</h2>
        <p className="mt-1 text-slate-600">{selectedPath.label}</p>
      </div>
      {!result && !error && (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-5 text-slate-700">Searching Hirist for active postings…</p>
      )}
      {error && (
        <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-5">
          <p role="alert" className="text-red-900">{error}</p>
          <button type="button" className="btn" onClick={() => {
            setError(undefined);
            setAttempt((value) => value + 1);
          }}>Retry jobs</button>
        </div>
      )}
      {result && (
        <>
          <p className="text-sm text-slate-600">
            Active Hirist postings
            {typeof appliedArea === 'string' && ` · ${appliedArea}`}
            {typeof appliedCity === 'string' && ` · ${appliedCity}`}
            {typeof appliedExperience === 'number' && ` · Matching ${appliedExperience} years of experience`}
            {!experienceSupported && ' · Experience filter supports up to 50 years'}
            {result.evidence.coverage === 'sample' && ' · Up to five results'}
          </p>
          {result.jobs.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-5 text-slate-700">Hirist returned no active listings for this search.</p>
          ) : (
            <ul className="space-y-3">
              {result.jobs.map((job) => (
                <li key={job.id} className="flex flex-col items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="min-w-0 space-y-1 break-words">
                    <h3 className="font-bold text-slate-900">{job.title}</h3>
                    {(job.company || job.location) && <p className="text-slate-700">{[job.company, job.location].filter(Boolean).join(' · ')}</p>}
                    {(job.experience || job.postedAt) && (
                      <p className="text-sm text-slate-600">
                        {[job.experience, job.postedAt && `Posted ${job.postedAt}`].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                  {job.url && (
                    <a className="shrink-0 rounded-lg border border-blue-200 px-3 py-2 font-semibold text-blue-800 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700" href={job.url} target="_blank" rel="noopener noreferrer" aria-label={`View ${job.title} on Hirist (opens in a new tab)`}>
                      View on Hirist
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export function JobsScreen(props: SelectedPathProps) {
  return <JobsContent key={JSON.stringify([props.profile, props.preferences, props.selectedPath.domainId])} {...props} />;
}
