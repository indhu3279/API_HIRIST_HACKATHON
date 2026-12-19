# Career Transition Intelligence Platform — PRD

**Version:** 1.1 · Hackathon MVP  
**Build budget:** 2 hours · **Demo:** 3 minutes  
**Event:** Hirist Techground, 19 December 2026

## 1. Product objective

Help technology professionals decide which **career domains they can transition into** by combining their existing skills and experience with evidence from Hirist's recruitment data. This is a career decision-making platform, not a job portal or application tracker.

The MVP must answer: Which domains could I move into? Is there market demand? What skills transfer? What skills am I missing? What did professionals with similar backgrounds actually move into? What should I learn next?

Target users include a frontend developer moving into backend engineering, a developer moving into data analytics or data science, and a backend engineer exploring AI engineering.

## 2. User journey

1. Upload a PDF resume (or paste resume text if parsing fails).
2. Extract current domain, experience, skills and relevant work history.
3. Let the user review and correct the extracted profile.
4. Discover 3–5 alternative domains using actual mandatory job-skill overlap, including adjacent and more ambitious transitions where supported.
5. Retrieve Hirist market evidence and observed career transitions among comparable professionals; compare the switch paths side by side.
6. Select a domain to see transferable skills, the top 1–2 missing mandatory skills, evidence of previous switches and a prioritised learning roadmap.

## 3. MVP requirements (P0)

| ID | Feature | Required behaviour |
|---|---|---|
| F1 | Resume intake | Accept a text-based PDF or pasted text; show a clear error for unsupported or unreadable files. |
| F2 | Profile extraction | Use Divyam.AI to return structured skills, experience, current domain and work history. Never infer missing experience as fact. Allow corrections. |
| F3 | Switch paths (core) | Use `run_sql` on `jobs` and `job_skills` to identify 3–5 alternative domains/roles with the highest mandatory-skill overlap. For each, show compatibility, top 1–2 missing skills, open jobs, disclosed salary range and rationale. Filter by relevant experience and location where possible; exclude the current domain. |
| F4 | Market intelligence | Use the official Hirist MCP to fetch actual openings, hiring trends, skill demand and salary evidence relevant to each domain. |
| F5 | Comparison dashboard | Show comparable metrics, reasons, skill overlap and transition difficulty for each domain. Clearly distinguish measured data from derived estimates. |
| F6 | Skill gaps and roadmap | On domain selection, display transferable skills, missing required skills and 3–5 prioritised learning milestones. |
| F7 | People like you who switched (standout) | Use aggregate `candidate_experience` history via `run_sql` to identify real observed moves from comparable source roles to target domains, including distinct people counts and experience bands where derivable. Use `talent_flow` as supplementary company-mobility evidence, never as proof of domain switches. |

## 4. Screens

**Screen 1 — Resume and profile:** Upload/paste input, analyse button, extracted profile review, optional location and target-domain preferences.

**Screen 2 — Career comparison:** Current profile summary, 3–5 switch-path cards or comparison rows showing compatibility, top 1–2 skill gaps, disclosed salary range, active opening count, hiring trend and difficulty. Include a prominent **People like you who switched** panel with observed destination roles, distinct candidate counts and experience bands where available.

**Screen 3 — Domain detail (can be a panel on Screen 2):** Transition rationale, market evidence, observed career journeys in aggregate, transferable and missing skills, roadmap and relevant example roles.

Visual direction: clean, readable desktop-first analytics dashboard; use charts only when backed by actual data. Prioritise a reliable end-to-end workflow over animations or elaborate UI.

## 5. Hirist MCP integration

Official endpoint: `https://www.hirist.com/hiristTechground/mcp`

Transport: HTTP; authentication: bearer key provided by the hackathon. Access is **read-only**. Initialise the MCP client and discover tool schemas at runtime; do not invent parameter names or assume unverified response shapes.

| Tool | Usage | Priority |
|---|---|---|
| `list_reference_data` | Resolve exact skills, locations and functional-area values. | P0 |
| `hiring_trends` | Demand trend by domain/functional area and location where supported. | P0 |
| `skill_market_insights` | Skill demand, candidate supply and salary insights. | P0 |
| `search_jobs` | Find active openings and derive real requirements, experience fit and salary information. | P0 |
| `get_job` | Retrieve mandatory skill and job details when search results are insufficient. | P0 if needed |
| `describe_schema`, `run_sql` | Core queries for mandatory skill overlap, role-level salary/opening aggregates and observed historical domain transitions. Single read-only SELECT, maximum 500 rows and 10-second limit. | P0 |
| `search_candidates`, `get_candidate` | Optional supporting analysis of comparable career backgrounds; do not expose individual profiles. | P1 |
| `talent_flow` | Supplement historical transition analysis with observed company mobility when useful; not domain-switch evidence by itself. | P0 supporting, non-blocking |

