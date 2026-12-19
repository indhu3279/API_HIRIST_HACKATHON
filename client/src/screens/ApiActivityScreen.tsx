import { useEffect, useState } from 'react';
import type { ProviderActivity } from '../../../shared/api';
import { getApi } from '../api';

export function ApiActivityScreen() {
  const [activity, setActivity] = useState<ProviderActivity>();
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void getApi<ProviderActivity>('activity', controller.signal)
      .then(data => { if (!controller.signal.aborted) setActivity(data); })
      .catch((error: Error) => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh]);

  return (
    <main id="api-activity" className="mx-auto max-w-[950px] px-4 py-5 sm:py-8">
      <section className="panel" aria-labelledby="api-activity-title">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 id="api-activity-title" className="text-xl font-bold">API activity</h1>
            <p className="mt-1 text-sm text-muted">Up to 10 recent calls per provider. Totals are since server start.</p>
          </div>
          <button type="button" className="btn-secondary shrink-0" disabled={loading}
            onClick={() => setRefresh(value => value + 1)}>Refresh</button>
        </div>

        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        {loading && !activity && <p role="status" className="mt-4 text-sm text-muted">Loading calls…</p>}
        {activity && (
          <>
            <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="Calls since server start">
              {Object.entries(activity.totals).map(([provider, count]) => (
                <div key={provider} className="flex items-baseline gap-2">
                  <dt className="text-muted">{provider}</dt>
                  <dd className="font-bold tabular-nums">{count} {count === 1 ? 'call' : 'calls'}</dd>
                </div>
              ))}
            </dl>
            {!activity.recent.length ? (
              <p className="mt-4 border-t border-slate-200 pt-4 text-sm text-muted">No calls yet. Run a profile or open a career path, then refresh.</p>
            ) : (
              <ol className="mt-4 divide-y divide-slate-200 border-t border-slate-200" aria-label="Recent calls, newest first">
                {activity.recent.map(call => (
                  <li key={call.id} className="grid min-w-0 gap-2 py-3 text-sm sm:grid-cols-[minmax(11rem,1fr)_2fr] sm:gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-muted">{call.provider}</p>
                      <code className="break-all font-semibold text-slate-900">{call.operation}</code>
                    </div>
                    <div className="space-y-1">
                      <p className="text-slate-900">{call.purpose}</p>
                      <p className={call.status === 'error' ? 'break-words text-red-700' : 'text-muted'}>
                        {call.status === 'pending' ? 'Waiting for a response…'
                          : <><span className="font-semibold">{call.status === 'error' ? 'Failed' : 'Response'}</span>{' · '}{call.response}</>}
                        {call.durationMs !== null && <span className="whitespace-nowrap"> · {call.durationMs} ms</span>}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </section>
    </main>
  );
}
