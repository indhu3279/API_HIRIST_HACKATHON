import type { FeatureScreens } from './feature-contract';
import { HistoryPanel } from './HistoryPanel';
import { ComparePaths, DomainDeepDive, SwitchPaths } from './features/transitions';
import { JobsScreen } from './screens/JobsScreen';
import { RoadmapScreen } from './screens/RoadmapScreen';

export const features: FeatureScreens = {
  SwitchPaths, ComparePaths, DomainDeepDive, HistoryPanel, RoadmapScreen, JobsScreen,
};