Use fewer tool calls when possible. Fetch independent domain data concurrently with a small concurrency cap, bounded timeouts and graceful partial-result handling. Do not depend on a candidate ID from Hirist for an uploaded external resume.

## 6. Core SQL analysis

### A. Switch paths — discover the most realistic adjacent domains

- Normalise the user's skills against Hirist reference data. Query active jobs joined to `job_skills` (mandatory requirements), optionally `job_locations`, and role/functional-area lookups.
- Group by a stable domain/role family, not raw job title alone. Calculate each job's mandatory-skill match, aggregate the job-level scores across the domain (state the aggregation method), and rank domains by overlap. Exclude the user's current domain; apply relevant experience and location filters consistently.
- For each of the top 3–5 switching options, calculate distinct active job count, disclosed salary range (LPA), transferable skills and the top 1–2 missing skills ranked by prevalence among eligible jobs. Show the salary sample size. Longer gap lists can appear in domain detail.
- Avoid duplicated job counts from skill/location joins. If queries time out, use bounded filters and smaller aggregates. Do not treat partial samples as complete market totals.
- Illustrative card (not actual data): **Data Engineer — 70% match · Missing Spark and Airflow · ₹12–22 LPA · 340 openings.**

### B. People like you who switched — observed career transitions

- Use `candidate_experience` ordered by start/end year within each candidate to identify observed successive roles. Normalise historical designations into the same domain taxonomy used for switch paths; historical functional area is not directly stored per experience row.
- Select candidates whose earlier role/domain resembles the user's current domain. Use comparable experience at transition where it can be derived from dated work history; current candidate skills or total experience must not be treated as known historical values.
- Count distinct candidates per source-to-destination domain; exclude same-domain moves, ambiguous chronology (including unresolved overlapping/tied years) and ambiguous role classifications. Summarise counts by experience band only where timing and experience are sufficiently supported. Show cohort size and filters; suppress very small cohorts (e.g., fewer than five).
- Use `talent_flow` to complement the analysis with company-level movement, not to infer role changes. Show aggregate routes only, never candidate names or individual employment histories.
- Illustrative result (not actual data): **38 Java developers moved into Data Engineering, mostly at 3–5 years of experience.** Only display this pattern when a real query supports the count and the experience-band claim.
- MVP target: one credible observed-transition query and a ranked aggregate card/list. If a query fails, display unavailable rather than inventing results; prioritise this alongside switch paths over optional enrichment.

## 7. Comparison metrics and evidence rules

| Metric | Definition |
|---|---|
| Market demand | Number of relevant active openings, using matching filters. Clearly distinguish total counts from a sampled result set. |
| Hiring trend | Change in postings across comparable periods, only when sufficient history exists. Display period and location. |
| Salary | Disclosed salary range or aggregate and sample size; exclude missing salaries rather than treating them as zero. |
| Skill compatibility | Per job: matched mandatory skills ÷ identified mandatory skills × 100; domain score is the mean over qualifying jobs with mandatory skills. Normalise names using reference data; mark unavailable when no such jobs exist. |
| Skill gaps | Top 1–2 missing mandatory skills ranked by prevalence in retrieved relevant jobs; show the remaining gaps in domain detail. |
| Observed transitions | Distinct comparable candidates with an observed source-to-target role change, cohort size and experience bands when derivable. Not a success probability. |
| Transition difficulty | Low/medium/high heuristic based on skill and experience gaps, with a short explanation; not a prediction of hiring success. |

- Every market statistic must come from a real MCP response or a deterministic calculation over returned data. Keep the tool name, filters, period and sample size when available.
- Use `null`/`Unavailable` for missing evidence. Never generate fake jobs, salary values, trend data, or transition statistics for the actual demo.
- LLM reasoning can suggest domains and interpret metrics; it must not fabricate numerical evidence.
- Use only job-relevant skills, experience and stated preferences. Ignore gender and other unrelated personal attributes for career recommendations.
- People, company and institute names in the dataset are fictionalised. Do not present those identities as verified real-world employers or individuals.
- Historical transitions are observational evidence, not a guarantee that the user will successfully switch domains.

## 8. Technical approach

- **Frontend:** React + Vite + TypeScript + Tailwind CSS.
- **Backend:** Node.js + Express; PDF text extraction; MCP client; Divyam.AI integration.
- **Storage:** In-memory client/server state for the MVP; no persistent database or authentication.
- **Optional:** ElevenLabs voice interaction only after P0 is working.

