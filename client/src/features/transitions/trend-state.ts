import { useEffect, useState } from 'react';
import type { DomainAnalysis, TransitionAnalysis } from '../../../../shared/api';
import { postApi } from '../../api';

type Trend = DomainAnalysis['trend'];
const unavailable: Trend = { direction: 'unavailable', changePercent: null, evidence: null, points: [] };

interface TrendState {
  analysis: TransitionAnalysis;
  city: string | null;
  byDomain: Record<string, Trend>;
}

export function useTransitionTrends(analysis: TransitionAnalysis | null, city: string | null): TransitionAnalysis | null {
  const [state, setState] = useState<TrendState | null>(null);

  useEffect(() => {
    if (!analysis?.paths.length) return;
    const controller = new AbortController();
    const load = async (domainId: string) => {
      const trend = await postApi<Trend>('transitions/trend', { domainId, city }, controller.signal)
        .catch(() => unavailable);
      if (!controller.signal.aborted) setState(previous => ({
        analysis, city,
        byDomain: {
          ...(previous?.analysis === analysis && previous.city === city ? previous.byDomain : {}),
          [domainId]: trend,
        },
      }));
    };
    const [lead, ...rest] = analysis.paths;
    void load(lead.domainId).then(() => {
      if (!controller.signal.aborted) return Promise.all(rest.map(path => load(path.domainId)));
    });
    return () => controller.abort();
  }, [analysis, city]);

  if (!analysis || state?.analysis !== analysis || state.city !== city) return analysis;
  return {
    ...analysis,
    paths: analysis.paths.map(path => state.byDomain[path.domainId]
      ? { ...path, trend: state.byDomain[path.domainId] }
      : path),
  };
}
