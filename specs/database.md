# Database and analytics contracts

**Confirmed:** Hirist owns a MySQL 8 dataset accessed only through official MCP. `run_sql` permits one read-only SELECT, up to 500 rows and a 10-second server execution limit. The app has **no database of its own**; no migrations or DDL. The source schema below is from the supplied event brief and must be verified with `describe_schema` before coding. Column types, keys, indexes and nullability are not all published; logical relationships below are not assertions about enforced constraints.

## Source schema (confirmed column names)

| Entity | Fields in event brief |
|---|---|
| `jobs` | id, company_id, title, designation, description, functional_area_id, industry_id, min_experience_yrs, max_experience_yrs, min_salary_lpa, max_salary_lpa, salary_disclosed, work_mode, is_premium, diversity_hiring, status, posted_at, applications_count |
| `job_skills` | job_id, skill, is_mandatory |
| `job_locations` | job_id, city_id |
| `candidates` | id, name, gender, headline, total_experience_yrs, current_company_id, current_city_id, functional_area_id, industry_id, current_ctc_lpa, expected_ctc_lpa, notice_period, highest_degree, graduation_year, open_to_relocate, career_break, last_active_on, joined_on |
| `candidate_skills` | candidate_id, skill |
| `candidate_experience` | id, candidate_id, company_id, designation, start_year, end_year, is_current |
| `candidate_education` | id, candidate_id, institute_id, degree, specialization, course_type, start_year, end_year |
| `candidate_preferred_cities` | candidate_id, city_id |
| `applications` | id, job_id, candidate_id, status, applied_on |
| `companies` | id, name, is_hiring, industry_id, primary_city_id, jobs_posted, employees_in_data, first_job_posted, last_job_posted |
| `institutes` | id, name, kind, tier |
| `cities` | id, name, kind, region |
| `industries` | id, name |
| `functional_areas` | id, name, category, family |
| `v_job_listing`, `v_candidate_profile` | Ready-made views joining names; inspect actual columns before use. |

Applicants, salaries, skills and outcomes use event data; names of people, employers and institutes are fictionalised. `applications.status`: Applied, Viewed, Shortlisted, Rejected, Saved, Downloaded, Called, Other; it is the latest recruiter action, not finalist/hire status. Applications and candidate name/gender/education are out of scope for P0 rankings.

```mermaid
erDiagram
  COMPANIES ||--o{ JOBS : posts
  JOBS ||--o{ JOB_SKILLS : requires
  JOBS ||--o{ JOB_LOCATIONS : located
  CITIES ||--o{ JOB_LOCATIONS : identifies
  FUNCTIONAL_AREAS ||--o{ JOBS : classifies
  CANDIDATES ||--o{ CANDIDATE_EXPERIENCE : records
  COMPANIES ||--o{ CANDIDATE_EXPERIENCE : employer
  CANDIDATES ||--o{ CANDIDATE_SKILLS : lists
  CANDIDATES ||--o{ APPLICATIONS : submits
  JOBS ||--o{ APPLICATIONS : receives
```

Relationships shown are conceptual; cardinalities/foreign keys are not verified constraints.

## DB-00 Canonical role/skill model and job cohort

- Resolve skill strings exactly via `list_reference_data`; case folding/aliases only when explicitly mapped to a canonical reference string. Track unmatched skills. Never match arbitrary substrings. Use shared domain taxonomy (proposed: functional area family/category where sufficiently specific, then vetted designation/title mapping). Map historical `candidate_experience.designation` through same taxonomy, not `candidates.functional_area_id`, which is current only. Ambiguous multi-domain titles stay unclassified. Proposed examples: Frontend, Backend, Full Stack, Data Engineering, Data Analytics, Data Science, DevOps, AI/ML, QA, Mobile; real taxonomy depends on reference values and observed titles.
- Eligible dataset: active jobs (`status='active'` from brief, verify); known candidate experience filters min ≤ exp ≤ max. If either bound is missing, exclude from experience-filtered cohort and note excluded unknowns where possible; if candidate exp null, no exp filter and explicitly label. Optional city matches via location join; do not silently include remote jobs when city selected unless remote policy separately approved. No date window required for active counts; trend uses explicitly reported periods. Exclude source domain. Count one `jobs.id` regardless of multiple skills/locations. Cohort for overlap and salary/opening counts consistent, including jobs without mapped mandatory skills for counts but not score.

## DB-01 Switch-path skill compatibility

