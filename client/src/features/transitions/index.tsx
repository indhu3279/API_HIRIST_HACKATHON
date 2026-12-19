import type { ReactNode } from 'react';
import type { DomainAnalysis, TrendPoint } from '../../../../shared/api';
import type { SelectedPathProps, TransitionScreenProps } from '../../feature-contract';
import './transitions.css';

export { useTransitionTrends } from './trend-state';

const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const monthShort = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' });
const monthYear = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const displayCount = (value: number | null | undefined) => value == null ? 'Unavailable' : whole.format(value);
const matchPercent = (path: DomainAnalysis) => path.skillCompatibility.value === null
  ? 'Unavailable' : `${whole.format(path.skillCompatibility.value)}%`;
const formatMonth = (month: string, format = monthShort) => format.format(new Date(`${month}-01T00:00:00Z`));

function Section({ title, description, source, children }: {
  title: string; description?: string; source?: string; children: ReactNode;
}) {
  return (
    <section className="sr-panel" aria-label={title}>
      <header className="sr-panel-head">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {source && <span className="sr-source">{source}</span>}
      </header>
      {children}
    </section>
  );
}

function Difficulty({ path, compact = false }: { path: DomainAnalysis; compact?: boolean }) {
  return path.difficulty
    ? <span title={path.difficultyReason ?? undefined} className={`sr-difficulty sr-${path.difficulty}`}>
      {path.difficulty}{compact ? '' : ' difficulty'}
    </span>
    : <span className="sr-muted">Unavailable</span>;
}

function Scope({ city, experience }: { city: string | null; experience: number | null }) {
  return <p className="sr-note">
    Active postings · {city ?? 'All locations'} · {experience === null ? 'All experience levels' : `${decimal.format(experience)} years, both listing bounds known`}.
    {' '}Hirist data contains up to 30 sampled postings per employer.
  </p>;
}

function PathEmpty({ analysis }: { analysis: TransitionScreenProps['analysis'] }) {
  const issue = analysis.issues.find(item => item.section === 'switchPaths');
  return <p className="sr-empty">{issue?.message ?? 'No alternative domains in this cohort had verified mandatory-skill overlap. Edit your skills or city and try again.'}</p>;
}

export function SwitchPaths({ analysis, profile, preferences, onSelectPath }: TransitionScreenProps) {
  return (
    <Section title="Switch paths" description="Ranked by mean mandatory-skill overlap per scored job."
      source="Hirist · SQL">
      {!analysis.paths.length ? <PathEmpty analysis={analysis} /> : (
        <>
          <div className="sr-paths">
            {analysis.paths.map((path, index) => {
              const { minLpa, maxLpa } = path.salary;
              const salarySample = path.salary.evidence?.sampleSize;
              const scored = path.skillCompatibility.evidence?.sampleSize;
              return (
                <button className={`sr-path${index === 0 ? ' sr-path-lead' : ''}`} key={path.domainId}
                  onClick={() => onSelectPath(path.domainId)} type="button">
                  <span className="sr-path-title">{path.label}</span>
                  <span className="sr-score">{matchPercent(path)}</span>
                  <span className="sr-muted">Average mandatory skills matched</span>
                  <span className="sr-bar sr-match-bar" aria-hidden="true">
                    <span style={{ width: `${path.skillCompatibility.value ?? 0}%` }} />
                  </span>
                  <span className="sr-card-row">
                    <span className="sr-muted">Missing</span>
                    {path.gapsAvailable && path.skillGaps.length > 0
                      ? path.skillGaps.slice(0, 2).map(gap => <span className="sr-chip sr-gap" key={gap.skill}>{gap.skill}</span>)
                      : <span>{path.gapsAvailable ? 'None in cohort' : 'Unavailable'}</span>}
                  </span>
                  <span className="sr-card-metric">
                    <strong>{displayCount(path.activeOpenings.value)}</strong> active openings
                  </span>
                  <span className="sr-muted">{displayCount(scored)} scored jobs</span>
                  <span className="sr-card-metric">
                    {minLpa !== null && maxLpa !== null ? <>₹{decimal.format(minLpa)}–{decimal.format(maxLpa)} LPA <span className="sr-muted">(n={displayCount(salarySample)})</span></>
                      : <span className="sr-muted">Disclosed salary unavailable</span>}
                  </span>
                  <span className="sr-card-footer"><Difficulty path={path} /><span className="sr-card-arrow" aria-hidden="true">↗</span></span>
                </button>
              );
            })}
          </div>
          <Scope city={preferences.city} experience={profile.experienceYears} />
          <p className="sr-note">Salary shows the full observed disclosed range. Difficulty uses the mean skill match. Low starts at 75% and medium at 50%.</p>
        </>
      )}
    </Section>
  );
}

