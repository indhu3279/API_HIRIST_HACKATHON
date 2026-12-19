import type { HistoryPanelProps } from './feature-contract';
import type { HistoryAnalysis, ObservedTransition } from '../../shared/api';
import './history-panel.css';

const formatCount = new Intl.NumberFormat('en-IN');
const formatPercent = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 });

function ExperienceAtSwitch({ route }: { route: ObservedTransition }) {
  const bands = route.experienceBands;
  const unshown = route.distinctCandidates - bands.reduce((total, { count }) => total + count, 0);
  const peak = Math.max(0, ...bands.map(({ count }) => count));
  const topBands = bands.filter(({ count }) => count === peak);
  // Complementary suppression removes the smallest publishable band first.
  const hiddenBandsCannotTie = peak > unshown || bands.some(({ count }) => count < peak);
  const mostCommon = topBands.length === 1 && hiddenBandsCannotTie ? topBands[0] : null;

  return (
    <section className="history-experience" aria-label={`Experience at switch to ${route.targetLabel}`}>
      <h3>Experience at switch</h3>
      <p className="history-scope">Years since the first recorded role at the earliest observed switch to {route.targetLabel}.</p>
      {bands.length > 0 && (
        <ul className="history-bands" aria-label="Published experience bands">
          {bands.map(({ label, count }) => (
            <li key={label}>
              <span>{label}</span>
              <span className="history-track" aria-hidden="true">
                <span style={{ width: `${100 * count / peak}%` }} />
              </span>
              <strong>{formatCount.format(count)}</strong>
            </li>
          ))}
        </ul>
      )}
      <p className="history-band-summary">
        {mostCommon ? <>Most common band <strong>{mostCommon.label}</strong></>
          : bands.length ? 'Most common band unavailable' : 'No experience band can be published safely.'}
      </p>
    </section>
  );
}

function CohortOverview({ history }: { history: HistoryAnalysis }) {
  const { cohortSize, sourceDomain, status, switchBreakdown } = history;
  return (
    <section className="history-overview" aria-label="Eligible history cohort">
      <div className="history-overview-heading">
        {sourceDomain && <div><span>Source career domain</span><h3>{sourceDomain.label}</h3></div>}
        {cohortSize !== null && (
          <p className="history-cohort-count"><strong>{formatCount.format(cohortSize)}</strong> eligible people</p>
        )}
      </div>
      {switchBreakdown ? (
        <div className="history-split">
          <p className="history-split-headline">
            <strong>{formatPercent.format(switchBreakdown.sharePercent / 100)}</strong>
            <span>of eligible people made an observed switch</span>
          </p>
          <div className="history-split-bar" aria-hidden="true">
            <span style={{ width: `${switchBreakdown.sharePercent}%` }} />
          </div>
          <dl className="history-split-key">
            <div><dt>Switched domains</dt><dd>{formatCount.format(switchBreakdown.switched)} people</dd></div>
            <div><dt>Only same-domain moves</dt><dd>{formatCount.format(switchBreakdown.sameDomainOnly)} people</dd></div>
          </dl>
        </div>
      ) : (
        <p className="history-status">
          {status === 'empty' ? 'No recorded histories met the cohort criteria.' : cohortSize === null
            ? 'The eligible cohort is too small to publish.'
            : 'The switch count and share are hidden because both groups need at least five people.'}
        </p>
      )}
      <p className="history-scope">
        Each eligible person had a role in this domain followed immediately by a classified role, in clear, non-overlapping year order. No city, skills, experience or date-window filter applied.
      </p>
    </section>
  );
}

export function HistoryPanel({ history }: HistoryPanelProps) {
  const { status, cohortSize, transitions: routes } = history;
  const lead = status === 'available' ? routes[0] : undefined;

  return (
    <section className="history-panel" aria-labelledby="history-title">
      <div className="history-heading">
        <h2 id="history-title">People like you who switched</h2>
        <span className="history-source">Hirist role histories · Groups under five hidden</span>
      </div>
      {status === 'unavailable' ? (
        <p className="history-status" role="status">
          {history.explanation ?? 'Historical switches are currently unavailable. You can continue to use the ranked paths.'}
        </p>
      ) : (
        <>
          <CohortOverview history={history} />
          {lead && cohortSize !== null ? (
            <div className="history-grid">
              <section className="history-destinations" aria-labelledby="history-destinations-title">
                <h3 id="history-destinations-title">Where people switched</h3>
                <p className="history-scope">Shares are of the eligible cohort. People can appear in more than one destination.</p>
                <ol className="history-routes">
                  {routes.map((route) => {
                    const share = route.distinctCandidates / cohortSize;
                    return (
                      <li key={route.targetDomainId}>
                        <strong>{route.targetLabel}</strong>
                        <span className="history-track" aria-hidden="true"><span style={{ width: `${100 * share}%` }} /></span>
                        <span className="history-route-count">
                          <strong>{formatCount.format(route.distinctCandidates)} people</strong>
                          <span>{formatPercent.format(share)} of cohort</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>
              <ExperienceAtSwitch route={lead} />
            </div>
          ) : status === 'suppressed' && (
            <section className="history-destinations history-destinations-empty">
              <h3>Destination routes hidden</h3>
              <p className="history-scope">A route is shown only when its count and the other published totals keep groups of fewer than five people private.</p>
            </section>
          )}
        </>
      )}
    </section>
  );
}
