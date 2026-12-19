# Testing and quality gates

No implementation/tests are generated yet. This is the verification strategy for the two-hour MVP. Use existing test runner if present; mock external responses for deterministic logic tests; live checks separately with event credentials. Fixtures must be clearly labelled and never displayed as real.

## Required coverage

| Test ID | Requirements | Type | Scenario and expected result |
|---|---|---|---|
| T01 | F1, V1 | Unit/API | Text PDF and pasted input; empty/invalid/oversize/scanned/encrypted PDF returns correct error/paste fallback; truncation warning. |
| T02 | F2, V2, BR-06 | Integration (mock) | Divyam valid structured profile, malformed JSON, instruction-like resume text; output validated, unknown null, no execution of embedded commands, no invented facts. |
| T03 | F2, V2, V7 | UI/E2E | User edits role/domain, skill and experience, confirms; analysis uses edits; stale request can't overwrite current view. |
| T04 | F3, DB-00/01 | Unit/query fixture | 2 of 4 mandatory skills → 50%; duplicate skill/location rows don't inflate score or opening count; exact mapped aliases; missing mandatory data excluded from score. |
| T05 | F3, DB-01/03 | Unit/query fixture | Mean of job-level scores, stable rank and tie-break, current domain excluded, sort by missing skill prevalence, top two shown; fewer actual paths displayed without padding. |
| T06 | F3, F4, DB-02 | Unit/query fixture | Only valid disclosed salary ranges included, full observed min/max and sample count, distinct eligible jobs; missing values null; exclude unknown bounds when filtering experience; city scope correct. |
| T07 | F4, BR-01 | Unit/integration | Comparable periods trend sign/change; prior zero/different period → percent unavailable; sample vs full count explicit. Hirist tools' filters preserved. |
| T08 | F7, DB-04 | SQL/fixture | Clear prior/subsequent designations, same-domain exclusion, ambiguous/tied/overlapping years excluded; multiple moves same target count one distinct candidate; current role null end usable as destination only; candidate can appear in multiple targets. |
| T09 | F7, DB-04 | Unit/query fixture | Count 4 suppressed; 5 eligible displayed; missing experience band omitted; historical experience not inferred from current experience/skills. Company mobility alone cannot pass. |
| T10 | F5, F7, V4–6 | UI/API | Complete, partial, no results, unavailable history, missing salary, suppressed cohort, 429 or timeout. Preserve successful metrics, no fake statistics. |
| T11 | F6 | Integration/UI | 3–5 valid ordered milestones based on target gaps; provider failure leaves comparison accessible; unknown gaps produce unavailable. |
| T12 | N1, N3, BR-06–07 | Security/integration | No keys in client bundle, response, logs, specs, repo; no raw resume sent to Hirist, minimal contact data to Divyam; no arbitrary SQL route; malicious text/skill can't change query syntax. |
| T13 | N2, N5 | Manual | Loading, retry and latest-request handling; keyboard access; mobile 360px; no clipping; deadline/timeout clear. |
| T14 | N1, F1–F7 | Live smoke/E2E | Real MCP discovery and SELECT, real Divyam profile, 3 supported paths across domains, actual aggregate career switches for a suitable anonymised fixture, roadmap. Check source filters/periods and expected output before presentation. |

## Verification layers

- Unit: pure score/count, taxonomy/alias, date/chronology, suppression, ranking, salary/trend and schema validators. Hand-compute tiny fixtures; compare to result. Query fixtures are test-only, not live evidence.
- Adapter integration: mocked transport and model; verify auth setup (not print), tool listing/arguments, SQL read-only restrictions, timeouts/caps, structured validation, partial failure.
- Live event smoke: call `list_reference_data`, `describe_schema`, one real aggregate SQL for switch paths, one for historical cohort, relevant `hiring_trends`, `skill_market_insights`, `search_jobs`; test Divyam profile and roadmap. `get_job` and `talent_flow` conditional on available supported context. Never claim tests passed if not run.
- E2E: use a consented anonymised sample with known likely supported domain; upload/paste → confirm → compare → history → roadmap; repeat with no results/failure; test reload (session resets). Avoid costly browser automation if a reliable manual walkthrough suffices.

## Definition of done

All P0 acceptance rules in [requirements](requirements.md) satisfied on a supported test profile; N1 live services verified; deterministic calculations and history chronology checked against fixtures; no invented stats or personal data disclosure; a reproducible run guide + `.env.example` placeholders after approval; builds/type checks clean; demo path can be shown in three minutes. Confirm fallback states do not turn failed live evidence into false success. P1 is not required. Report any incomplete criterion, rather than claiming a live success. Review must precede implementation.
