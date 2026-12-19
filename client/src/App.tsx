import { useEffect, useRef, useState } from 'react';
import type { ConfirmedProfile, TransitionAnalysis } from '../../shared/api';
import { postApi } from './api';
import { features } from './features';
import { useTransitionTrends } from './features/transitions';
import { ApiActivityScreen } from './screens/ApiActivityScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { MarketScreen } from './screens/MarketScreen';

const steps = [
  'Your profile', 'Skills’ market health', 'Switch paths', 'Compare side by side',
  'People like you who switched', 'Domain deep dive', 'Your roadmap', 'Jobs to try now',
];

export default function App() {
  const [step, setStep] = useState(0);
  const [showActivity, setShowActivity] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [marketOpened, setMarketOpened] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedProfile | null>(null);
  const [baseAnalysis, setAnalysis] = useState<TransitionAnalysis | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const stepper = useRef<HTMLElement>(null);
  const analysis = useTransitionTrends(baseAnalysis, confirmed?.preferences.city ?? null);
  const selectedPath = analysis?.paths.find((path) => path.domainId === selectedId);
  const needsAnalysis = step >= 2;

  useEffect(() => {
    if (!confirmed || !needsAnalysis || baseAnalysis) return;
    const controller = new AbortController();
    setAnalysisError('');
    void postApi<TransitionAnalysis>('transitions', confirmed, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setAnalysis(result);
        setSelectedId((previous) => previous ?? result.paths[0]?.domainId ?? null);
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setAnalysisError(error.message);
      });
    return () => controller.abort();
  }, [confirmed, needsAnalysis, baseAnalysis, attempt]);

  function goTo(index: number) {
    setStep(index);
    if (index === 1) setMarketOpened(true);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      stepper.current?.querySelector('[aria-current="step"]')?.scrollIntoView({
        block: 'nearest', inline: 'nearest',
      });
    });
  }

  function invalidate() {
    setConfirmed(null);
    setMarketOpened(false);
    setAnalysis(null);
    setSelectedId(null);
    setAnalysisError('');
  }

  function selectPath(domainId: string) {
    setSelectedId(domainId);
    goTo(5);
  }

  const { SwitchPaths, ComparePaths, DomainDeepDive, HistoryPanel, RoadmapScreen, JobsScreen } = features;
  const transitionProps = confirmed && analysis ? { ...confirmed, analysis, onSelectPath: selectPath } : null;
  const pathProps = confirmed && selectedPath ? { ...confirmed, selectedPath } : null;
  const view = step === 2 && transitionProps ? <SwitchPaths {...transitionProps} />
    : step === 3 && transitionProps ? <ComparePaths {...transitionProps} />
    : step === 4 && analysis ? <HistoryPanel history={analysis.history} />
    : step === 5 && pathProps ? <DomainDeepDive key={selectedId} {...pathProps} onBackToPaths={() => goTo(2)} />
    : step === 6 && pathProps ? <RoadmapScreen key={selectedId} {...pathProps} />
    : step === 7 && pathProps ? <JobsScreen key={selectedId} {...pathProps} />
    : null;

  return (
    <>
      <header className="flex min-h-13 flex-wrap items-center gap-x-4 gap-y-1 bg-navy px-4 py-1 text-white sm:px-8">
        <span className="text-xl font-bold">Switch Radar</span>
        <span className="hidden rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-navy sm:inline">powered by Hirist data</span>
        <button type="button" aria-expanded={showActivity}
          className="ml-auto min-h-10 rounded-lg px-2 text-sm font-semibold text-white hover:bg-white/10"
          onClick={() => setShowActivity(open => !open)}>{showActivity ? 'Back to Switch Radar' : 'API activity'}</button>
      </header>
      {showActivity && <ApiActivityScreen />}
      <nav hidden={showActivity} ref={stepper} aria-label="Switch Radar steps" className="mx-auto flex w-fit max-w-full gap-2 overflow-x-auto px-4 py-3.5">
        {steps.map((label, index) => (
          <button key={label} aria-current={step === index ? 'step' : undefined}
            disabled={index > 0 && !confirmed} onClick={() => goTo(index)}
            className={'shrink-0 rounded-full px-3 py-1.5 text-xs ' +
              (step === index ? 'bg-radar font-semibold text-white' : 'bg-slate-200 text-muted disabled:opacity-65')}>
            {index + 1}. {label}
          </button>
        ))}
      </nav>
      <main hidden={showActivity} className="mx-auto max-w-[1250px] px-4 py-3 sm:py-4">
        <h1 ref={heading} tabIndex={-1} className="sr-only">{steps[step]}</h1>
        <div hidden={step !== 0}>
          <ProfileScreen onReady={() => setProfileReady(true)} onEdit={invalidate} onConfirm={(value, destination) => {
            setConfirmed(value);
            goTo(destination === 'paths' ? 2 : 1);
          }} />
        </div>
        {marketOpened && confirmed && <div hidden={step !== 1}><MarketScreen confirmed={confirmed} /></div>}
        {needsAnalysis && (view || (
          <section className="panel">
            <h2 className="font-bold">{steps[step]}</h2>
            {analysisError ? <>
              <p className="my-3 text-sm text-red-700" role="alert">{analysisError}</p>
              <button className="btn-secondary" onClick={() => setAttempt((value) => value + 1)}>Retry analysis</button>
            </> : <p className="mt-2 text-sm text-muted" role="status">
              {!analysis ? 'Loading career paths and history…'
                : 'Choose a supported switch path to continue.'}
            </p>}
          </section>
        ))}
        <footer className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div>{step > 0 && <button className="btn-secondary" onClick={() => goTo(step - 1)}>← Back</button>}</div>
          <p className="text-center text-sm text-muted">Page {step + 1} of {steps.length}</p>
          <div className="justify-self-end">{step < steps.length - 1 && (
            step === 0 && !confirmed
              ? <button className="btn" type="submit" form="confirm-profile" disabled={!profileReady}>Next<span className="hidden sm:inline">: {steps[1]}</span> →</button>
              : <button className="btn" onClick={() => goTo(step + 1)}>Next<span className="hidden sm:inline">: {steps[step + 1]}</span> →</button>
          )}</div>
        </footer>
      </main>
    </>
  );
}
