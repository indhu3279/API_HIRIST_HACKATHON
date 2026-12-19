import type { DomainAnalysis, EvidenceScope, Issue } from '../../../shared/api.js';
import {
  designationSqlCase, domains, HiristError, readCount, readNumber, runHiristSelect,
  type HiristCity, type HiristDomain,
} from '../hirist/index.js';

const gapLimit = 40;
const taxonScope = 'Specific Hirist functional area, then exact designation or title';

export interface PathCohort {
  source: HiristDomain;
  city: HiristCity | null;
  experienceYears: number | null;
  skills: string[];
}

const keyFor = (skill: string) => Buffer.from(skill.trim().toLowerCase(), 'utf8').toString('hex').toUpperCase();

function cohortSql(cohort: PathCohort, selected?: readonly HiristDomain[]): string {
  const allowed = selected ?? domains.filter(domain => domain.id !== cohort.source.id);
  const idList = allowed.map(domain => `'${domain.id}'`).join(',');
  const areas = domains.map(domain =>
    `WHEN j.functional_area_id IN (${domain.areaIds.join(',')}) THEN '${domain.id}'`).join(' ');
  const fallback = designationSqlCase("COALESCE(NULLIF(TRIM(j.designation), ''), j.title)", allowed);
  const experience = cohort.experienceYears === null ? ''
    : `AND j.min_experience_yrs <= ${cohort.experienceYears} AND j.max_experience_yrs >= ${cohort.experienceYears}`;
  const location = cohort.city === null ? ''
    : `AND EXISTS (SELECT 1 FROM job_locations l WHERE l.job_id=j.id AND l.city_id=${cohort.city.id})`;
  return `WITH classified AS (
 SELECT DISTINCT j.id,j.salary_disclosed,j.min_salary_lpa,j.max_salary_lpa,
 CASE ${areas} ELSE ${fallback} END AS domain_id
 FROM jobs j WHERE j.status='active' ${experience} ${location}
), eligible AS (
 SELECT id,domain_id,min_salary_lpa,max_salary_lpa,
 (salary_disclosed=1 AND min_salary_lpa>0 AND max_salary_lpa>=min_salary_lpa) AS valid_salary
 FROM classified WHERE domain_id IN (${idList})
), mandatory AS (
 SELECT e.domain_id,s.job_id,HEX(LOWER(TRIM(s.skill))) AS skill_key,MIN(TRIM(s.skill)) AS skill
 FROM eligible e JOIN job_skills s ON s.job_id=e.id
 WHERE s.is_mandatory=1 AND TRIM(s.skill)<>''
 GROUP BY e.domain_id,s.job_id,skill_key
)`;
}

