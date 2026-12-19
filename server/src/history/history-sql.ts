export const MIN_HISTORY_GROUP = 5;

export const HISTORY_BANDS = [
  { column: 'band_0_2', label: '0–2 years', predicate: 'years_since_first_role < 3' },
  { column: 'band_3_5', label: '3–5 years', predicate: 'years_since_first_role >= 3 AND years_since_first_role < 6' },
  { column: 'band_6_9', label: '6–9 years', predicate: 'years_since_first_role >= 6 AND years_since_first_role < 10' },
  { column: 'band_10_plus', label: '10+ years', predicate: 'years_since_first_role >= 10' },
] as const;

/** The designation expression comes from the server-owned taxonomy. */
export function buildHistorySql(
  sourceDomainId: string,
  designationExpression: string,
  throughYear: number,
  normalizeExpression = 'designation',
): string {
  if (!/^[a-z0-9_-]{1,80}$/u.test(sourceDomainId) || !Number.isInteger(throughYear)
    || throughYear < 1000 || throughYear > 9999) {
    throw new Error('Invalid history query scope');
  }

  const source = `'${sourceDomainId}'`;
  const minimum = MIN_HISTORY_GROUP;
  const bandCases = HISTORY_BANDS.map(({ predicate }, index) =>
    `WHEN ${predicate} THEN ${index + 1}`,
  ).join('\n      ');
  const bandColumns = HISTORY_BANDS.map(({ column }, index) =>
    `MAX(CASE WHEN band_index = ${index + 1} THEN band_count END) AS ${column}`,
  ).join(',\n    ');
  const finalBandColumns = HISTORY_BANDS.map(({ column }) => `bands.${column}`).join(',\n  ');

  // If all eligible routes together leave a small remainder, show only the strongest safe route.
  // Experience bands use secondary suppression so their displayed subtotal cannot expose a small cell.
  // Strip formatting whitespace from the outgoing query to fit Hirist's 8,000-character limit.
  return `WITH designations AS (
  SELECT DISTINCT designation FROM candidate_experience WHERE designation IS NOT NULL
), normalized_titles AS (
  SELECT designation, ${normalizeExpression} AS title_text FROM designations
), role_domains AS (
  SELECT designation, ${designationExpression} AS domain_id FROM normalized_titles
), source_people AS (
  SELECT DISTINCT experience.candidate_id
  FROM candidate_experience AS experience
  JOIN role_domains AS roles ON roles.designation = experience.designation
  WHERE roles.domain_id = ${source} AND experience.candidate_id IS NOT NULL
), ordered AS (
  SELECT experience.candidate_id, experience.start_year, experience.end_year, experience.is_current,
    roles.domain_id,
    COUNT(*) OVER (PARTITION BY experience.candidate_id, experience.start_year) AS start_year_count,
    MIN(experience.start_year) OVER (PARTITION BY experience.candidate_id) AS first_start_year,
    LAG(experience.end_year) OVER history_order AS previous_end_year,
    LEAD(experience.start_year) OVER history_order AS next_start_year,
    LEAD(roles.domain_id) OVER history_order AS next_domain_id
  FROM source_people AS relevant
  JOIN candidate_experience AS experience ON experience.candidate_id = relevant.candidate_id
  LEFT JOIN role_domains AS roles ON roles.designation = experience.designation
  WINDOW history_order AS (PARTITION BY experience.candidate_id ORDER BY experience.start_year)
), checked AS (
  SELECT ordered.*,
    MAX(CASE WHEN start_year IS NULL OR start_year NOT BETWEEN 1000 AND ${throughYear}
      OR start_year_count > 1 OR previous_end_year >= start_year
      OR (end_year IS NULL AND (COALESCE(is_current, 0) <> 1 OR next_start_year IS NOT NULL))
      OR (end_year IS NOT NULL AND end_year NOT BETWEEN start_year AND ${throughYear})
      THEN 1 ELSE 0 END) OVER (PARTITION BY candidate_id) AS history_is_ambiguous
  FROM ordered
), comparable AS (
  SELECT candidate_id, next_domain_id AS target_domain_id, next_start_year, first_start_year
  FROM checked
  WHERE history_is_ambiguous = 0 AND domain_id = ${source} AND next_domain_id IS NOT NULL
    AND end_year < next_start_year
), cohort AS (
  SELECT COUNT(DISTINCT candidate_id) AS cohort_count,
    COUNT(DISTINCT CASE WHEN target_domain_id <> ${source} THEN candidate_id END) AS switch_count
  FROM comparable
), published_cohort AS (
  SELECT cohort_count,
    CASE WHEN switch_count >= ${minimum} AND cohort_count - switch_count >= ${minimum} THEN switch_count END AS public_switch_count
  FROM cohort
), disclosure AS (
  SELECT published_cohort.*, COALESCE(public_switch_count, cohort_count) AS disclosure_total
  FROM published_cohort
), first_switches AS (
  SELECT candidate_id, target_domain_id, MIN(next_start_year) - first_start_year AS years_since_first_role
  FROM comparable
  WHERE target_domain_id <> ${source}
  GROUP BY candidate_id, target_domain_id, first_start_year
), route_counts AS (
  SELECT target_domain_id, COUNT(DISTINCT candidate_id) AS distinct_candidates
  FROM first_switches
  GROUP BY target_domain_id
  HAVING COUNT(DISTINCT candidate_id) >= ${minimum}
), safe_routes AS (
  SELECT route_counts.*, ROW_NUMBER() OVER (ORDER BY distinct_candidates DESC, target_domain_id) AS route_rank
  FROM route_counts CROSS JOIN disclosure
  WHERE disclosure_total - distinct_candidates >= ${minimum} OR public_switch_count = distinct_candidates
), coverage AS (
  SELECT COUNT(DISTINCT candidate_id) AS covered
  FROM first_switches JOIN safe_routes USING (target_domain_id)
), routes AS (
  SELECT target_domain_id, distinct_candidates
  FROM safe_routes CROSS JOIN disclosure CROSS JOIN coverage
  WHERE route_rank = 1 OR disclosure_total - covered >= ${minimum} OR covered = public_switch_count
), publishable_bands AS (
  SELECT target_domain_id, CASE
      ${bandCases}
    END AS band_index, COUNT(DISTINCT candidate_id) AS band_count
  FROM first_switches JOIN routes USING (target_domain_id)
  GROUP BY target_domain_id, band_index
  HAVING COUNT(DISTINCT candidate_id) >= ${minimum}
), ranked_bands AS (
  SELECT target_domain_id, band_index, band_count,
    SUM(band_count) OVER (PARTITION BY target_domain_id) AS publishable_total,
    ROW_NUMBER() OVER (PARTITION BY target_domain_id ORDER BY band_count, band_index) AS ascending_rank
  FROM publishable_bands
), bands AS (
  SELECT routes.target_domain_id,
    ${bandColumns}
  FROM routes
  JOIN ranked_bands ON ranked_bands.target_domain_id = routes.target_domain_id
  WHERE ascending_rank > 1 OR distinct_candidates - publishable_total NOT BETWEEN 1 AND ${minimum - 1}
  GROUP BY routes.target_domain_id
)
SELECT CASE
    WHEN routes.target_domain_id IS NOT NULL THEN 'available'
    WHEN cohort_count > 0 THEN 'suppressed'
    ELSE 'empty'
  END AS history_status,
  CASE WHEN cohort_count >= ${minimum} THEN cohort_count END AS cohort_size,
  public_switch_count AS switched_count,
  cohort_count - public_switch_count AS same_domain_only_count,
  routes.target_domain_id,
  routes.distinct_candidates,
  ${finalBandColumns}
FROM disclosure
LEFT JOIN routes ON cohort_count >= ${minimum}
LEFT JOIN bands ON bands.target_domain_id = routes.target_domain_id
ORDER BY routes.distinct_candidates DESC, routes.target_domain_id`.replace(/\n */g, ' ');
}