Suggested backend boundaries (adapt to existing project conventions):

| Endpoint | Input | Output |
|---|---|---|
| `POST /api/profile` | PDF multipart upload or pasted text | Structured candidate profile |
| `POST /api/transitions` | Confirmed profile and optional preferences | SQL-ranked switch paths, market evidence, skill gaps, observed-transition aggregates and rationale |
| `POST /api/roadmap` | Confirmed profile and selected domain with evidence | Ordered learning milestones |

Keep a consistent typed contract for `CandidateProfile`, `DomainAnalysis`, `MarketEvidence`, `ObservedTransition` and `Roadmap`. Use numeric fields or `null` for statistics, rather than mixing numbers and text. Validate LLM JSON and external responses before returning them to the frontend.

Suggested environment variables: `HIRIST_MCP_URL`, `HIRIST_MCP_KEY`, `DIVYAM_API_KEY`, `DIVYAM_BASE_URL`, `DIVYAM_MODEL`. Confirm Divyam endpoint/model settings from the provided developer kit. Store secrets server-side in `.env`; include only placeholders in `.env.example`, never commit real keys. Do not log resumes or raw candidate profiles. Send only necessary skills, experience and preferences to external services; omit contact details.

## 9. Explicit non-goals and stretch goals

**Non-goals:** login, user accounts, databases, payments, actual applications, resume rewriting, interview prep, job alerts, recruiter dashboard, mass candidate search and complex multi-agent frameworks.

**P1 stretch only:** richer historical cohort breakdowns, career simulator, user-defined additional target domains and ElevenLabs voice counsellor. Basic observed-transition analysis and SQL switch paths are P0. Do not start P1 before the P0 journey works.

## 10. Two-hour execution plan

| Elapsed | Deliverable |
|---|---|
| 0–15m | Scaffold app; verify MCP authentication, inspect SQL schema, test a real SELECT and Divyam integration. |
| 15–30m | Resume extraction, structured profile and review UI. |
| 30–55m | SQL switch-path ranking, salary/opening counts and key skill gaps. |
| 55–75m | Observed career transition query; supplement with talent flow and hiring trends where quickly available. |
| 75–100m | Implement the comparison dashboard, observed-transition panel and partial-data states. |
| 100–110m | Implement a compact selected-domain roadmap and final evidence labels. |
| 110–120m | Test real end-to-end flow and rehearse a 3-minute demo. Freeze development before deadline. |

## 11. Acceptance criteria

- [ ] PDF upload or fallback pasted text leads to a confirmed, editable profile.
- [ ] At least 3 distinct alternative career domains are presented for a suitable test profile, ranked using SQL-derived mandatory skill overlap rather than LLM guesswork.
- [ ] Each switch path shows compatibility, the top 1–2 missing skills (where applicable), disclosed salary range and distinct active opening count, or explicitly unavailable fields.
- [ ] The comparison screen shows real aggregate observed domain transitions for a supported source cohort, including distinct candidate counts, source/destination roles and experience bands where available. Company mobility alone cannot satisfy this criterion.
- [ ] Official Hirist MCP is called at runtime; at least one verified real market metric appears with each successfully analysed domain.
- [ ] Candidate can compare domains, see missing and transferable skills, and open a prioritised roadmap.
- [ ] Missing data, failed API calls and invalid input do not crash the app or produce fabricated statistics.
- [ ] Credentials remain private; the project includes `.env.example` and run instructions.
- [ ] The main experience works within a three-minute demonstration.

## 12. Instructions for AI coding agents

1. Treat P0 and the acceptance criteria as the scope contract. If a feature does not directly support the user journey, defer it.
2. Inspect the repository before scaffolding. Reuse existing working code, dependencies and conventions instead of rewriting unnecessarily.
3. Verify live MCP integration first. If access is blocked, report the blocker and continue independent UI work using explicitly labelled fixtures; do not claim a mock integration is live.
4. Implement a minimal vertical slice (resume → one real SQL-ranked switch path → UI). Next implement observed transition counts and show them on the same dashboard; expand to multiple domains, then add the compact roadmap. Do not sacrifice either core evidence feature for UI polish or optional voice integration.
5. Separate integration, analytics, AI prompting and UI into small modules. Keep the code straightforward and testable.
6. At each milestone, run the available build/type checks and test the relevant workflow. Fix blockers before starting optional features.
7. Report completed features, outstanding blockers and assumptions honestly. Do not invent tool capabilities or change the PRD scope without approval.

**Demo message:** Traditional job portals help you find your next job. This platform helps you discover your next career, backed by hiring data.
