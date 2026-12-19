# End-to-end data flows

Status: proposed vertical processing contract. [Architecture](architecture.md) owns module interfaces; [API](api.md) owns payloads; [database](database.md) owns SQL metrics.

## DF-01 Candidate profile (F1–F2)

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as Profile API
  participant D as Divyam AI
  U->>A: PDF or pasted text and consent
  A->>A: Validate, extract text, redact contact data
  A->>D: Bounded text + structured extraction task
  D-->>A: Profile JSON
  A->>A: Validate fields and nulls
  A-->>U: Editable profile and warnings
  U->>U: Correct and confirm
```

No database operations. Keep file buffer request-local; do not write PDF/text to disk, logs, local storage or provider-independent storage. Text may be processed externally by Divyam.AI after consent; omit unnecessary name/contact details best-effort and allow anonymised paste. On unsupported file, parse error or provider fault, return typed error and retain input in browser for retry. Hirist never receives raw resume.

## DF-02 Switch paths and market evidence (F3–F5)

1. Browser posts confirmed professional fields and preferences; server validates role/skills, experience bounds and optional city.
2. Hirist adapter resolves exact reference skills/city/functional areas (`list_reference_data`), schema (`describe_schema`); taxonomy maps source role and stable role families. Divyam may propose mappings/rationales, but vetted mapping/query results determine numeric ranking.
3. Execute vetted `run_sql` reads against active jobs, mandatory job skills and optional location; use distinct job IDs and valid experience criteria. Aggregate DB-01 overlap, DB-02 count/salary, DB-03 gaps by domain. Exclude current domain. Rank deterministically; return top 3–5 supported alternatives, fewer if only fewer exist.
4. For selected domain families, retrieve `hiring_trends`, `skill_market_insights`, `search_jobs` (and `get_job` only if needed). Scope filters explicitly. Cap enrichment time/concurrency; no broad unbounded queries. Keep different cohorts/periods labelled rather than combining noncomparable observations.
5. Divyam receives only profile's relevant fields plus aggregate evidence and missing skills. It returns rationale + difficulty, not counts. If interpretation fails, numeric paths remain available; do not fill metrics from LLM. Assemble typed `TransitionAnalysis` with evidence metadata and issues.
6. Render comparison and allow selection. If zero eligible paths, show honest empty state; missing data → null, not zero. No data writes.

## DF-03 People Like You Who Switched (F7)

```mermaid
flowchart TD
  A[Confirmed role and experience] --> B[Shared domain taxonomy]
  B --> C[Hirist candidate_experience SELECT]
  C --> D[Order records and exclude ambiguity]
  D --> E[Comparable source-role transition cohort]
  E --> F[Distinct candidate counts by target domain]
  F --> G[Suppress small cohorts and derive experience bands]
  G --> H[Aggregate evidence panel]
  B --> I[Optional talent_flow on relevant company ID]
  I --> J[Separate company mobility context]
```

- Use bounded MySQL aggregate SQL (window functions or equivalent if allowed) to classify chronological employment records, identify consecutive non-overlapping source-to-destination moves, and count distinct candidates per destination as DB-04. Derive experience only from available dated histories. Use stable shared taxonomy; no assumption historical skills equal current skills.
- Query should return aggregate rows, not names or raw profiles. Cohort count = distinct eligible candidates with a comparable source role and at least one unambiguous subsequent recorded role; a candidate may have moved into multiple target domains over time. Do not sum destination counts as unique people.
- Show count and cohort basis only for sufficiently large cohorts (≥5 per displayed destination; proposed threshold); below threshold suppress the count. Label recorded years and filter context; band only when derivable, not computed from current `total_experience_yrs`.
- `talent_flow` is a separate company context enhancement, conditional on an authorised/known dataset company ID; names are fictionalised. Do not map a real employer name blindly or claim company flow demonstrates role change. It cannot substitute for aggregate role evidence.
- Failure/timeout → history status unavailable, useful core paths still render. If no unambiguous matches, show insufficient/empty cohort with reason, not invented numbers; this is not a passed supported-cohort test.

## DF-04 Domain roadmap (F6)

Browser opens a selected path and requests learning milestones. Server validates the profile, selected domain and gap labels; Divyam receives grounded skill requirements and potentially relevant role context, not raw candidate records. Return 3–5 ordered milestones with objective and concrete practice outcome; no market claims or timelines beyond evidence. The path metrics stay in the browser; no database operations. Unknown gap evidence → unavailable message; provider failure → preserve selected domain and retry.

## Data lineage and failure policy

Each metric has `source`, `scope`, `period`, `sampleSize` and `coverage` where known; indicate query timestamp separately. Full counts must come from aggregate result, sample counts explicitly labelled sample. SQL query templates are vetted; never execute LLM-generated arbitrary SQL. No retries for invalid auth/query validation; at most one bounded retry for transient failure only if within deadline. Never fall back to an unrelated data source or mock evidence silently. See [API](api.md) error envelope and [testing](testing.md) test cases.
