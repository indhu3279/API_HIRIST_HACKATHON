import type { ComponentType } from 'react';
import type { ConfirmedProfile, DomainAnalysis, HistoryAnalysis, TransitionAnalysis } from '../../shared/api';

export interface TransitionScreenProps extends ConfirmedProfile {
  analysis: TransitionAnalysis;
  onSelectPath: (domainId: string) => void;
}
export interface SelectedPathProps extends ConfirmedProfile { selectedPath: DomainAnalysis }
export interface HistoryPanelProps { history: HistoryAnalysis }

export interface FeatureScreens {
  SwitchPaths: ComponentType<TransitionScreenProps>;
  ComparePaths: ComponentType<TransitionScreenProps>;
  DomainDeepDive: ComponentType<SelectedPathProps & { onBackToPaths?: () => void }>;
  HistoryPanel: ComponentType<HistoryPanelProps>;
  RoadmapScreen: ComponentType<SelectedPathProps>;
  JobsScreen: ComponentType<SelectedPathProps>;
}