function matchingSql(skills: readonly string[]): string {
  const canonical = [...new Set(skills.map(skill => skill.trim().toLowerCase()))];
  const literals = canonical.map(skill => /^[a-z0-9 .+#&()/,_-]+$/.test(skill)
    ? `'${skill}'` : `X'${keyFor(skill)}'`);
  return `UNHEX(skill_key) IN (${literals.join(',')})`;
}

export function rankingSql(cohort: PathCohort): string {
  return `${cohortSql(cohort)}, scores AS (
 SELECT domain_id,job_id,100.0E0 * SUM(${matchingSql(cohort.skills)}) / COUNT(*) AS match_percent
 FROM mandatory GROUP BY domain_id,job_id
)
SELECT e.domain_id,COUNT(DISTINCT e.id) AS openings,COUNT(DISTINCT s.job_id) AS scored_jobs,
 AVG(s.match_percent) AS match_percent,
 COUNT(DISTINCT CASE WHEN e.valid_salary THEN e.id END) AS salary_sample,
 MIN(CASE WHEN e.valid_salary THEN e.min_salary_lpa END) AS salary_min,
 MAX(CASE WHEN e.valid_salary THEN e.max_salary_lpa END) AS salary_max
FROM eligible e LEFT JOIN scores s ON s.job_id=e.id AND s.domain_id=e.domain_id
GROUP BY e.domain_id HAVING AVG(s.match_percent)>0
ORDER BY AVG(s.match_percent) DESC,openings DESC,e.domain_id ASC LIMIT 5`;
}

export function gapsSql(cohort: PathCohort, selected: readonly HiristDomain[]): string {
  return `${cohortSql(cohort, selected)}, frequency AS (
 SELECT domain_id,skill_key,MIN(skill) AS skill,COUNT(DISTINCT job_id) AS jobs,
 (${matchingSql(cohort.skills)}) AS matched
 FROM mandatory GROUP BY domain_id,skill_key
), ranked AS (
 SELECT domain_id,skill_key,skill,jobs,matched,
 COUNT(*) OVER(PARTITION BY domain_id,matched) AS category_count,
 ROW_NUMBER() OVER(PARTITION BY domain_id,matched ORDER BY jobs DESC,skill_key) AS position
 FROM frequency
)
SELECT domain_id,skill_key,skill,jobs,matched,category_count
FROM ranked WHERE matched=1 OR position<=${gapLimit}
ORDER BY domain_id,matched DESC,position LIMIT 500`;
}

function evidence(cohort: PathCohort, domainId: string, sampleSize: number, retrievedAt: string): EvidenceScope {
  return {
    source: 'Hirist run_sql',
    filters: {
      domainId, city: cohort.city?.name ?? null, cityId: cohort.city?.id ?? null,
      experienceYears: cohort.experienceYears, status: 'active', taxonomy: taxonScope,
    },
    period: null,
    retrievedAt,
    sampleSize,
    coverage: 'complete',
  };
}

export const pendingTrend: DomainAnalysis['trend'] = {
  direction: 'unavailable', changePercent: null, evidence: null,
};

function toPath(row: Record<string, unknown>, cohort: PathCohort, retrievedAt: string): DomainAnalysis {
  const domain = domains.find(candidate => candidate.id === row.domain_id);
  const score = readNumber(row.match_percent);
  const openings = readCount(row.openings);
  const scored = readCount(row.scored_jobs);
  const sample = readCount(row.salary_sample);
  const minimum = readNumber(row.salary_min);
  const maximum = readNumber(row.salary_max);
  if (!domain || domain.id === cohort.source.id || score === null || score <= 0 || score > 100
    || !openings || !scored || scored > openings || sample === null || sample > openings
    || (sample > 0 && (minimum === null || maximum === null || minimum <= 0 || maximum < minimum))) {
    throw new HiristError('HIRIST_RESPONSE_INVALID');
  }
  const difficulty = score >= 75 ? 'low' : score >= 50 ? 'medium' : 'high';
  return {
    domainId: domain.id,
    label: domain.label,
    skillCompatibility: { value: score, evidence: evidence(cohort, domain.id, scored, retrievedAt) },
    activeOpenings: { value: openings, evidence: evidence(cohort, domain.id, openings, retrievedAt) },
    sampledOpenings: null,
    salary: {
      minLpa: sample > 0 ? minimum : null, maxLpa: sample > 0 ? maximum : null,
      evidence: evidence(cohort, domain.id, sample, retrievedAt),
    },
    trend: pendingTrend,
    transferableSkills: [],
    skillGaps: [],
    gapsAvailable: false,
    distinctSkillGapCount: null,
    skillInsights: [],
    rationale: null,
    difficulty,
    difficultyReason: 'Mean mandatory-skill overlap: low difficulty at 75% or above, medium from 50% to under 75%, and high below 50%.',
    exampleRoles: [],
  };
}

export async function rankPaths(cohort: PathCohort, signal?: AbortSignal) {
  const raw = await runHiristSelect(rankingSql(cohort), signal, 'Rank career paths and calculate openings and disclosed salaries.');
  const retrievedAt = new Date().toISOString();
  const paths = raw.map(row => toPath(row, cohort, retrievedAt));
  const issues: Issue[] = [];
  if (!paths.length) return { paths, issues };

  try {
    const selected = paths.map(path => domains.find(domain => domain.id === path.domainId)!);
    const gapRows = await runHiristSelect(gapsSql(cohort, selected), signal, 'Find transferable skills and the most common skill gaps.');
    const byKey = new Map(cohort.skills.map(skill => [keyFor(skill), skill]));
    const enriched = paths.map(path => {
      const details = gapRows.filter(row => row.domain_id === path.domainId);
      const transferableSkills: string[] = [];
      const skillGaps: DomainAnalysis['skillGaps'] = [];
      const openingCount = path.activeOpenings.value!;
      let distinctSkillGapCount = 0;
      if (!details.length) throw new HiristError('HIRIST_RESPONSE_INVALID');
      for (const row of details) {
        const count = readCount(row.jobs);
        const categoryCount = readCount(row.category_count);
        const matched = readCount(row.matched);
        if (!count || count > openingCount || !categoryCount || (matched !== 0 && matched !== 1)
          || typeof row.skill !== 'string' || !row.skill.trim() || typeof row.skill_key !== 'string') {
          throw new HiristError('HIRIST_RESPONSE_INVALID');
        }
        if (matched === 1) {
          const knownSkill = byKey.get(row.skill_key);
          if (!knownSkill) throw new HiristError('HIRIST_RESPONSE_INVALID');
          transferableSkills.push(knownSkill);
        } else {
          distinctSkillGapCount = categoryCount;
          skillGaps.push({
            skill: row.skill, requiredByJobs: count, eligibleOpenings: openingCount,
            evidence: evidence(cohort, path.domainId, openingCount, retrievedAt),
          });
        }
      }
      if (skillGaps.length !== Math.min(gapLimit, distinctSkillGapCount) || transferableSkills.length === 0) {
        throw new HiristError('HIRIST_RESPONSE_INVALID');
      }
      return { ...path, skillGaps, distinctSkillGapCount, transferableSkills, gapsAvailable: true };
    });
    return { paths: enriched, issues };
  } catch {
    issues.push({
      section: 'switchPaths', code: 'GAPS_UNAVAILABLE',
      message: 'Mandatory skill details are temporarily unavailable. The ranking and opening counts are still available.',
      retryable: true,
    });
    return { paths, issues };
  }
}
