export interface WorkHistory {
  role: string;
  startYear: number | null;
  endYear: number | null;
  industry?: string;
}

export interface CandidateProfile {
  currentRole: string;
  currentDomain: string;
  experienceYears: number | null;
  skills: string[];
  workHistory: WorkHistory[];
  warnings: string[];
}

export interface Preferences { city: string | null }
export interface ConfirmedProfile { profile: CandidateProfile; preferences: Preferences }
export interface ProfileRequest { resumeText: string; consent: true }
export interface EvidenceScope {
  source: string;
  filters: Record<string, string | number | boolean | null>;
  period: { from: string | null; to: string | null } | null;
  retrievedAt: string;
  sampleSize: number | null;
  coverage: 'complete' | 'sample' | 'unknown';
}
export interface Metric { value: number | null; evidence: EvidenceScope | null }
export interface SkillGap {
  skill: string;
  requiredByJobs: number | null;
  eligibleOpenings?: number | null;
  evidence: EvidenceScope | null;
}
export interface SkillInsight { skill: string; jobs: Metric; candidates: Metric }
export interface TrendPoint { month: string; count: number }
export interface DomainAnalysis {
  domainId: string;
  label: string;
  skillCompatibility: Metric;
  activeOpenings: Metric;
  sampledOpenings: Metric | null;
  salary: { minLpa: number | null; maxLpa: number | null; evidence: EvidenceScope | null };
  trend: {
    direction: 'growing' | 'stable' | 'declining' | 'unavailable';
    changePercent: number | null;
    evidence: EvidenceScope | null;
    points?: TrendPoint[];
  };
  transferableSkills: string[];
  skillGaps: SkillGap[];
  gapsAvailable: boolean;
  distinctSkillGapCount?: number | null;
  skillInsights: SkillInsight[];
  rationale: string | null;
  difficulty: 'low' | 'medium' | 'high' | null;
  difficultyReason: string | null;
  exampleRoles: string[];
}
export interface ObservedTransition {
  sourceDomainId: string;
  sourceLabel: string;
  targetDomainId: string;
  targetLabel: string;
  distinctCandidates: number;
  cohortSize: number | null;
  experienceBands: { label: string; count: number }[];
  evidence: EvidenceScope;
}
export interface HistoryAnalysis {
  status: 'available' | 'empty' | 'suppressed' | 'unavailable';
  sourceDomain: { id: string; label: string } | null;
  cohortSize: number | null;
  switchBreakdown: { switched: number; sameDomainOnly: number; sharePercent: number } | null;
  transitions: ObservedTransition[];
  explanation: string | null;
}
export interface TransitionRequest { profile: CandidateProfile; preferences?: Preferences }
export interface TransitionAnalysis {
  status: 'complete' | 'partial';
  paths: DomainAnalysis[];
  resolvedSkills: string[];
  unmatchedSkills: string[];
  history: HistoryAnalysis;
  companyMobilityContext?: { summary: string; evidence: EvidenceScope } | null;
  issues: Issue[];
}
export interface RoadmapRequest { profile: CandidateProfile; selectedPath: DomainAnalysis }
export interface Roadmap {
  domainId: string;
  status: 'available' | 'unavailable';
  milestones: { order: number; skill: string; objective: string; practice: string }[];
  note: string | null;
}
export interface JobsRequest { domainId: string; city?: string | null; experienceYears?: number | null }
export interface JobListing {
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  url: string | null;
  postedAt: string | null;
  experience: string | null;
}
export interface JobsResponse { domainId: string; jobs: JobListing[]; evidence: EvidenceScope }
export interface SkillResolution { entered: string; canonical: string | null }
export interface MarketSkill extends SkillResolution {
  status: 'available' | 'unavailable' | 'unmatched';
  jobs: Metric;
  candidates: Metric;
  demandPerCandidate: Metric;
  medianSalaryLpa: Metric;
  latestMonthlyPostings: Metric;
  issue?: Issue;
}
export type SkillMarketRequest =
  | { mode: 'resolve'; skills: string[]; city?: string | null }
  | { mode: 'market'; skills: string[]; city?: string | null };
export interface SkillResolutionResponse {
  mode: 'resolve';
  skills: SkillResolution[];
  city: { entered: string | null; canonical: string | null };
}
export interface SkillMarketResponse { mode: 'market'; rows: MarketSkill[] }
export interface Issue {
  section: 'profile' | 'switchPaths' | 'history' | 'market' | 'roadmap' | 'jobs';
  code: string;
  message: string;
  retryable: boolean;
}
export interface ApiFailure { code: string; message: string; retryable: boolean; field?: string }
export type ApiResponse<T> = { data: T; requestId: string } | { error: ApiFailure; requestId: string };

export type ApiProvider = 'Hirist MCP' | 'Divyam.AI';
export interface ProviderCall {
  id: number;
  provider: ApiProvider;
  operation: string;
  purpose: string;
  status: 'pending' | 'success' | 'error';
  response: string | null;
  durationMs: number | null;
}
export interface ProviderActivity {
  totals: Record<ApiProvider, number>;
  recent: ProviderCall[];
}

export const MAX_RESUME_LENGTH = 20_000;
export const MAX_PROFILE_SKILLS = 50;
export const MARKET_BATCH_SIZE = 3;