For each eligible job with at least one identifiable mandatory skill: `100 × distinct matched mandatory skills / distinct mandatory skills`. Per domain, compute unweighted average across scored jobs; label number scored and eligible job count. Only ranked domains with scored evidence; round display to whole percent, rank on unrounded value, then distinct opening count, then stable canonical domain ID. No mandated hard threshold; top 3–5 supported alternatives, including lower-overlap ones only if they have actual overlap; do not fake minimum 3. Proposed implementation: SQL aggregates over distinct canonical mandatory strings per job with aliases handled by validated reference mapping. Use vetted bounded SQL; fallback a clearly labelled sample if aggregate query cannot finish, not a purported total. Score isn't percentage likelihood of employment.

## DB-02 Opening and disclosed salary metrics

- `openings`: COUNT DISTINCT eligible job IDs per domain, 0 only if complete query confirms. Sampled results report count with `coverage=sample` not a total. `salary`: full observed range (minimum of valid disclosed minimum salaries; maximum of valid disclosed maximum salaries), LPA (₹ lakh/year), sample count distinct qualifying jobs. Include only explicitly disclosed, finite, positive min/max with min ≤ max. If none, range null and sample 0 if complete query; never use hidden/unknown salary as zero. Clearly label full observed range, not typical or guaranteed pay.
- Trend based on `hiring_trends` comparable periods/filters; if underlying tool returns all postings rather than active cohort, label separately. Proposed simple change: `(current−prior)/prior×100` only when equal comparable periods and prior>0; else show actual counts/periods or null without a percentage. No default made-up threshold for growing/declining: sign of supported change gives direction, zero stable.

## DB-03 Transferable and missing skills

Per domain, count distinct eligible jobs requiring each mandatory skill. Intersect with canonical candidate skill list for transferable; difference for gaps. Rank gaps by distinct job count descending then canonical skill string. Top two displayed (or one/none if supported); show full set or bounded list with clear truncation in domain detail. Empty gaps array with availability true means confirmed no gaps in retrieved requirements; unavailable means insufficient evidence. Don't equate nice-to-have with mandatory. Difficulty proposed heuristic: high overlap and no major known experience issue → low; moderate overlap → medium; low overlap → high; precise thresholds proposed in [decisions](decisions.md). Always explain basis.

## DB-04 Observed domain transitions

Source `candidate_experience` records with candidate ID, designation and start/end year. Use chronological ordering within candidate (window functions or equivalent validated by server); classify source and immediate next record using same role taxonomy. Require usable years and unambiguous sequence; do not invent chronology if ties/overlap cannot be resolved. Exclude same-domain and ambiguous transitions from destination counts. Current role with null end year can be destination if start/order is usable; a source without known end year cannot establish a non-overlapping move. Conservatively exclude same-year boundaries if order cannot be established. Source role comparable to confirmed current domain, experience filter only when derived from history (not current candidate skills or current total experience); do not silently apply a current-experience filter when historical experience cannot be derived. Proposed experience proxy: destination start_year minus earliest recorded start_year, labelled years since first recorded role, not continuous tenure. Bins: 0–<3, 3–<6, 6–<10, 10+ years, unknown; display band only when sufficient evidence. Use the earliest qualifying observed move per candidate/source/target to attribute that person's experience band once. A majority claim requires more than half of the destination count with the claimed band, including unknowns in the denominator. Count distinct candidate IDs per source-target pair and distinct source-cohort candidates with usable subsequent records (including same-domain moves in the denominator); not necessarily exclusive destinations. Return aggregates only. Suppress destination counts <5 and insufficient overall cohort, no individual histories. Do not infer a role change from `talent_flow`.

The eligible cohort splits into people with at least one observed switch from the source domain and people with only same-domain moves from that source. Someone with both belongs to the switch group. Publish the split and switch share together when both groups have at least five people. The share describes the eligible history cohort, with no city, skill, experience or date-window filter. Destination shares use the same cohort and can overlap. Apply secondary suppression if individual routes, the union of visible routes, or published experience-band counts would reveal a small group through subtraction.

## Integrity, query constraints and performance

- No local schema, primary-key constraints, indexes or migrations to create. Source DDL/indexes unknown; verify through schema guidance, do not request changes. Logical join keys: `jobs.id`, `candidates.id`, `companies.id`, `cities.id`, `functional_areas.id`; child foreign IDs as table names imply. Never assume uniqueness in `job_skills`/`job_locations`; use DISTINCT.
- Use server-owned vetted query templates: one read-only SELECT/CTE only if server accepts it, parameter bindings if supported; otherwise validated exact lookup lists and correctly escaped literals, bounded predicates, no raw user input. Don't use SELECT * for candidate tables. Avoid broad raw candidate-history transfer; aggregate inside SQL.
- Suggested performance: filter active jobs/source designations early, use logical join keys and aggregate before joining many-to-many tables. Query time ≤10s and rows ≤500. If necessary narrow/query in batches with clear scope; no invalid totals across overlapping partitions. Read-only schema can't add indexes.
- App data exists only in request/React memory; see [API](api.md) wire entities. No persistent tables, contact data or application writes.
