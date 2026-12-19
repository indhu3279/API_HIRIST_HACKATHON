# Requirements

Status: proposed specification for approval. IDs preserve PRD v1.1. **P0** is the minimum product; **P1** is deferred. Implementation must not start before approval.

## Functional requirements and acceptance

| ID | Priority | Requirement | Testable acceptance |
|---|---|---|---|
| F1 | P0 | Intake a text-based PDF or pasted resume; one source per analysis. | Valid PDF/paste reaches extraction; empty, invalid, oversized or unreadable PDF gives a helpful actionable error and paste fallback. |
| F2 | P0 | Extract structured current role/domain, skills, experience, work history using Divyam.AI; allow editing before analysis. | No inferred experience is treated as fact; unknown values stay null. User can edit skills, experience and role/domain and confirm; without role/domain and at least one skill, analysis cannot start. |
| F3 | P0 core | Use Hirist `run_sql` to rank 3–5 alternative domains by real mandatory job-skill overlap; exclude current domain. Display two key gaps at most on summary, salary range and distinct opening count. | Supported test profile yields ≥3 distinct alternative domains; per-domain score follows DB-01; duplicate joins do not inflate counts; unavailable evidence is explicitly marked. |
| F4 | P0 | Retrieve actual market evidence through Hirist `hiring_trends`, `skill_market_insights`, `search_jobs` and SQL. | Supported domains have live observations including clear scope, units, filters and sample size where known. Missing trend/salary is null, never fabricated. |
| F5 | P0 | Compare domains side by side with score, count, top gaps, salary, market trend, difficulty and evidence. | User can select a row; numbers remain associated with correct domain; partial/no results are clear, and keyboard navigation works. |
| F6 | P0 | Use Divyam.AI to generate a concise roadmap with 3–5 ordered milestones for selected path. | Roadmap addresses missing mandatory skills in priority order, includes concrete learning/practice outcomes; if gaps are unknown it says so and avoids a false roadmap. |
| F7 | P0 standout | Count distinct comparable candidates with observed consecutive source-to-target domain changes via `run_sql` and `candidate_experience`. Supplement with `talent_flow` only if meaningful. | Supported source cohort returns real aggregate count and destination(s), cohort/filter context and bands when derivable; small cohorts suppressed; no individual records or false domain claims from company mobility alone. |
| P1-01 | P1 | Rich historical cohort breakdowns and extended company movement insights beyond the basic conditional P0 enrichment. | Deferred until P0 complete. |
| P1-02 | P1 | Interactive hypothetical career simulation. | Deferred. |
| P1-03 | P1 | User-defined additional domains to compare beyond automatic alternatives. | Deferred; optional location preference remains P0. |
| P1-04 | P1 | ElevenLabs conversational career counsellor. | Deferred. |

## Business rules

- BR-01 Evidence: numeric results solely from verified MCP responses or deterministic calculations; distinguish source metrics vs heuristic interpretations. No invented market facts or filled-in gaps. Preserve filter, period, source, sample/count metadata (see [database](database.md)).
- BR-02 No actual applications or profile changes: Hirist is read-only, with fictionalised people/company/institute names; no claim an individual posting or employer is independently verified. Do not expose individual candidates.
- BR-03 Relevant features only: skills, role history, years of experience, location preference. Do not use gender, unrelated characteristics, or institute prestige to rank a switch.
- BR-04 Career compatibility is not a hiring probability. Transition difficulty is an explained heuristic. Evidence of prior moves does not establish causation or predict success.
- BR-05 Source and target roles share one domain taxonomy. Historical role mapping must use the experience record designation, not current candidate role/functional area. Ambiguous history excluded from counts.
- BR-06 Input is untrusted: no resume text or model output can override system instructions, execute arbitrary SQL/tools or reveal credentials. Never interpolate raw candidate text into SQL.
- BR-07 Consent: make it clear before upload/analysis that selected profile information and sanitised resume text are processed by Divyam.AI and Hirist queries use professional criteria. Keep contact details out of the payload; accept anonymised paste, never claim vendor zero-retention.

## Validation and edge cases (proposed concrete limits)

| ID | Rule / case | Behaviour |
|---|---|---|
| V1 | One PDF ≤5 MB, check declared type and parse signature; or nonempty pasted text ≤20,000 characters. | 400/413/415/422 as appropriate; no OCR; fallback paste. Limit extracted text to 20,000 chars; disclose truncation for review. |
| V2 | Editable profile: role/domain nonempty; at least one skill; experience years null or 0–60; optional city normalized to reference data. | Trim/dedupe skills; resolve aliases; unknown or unsupported values visibly flagged and not treated as canonical skills. |
| V3 | Missing known experience or location criteria. | If experience unknown, do not filter by it; label experience-unfiltered. Location omitted means no location filter. Unmapped selected city requests correction; no silent city fallback. |
| V4 | No mapped mandatory skills or no eligible jobs. | Show only defensible results, fewer than 3 if needed, explain what to edit; zero valid results distinct from unavailable. |
| V5 | Missing/invalid salary, history or ambiguous roles. | Do not show zero salary or estimated counts. Reject ambiguous chronology; suppress counts <5. Salary range only when valid disclosed range. |
| V6 | Provider error, timeout, quota, invalid JSON. | Return typed error or partial result, actionable retry. Never quietly switch to mock data. |
| V7 | User edits input, repeats analysis or navigates during loading. | Invalidate stale result; latest request wins; prevent duplicated requests in flight. |

## Non-functional requirements

| ID | Requirement | Verification |
|---|---|---|
| N1 | Real integration | Official Hirist MCP and Divyam.AI must both be used within P0. Test live, not just mocks. |
| N2 | Responsive reliability | Loading status and explicit partial/error states; proposed outbound timeouts: 15s MCP call (server SQL execution max 10s), 30s Divyam call, 90s overall transitions request; cap concurrent MCP calls at 3. |
| N3 | Security/privacy | Bearer keys server-side only, redacted logs, read-only vetted SQL, no persistent resumes or profiles, no personal identifiers shown. |
| N4 | Simple deployment | One frontend + one backend; local dev is sufficient. README/run instructions and `.env.example` placeholders required after approval. |
| N5 | Usability | Three-minute end-to-end demo; desktop-first, responsive single column on narrow screens, accessible buttons/forms/keyboard focus and readable contrast. |
| N6 | Data integrity | Runtime schema validation and deterministic numeric aggregation; null vs zero distinction, evidence metadata, safe fallback. |

See [API](api.md) for error codes, [design](design.md) for screens, [testing](testing.md) for verification and [constraints](constraints.md) for time limits.
