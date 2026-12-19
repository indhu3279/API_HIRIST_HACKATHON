export interface HiristDomain {
  id: string;
  label: string;
  primaryAreaId: number;
  primaryAreaName: string;
  areaIds: readonly number[];
  aliases: readonly string[];
}

// IDs and area names come from list_reference_data. Broad "Other Software Development"
// and generic "Software Developer" areas do not establish a specific domain.
export const domains: readonly HiristDomain[] = [
  { id: 'frontend', label: 'Frontend Developer', primaryAreaId: 17, primaryAreaName: 'Frontend Development', areaIds: [17],
    aliases: ['front end', 'front-end', 'front end developer', 'front-end developer', 'frontend engineer', 'front end engineer', 'react developer', 'angular developer', 'ui developer', 'frontend developer intern'] },
  { id: 'backend', label: 'Backend Engineer', primaryAreaId: 16, primaryAreaName: 'Backend Development', areaIds: [16],
    aliases: ['back end', 'back-end', 'backend developer', 'back end developer', 'back-end developer', 'back end engineer', 'server-side developer'] },
  { id: 'full-stack', label: 'Full Stack Developer', primaryAreaId: 18, primaryAreaName: 'Full-Stack Development', areaIds: [18],
    aliases: ['full stack', 'fullstack', 'fullstack developer', 'full-stack developer', 'full stack engineer', 'full-stack engineer', 'mern stack developer', 'full stack developer intern'] },
  { id: 'data-engineering', label: 'Data Engineer', primaryAreaId: 29, primaryAreaName: 'Data Engineering', areaIds: [29, 24],
    aliases: ['etl developer', 'big data engineer', 'big data developer', 'data warehouse engineer', 'data platform engineer', 'azure data engineer'] },
  { id: 'data-analytics', label: 'Data Analyst', primaryAreaId: 28, primaryAreaName: 'Data Mining / Analysis', areaIds: [28],
    aliases: ['data analytics', 'data analysis', 'analytics engineer', 'business intelligence analyst', 'bi analyst', 'bi developer', 'reporting analyst', 'data analyst intern'] },
  { id: 'data-science', label: 'Data Scientist', primaryAreaId: 27, primaryAreaName: 'Data Science', areaIds: [27],
    aliases: ['applied data scientist', 'data science intern'] },
  { id: 'devops', label: 'DevOps Engineer', primaryAreaId: 22, primaryAreaName: 'DevOps / Cloud', areaIds: [22, 23],
    aliases: ['dev ops', 'dev ops engineer', 'cloud engineer', 'cloud devops engineer', 'site reliability engineer', 'sre', 'platform engineer'] },
  { id: 'ai-ml', label: 'ML Engineer', primaryAreaId: 30, primaryAreaName: 'ML / DL Engineering', areaIds: [30, 31],
    aliases: ['machine learning', 'ai/ml', 'ai ml', 'ai engineer', 'ai/ml engineer', 'machine learning engineer', 'deep learning engineer', 'ml developer', 'generative ai engineer', 'nlp engineer', 'machine learning intern'] },
  { id: 'qa', label: 'QA Engineer', primaryAreaId: 5, primaryAreaName: 'QA & Testing', areaIds: [5],
    aliases: ['quality assurance', 'qa analyst', 'qa tester', 'quality assurance engineer', 'software tester', 'test engineer', 'test automation engineer', 'sdet', 'software development engineer in test', 'software test engineer', 'automation test engineer', 'test analyst', 'test lead', 'qa', 'qa lead'] },
  { id: 'mobile', label: 'Mobile Developer', primaryAreaId: 19, primaryAreaName: 'Mobile Development - Android', areaIds: [19, 20, 21],
    aliases: ['mobile engineer', 'mobile app developer', 'android developer', 'android engineer', 'ios developer', 'ios engineer', 'react native developer', 'flutter developer'] },
  { id: 'technical-consulting', label: 'Technical Consultant', primaryAreaId: 51, primaryAreaName: 'Functional / Technical Consulting', areaIds: [51],
    aliases: ['technical consulting', 'functional consultant', 'observability consulting', 'observability consultant',
      'observability professional services consultant', 'dynatrace observability professional services consultant',
      'professional services consultant'] },
];

function normalizeDesignation(value: string): string {
  return value.trim().toLowerCase().replace(/^(?:(?:senior|sr\.?|junior|jr\.?|lead|principal|staff)\s+)+/, '');
}

function designationValues(domain: HiristDomain): string[] {
  return [...new Set([domain.label, ...domain.aliases].map(normalizeDesignation))];
}

export function classifyDesignation(input: string): HiristDomain | null {
  const designation = normalizeDesignation(input);
  const matches = domains.filter(domain => designationValues(domain).includes(designation));
  return matches.length === 1 ? matches[0] : null;
}

export function resolveDomain(input: string): HiristDomain | null {
  const name = input.trim().toLowerCase();
  return domains.find(domain => domain.id === name || domain.primaryAreaName.toLowerCase() === name)
    ?? classifyDesignation(input);
}

export function resolveProfileDomain(currentDomain: string, currentRole: string): HiristDomain | null {
  const exact = resolveDomain(currentDomain) ?? resolveDomain(currentRole);
  if (exact) return exact;

  const qualifiedTitle = /^(.*?)\s*\(([^()]+)\)$/.exec(normalizeDesignation(currentRole));
  if (!qualifiedTitle) return null;

  const [, title, qualifier] = qualifiedTitle;
  const titleDomain = resolveDomain(title);
  const specialization = resolveDomain(qualifier);
  if (titleDomain) {
    return specialization && specialization.id !== titleDomain.id ? null : titleDomain;
  }

  const genericSoftwareTitle = /^software (?:(?:development )?engineer|developer)(?:\s+(?:[-–—]\s*)?(?:[ivx]+|\d+))?$/;
  return genericSoftwareTitle.test(title) ? specialization : null;
}

export function sqlString(value: string): string {
  // Hex UTF-8 literals keep validated reference values independent of SQL quoting and modes.
  return value.length === 0 ? "''" : `CONVERT(X'${Buffer.from(value, 'utf8').toString('hex')}' USING utf8mb4)`;
}

export function normalizeDesignationSql(expression: string): string {
  return `REGEXP_REPLACE(LOWER(TRIM(${expression})), '^(?:(?:senior|sr[.]?|junior|jr[.]?|lead|principal|staff)[[:space:]]+)+', '')`;
}

export function normalizedDesignationSqlCase(expression: string, candidates = domains): string {
  // These constants are code-owned and checked before using compact quoted literals.
  const literal = (value: string) => /^[a-z /-]+$/.test(value) ? `'${value}'` : sqlString(value);
  const values = candidates.map(domain => ({ id: domain.id, titles: designationValues(domain) }));
  const clauses = values.flatMap(({ id, titles }) => {
    const unambiguous = titles.filter(title => values.every(other => other.id === id || !other.titles.includes(title)));
    return unambiguous.length ? [`WHEN ${expression} IN (${unambiguous.map(literal).join(',')}) THEN '${id}'`] : [];
  });
  return clauses.length ? `CASE ${clauses.join(' ')} END` : 'NULL';
}

export function designationSqlCase(expression: string, candidates = domains): string {
  return normalizedDesignationSqlCase(normalizeDesignationSql(expression), candidates);
}