function TrendChange({ trend }: { trend: DomainAnalysis['trend'] }) {
  if (trend.changePercent === null) return <span className="sr-muted">{trend.points === undefined ? 'Loading…' : 'Unavailable'}</span>;
  const glyph = trend.direction === 'growing' ? '↑' : trend.direction === 'declining' ? '↓' : '•';
  return <span className={`sr-change sr-${trend.direction}`}>
    <span aria-hidden="true">{glyph} </span>
    {trend.changePercent > 0 ? '+' : ''}{decimal.format(trend.changePercent)}%
  </span>;
}

function MiniTrend({ trend }: { trend: DomainAnalysis['trend'] }) {
  const points = trend.points;
  if (!points?.length) return <span className="sr-muted">{points === undefined ? 'Loading…' : 'Unavailable'}</span>;
  const width = 100;
  const height = 28;
  const peak = Math.max(...points.map(point => point.count), 1);
  const coordinates = points.map((point, index) => [4 + index * 92 / Math.max(points.length - 1, 1), 24 - point.count / peak * 20]);
  return (
    <div className={`sr-mini-trend sr-${trend.direction}`}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img"
        aria-label={`Monthly postings: ${points.map(point => `${formatMonth(point.month, monthYear)} ${displayCount(point.count)}`).join(', ')}`}>
        <polyline points={coordinates.map(pair => pair.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" />
        {coordinates.map(([x, y], index) => <circle key={points[index].month} cx={x} cy={y} r="2" fill="currentColor" />)}
      </svg>
      <span className="sr-muted">{formatMonth(points[0].month)}–{formatMonth(points[points.length - 1].month, monthYear)}</span>
    </div>
  );
}

export function ComparePaths({ analysis, profile, preferences, onSelectPath }: TransitionScreenProps) {
  return (
    <Section title="Compare side by side" source="Hirist · SQL and hiring trends">
      {!analysis.paths.length ? <PathEmpty analysis={analysis} /> : (
        <>
          <div className="sr-table-scroll" tabIndex={0} role="region" aria-label="Ranked path comparison">
            <table className="sr-table">
              <thead><tr>
                {['Domain', 'Match', 'Active openings', 'Salary midpoint', 'Monthly postings', '3-month change',
                  'Skills to learn', 'Observed switchers', 'Difficulty'].map(header => <th key={header} scope="col">{header}</th>)}
              </tr></thead>
              <tbody>{analysis.paths.map(path => {
                const { minLpa, maxLpa } = path.salary;
                const midpoint = minLpa !== null && maxLpa !== null ? minLpa + (maxLpa - minLpa) / 2 : null;
                const switchers = analysis.history.status === 'available'
                  ? analysis.history.transitions.find(route => route.targetDomainId === path.domainId)?.distinctCandidates
                  : null;
                return <tr key={path.domainId}>
                  <th scope="row"><button type="button" className="sr-link" onClick={() => onSelectPath(path.domainId)}>{path.label}</button></th>
                  <td>{matchPercent(path)}</td>
                  <td>{displayCount(path.activeOpenings.value)}</td>
                  <td>{midpoint === null ? 'Unavailable' : `₹${decimal.format(midpoint)} LPA`}</td>
                  <td><MiniTrend trend={path.trend} /></td>
                  <td><TrendChange trend={path.trend} /></td>
                  <td>{displayCount(path.gapsAvailable ? path.distinctSkillGapCount : null)}</td>
                  <td>{displayCount(switchers)}</td>
                  <td><Difficulty path={path} compact /></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <Scope city={preferences.city} experience={profile.experienceYears} />
          <p className="sr-note">Salary midpoint uses the disclosed range endpoints. Trend change compares the latest three complete months with the preceding three where data is comparable. Trends cover each primary Hirist area, {preferences.city ? 'the selected city or its metro' : 'all locations'}, and all experience levels.</p>
          {analysis.history.status === 'available' && analysis.history.cohortSize !== null && (
            <p className="sr-note">Observed switchers come from {displayCount(analysis.history.cohortSize)} comparable Hirist histories across all locations and experience levels.</p>
          )}
        </>
      )}
    </Section>
  );
}

function TrendChart({ points }: { points: readonly TrendPoint[] }) {
  const peak = Math.max(...points.map(point => point.count), 1);
  const width = 370;
  const bottom = 118;
  const x = (index: number) => 39 + index * 308 / Math.max(points.length - 1, 1);
  const y = (count: number) => bottom - count * 93 / peak;
  const line = points.map((point, index) => `${x(index)},${y(point.count)}`).join(' ');
  const fill = points.length > 1 ? `${x(0)},${bottom} ${line} ${x(points.length - 1)},${bottom}` : '';
  return (
    <figure className="sr-chart">
      <svg viewBox={`0 0 ${width} 150`} aria-hidden="true">
        {[0, Math.round(peak / 2), peak].filter((tick, index, ticks) => ticks.indexOf(tick) === index).map(tick => (
          <g key={tick}>
            <line x1="37" x2="350" y1={y(tick)} y2={y(tick)} stroke="#e5ebf4" />
            <text x="29" y={y(tick) + 4} textAnchor="end">{whole.format(tick)}</text>
          </g>
        ))}
        {fill && <polygon points={fill} fill="#e9edff" />}
        <polyline points={line} fill="none" stroke="#3158ec" strokeWidth="2.5" />
        {points.map((point, index) => (
          <g key={point.month}>
            <circle cx={x(index)} cy={y(point.count)} r="4" fill="#3158ec" />
            <text x={x(index)} y="140" textAnchor="middle">{formatMonth(point.month)}</text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-month-counts">{points.map(point => <span key={point.month}>{formatMonth(point.month)} <strong>{whole.format(point.count)}</strong></span>)}</figcaption>
    </figure>
  );
}

export function DomainDeepDive({ selectedPath: path, profile, preferences, onBackToPaths }: SelectedPathProps & {
  onBackToPaths?: () => void;
}) {
  const { trend } = path;
  const displayedGaps = path.skillGaps;
  const trendScope = trend.evidence?.filters;
  return (
    <>
      <div className="sr-detail-banner">
        {onBackToPaths && <button type="button" className="sr-link" onClick={onBackToPaths}>← Back to paths</button>}
        <strong>{profile.currentRole} <span aria-hidden="true">→</span> {path.label}</strong>
        <Difficulty path={path} />
        <span className="sr-chip">{matchPercent(path)} match</span>
        <span className="sr-chip">{displayCount(path.activeOpenings.value)} openings</span>
      </div>
      <Section title={`Domain deep dive · ${path.label}`} source="Hirist · Mandatory skills and postings">
        <div className="sr-detail-grid">
          <section>
            <h3>Transferable skills</h3>
            {path.gapsAvailable ? (
              <>
                <div className="sr-chips">{path.transferableSkills.map(skill => <span className="sr-chip sr-transfer" key={skill}>{skill}</span>)}</div>
                <p className="sr-note">{whole.format(path.transferableSkills.length)} confirmed skills appear in mandatory requirements for this cohort.</p>
              </>
            ) : <p className="sr-muted">Mandatory skill evidence is unavailable.</p>}
          </section>
          <section>
            <h3>Missing mandatory skills</h3>
            {!path.gapsAvailable ? <p className="sr-muted">Mandatory skill evidence is unavailable.</p>
              : !displayedGaps.length ? <p className="sr-muted">No missing mandatory skills in this cohort.</p> : (
                <>
                  <p className="sr-detail-copy">Share of eligible openings that require each skill.</p>
                  <ul className="sr-gaps" tabIndex={0} aria-label="Skills ranked by eligible jobs requiring them">
                    {displayedGaps.map(gap => {
                      const share = gap.requiredByJobs !== null && gap.eligibleOpenings
                        ? gap.requiredByJobs / gap.eligibleOpenings * 100 : null;
                      return <li key={gap.skill}>
                        <strong>{gap.skill}</strong>
                        <span className="sr-bar sr-gap-bar" aria-hidden="true"><span style={{ width: `${share ?? 0}%` }} /></span>
                        <span title={`${displayCount(gap.requiredByJobs)} of ${displayCount(gap.eligibleOpenings)} eligible openings`}>
                          {share === null ? 'Unavailable' : `${decimal.format(share)}%`}
                        </span>
                      </li>;
                    })}
                  </ul>
                  <p className="sr-note">Showing {whole.format(displayedGaps.length)} of {displayCount(path.distinctSkillGapCount)} distinct gaps.</p>
                </>
              )}
          </section>
          <section aria-live="polite">
            <h3>Monthly job postings</h3>
            {trend.points?.length ? (
              <>
                <p className="sr-detail-copy">{String(trendScope?.functionalArea ?? path.label)} · {String(trendScope?.cityScope ?? 'All locations')} · All experience levels<br />
                  {formatMonth(trend.points[0].month, monthYear)}–{formatMonth(trend.points[trend.points.length - 1].month, monthYear)}
                </p>
                <TrendChart points={trend.points} />
                <p className="sr-trend-summary">
                  <TrendChange trend={trend} />
                  {trend.changePercent !== null && ' latest three months vs previous three'}
                </p>
              </>
            ) : <p className="sr-muted">{trend.points === undefined ? 'Loading monthly postings…' : 'Monthly postings are unavailable.'}</p>}
          </section>
        </div>
        <Scope city={preferences.city} experience={profile.experienceYears} />
      </Section>
    </>
  );
}
