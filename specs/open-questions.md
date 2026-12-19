# Open questions, assumptions and blockers

Status: unresolved at specification delivery. No application repository, credentials, live tool responses or competitor UI assets were verified during this specification pass. The latest PRD and supplied official brief were the source of truth. User must review and approve before implementation.

## Approval and blocking checks

| ID | Topic | Question / proposed default | Impact |
|---|---|---|---|
| Q01 | Scope approval | Approve these 13 specs as source of truth (P0 includes both SQL evidence features); confirm actual time left before 6 PM IST. | Blocking implementation authorisation. |
| Q02 | Repository | No application repository was provided in current workspace. Which repo should agents implement in? Preserve its existing layout/lockfile when available. | Blocking build location, not specs. |
| Q03 | Hirist credentials and transport | Is the official bearer key active/rotated? Confirm runtime connection and 15 tool schemas, auth/transport; no secrets in chat/specs. | Blocking live evidence. |
| Q04 | SQL support and speed | Does `run_sql` accept required SELECT/CTE/window functions and safe bindings? Confirm schema, actual field types, role reference values and query performance under 10s. Use bounded aggregate SELECTs and alternative equivalent SQL when supported. | Blocking F3/F7 if aggregate evidence cannot be retrieved. |
| Q05 | Divyam configuration | Confirm valid key, endpoint, permitted/routed model identifier, structured-output compatibility, remaining credits and rate limits. | Blocking profile and roadmap reasoning. |
| Q06 | Demo inference cutoff | Confirm whether 6 PM LLM stop includes live inference in pitches. Prepare labelled pre-cutoff evidence backup if allowed. | Demo plan risk; not permission to break event rules. |

## Product and analytics assumptions for review

| ID | Assumption / unresolved choice | Proposed treatment |
|---|---|---|
| Q07 | Domain taxonomy / earlier ambiguous titles | Use shared vetted role-family mapping; verify functional-area values against actual data. Exclude unclear histories and ask profile user to correct unclear source role. |
| Q08 | Comparable experience and missing data | Use exact range filter where known; no filter if candidate exp unknown, explicit scope. Historical experience proxy only from dated history; strict ambiguous chronology exclusion; suppress counts under 5. |
| Q09 | City and remote scope | Optional exact city filter; no default city or remote-only matching for P0. Unfiltered if omitted; unknown selected city must be corrected. Future remote/hybrid filters require verified `work_mode` values. |
| Q10 | Salary and difficulty definitions | Full observed disclosed salary range + sample; compatibility mean by job; thresholds 75/50% for difficulty heuristic with explanation; no probability. |
| Q11 | Meaning of opening counts and trend coverage | Complete count only when aggregate complete, otherwise sampled count labelled separately. Trends may be from wider period/cohort; scope explicit, no apples-to-oranges comparisons. |
| Q12 | Talent flow | `talent_flow` describes company mobility and is supporting only; use when relevant fictional dataset company ID can be determined. `candidate_experience` SQL is the hard evidence for domain switches. Confirm actual parameters. |
| Q13 | Candidate history limitations | Year-only chronology and truncated records may limit attribution/cohort; no assumption current skills/history represent historical skills. Distinct people counts can overlap destinations; no promise of representative population-level outcome. |
| Q14 | Privacy/deployment | Local/demo-only, consented resume; provider retention policies not verified. Public deployment or real third-party resumes require approval and stronger access/privacy controls. |
| Q15 | UX and library choices | Brand name, palette, libraries, size/time limits and simple API shapes proposed in specs. Confirm or accept defaults; avoid bikeshedding before deadline. |
| Q16 | Demo profile | Choose a consented anonymised profile with real supported source cohort and skills before demo testing. No fake evidence if chosen profile yields no cohort. |

## Risk mitigation

- **History query too slow/ambiguous:** prioritise simple aggregate SELECT over elaborate matching; use narrowly scoped source-role mapping, suppress tiny cohorts; if unsupported, report unmet F7 rather than claiming success. Never use `talent_flow` as substitute.
- **Rate limits or endpoint unavailable:** preserve real partial output; retry only bounded transient failures; labelled backup only under event rules; return explicit blocker rather than switching provider secretly.
- **LLM output not valid JSON or biased:** validate output, restrict prompts to profession-relevant fields, use deterministic evidence and explain limitations. Never invent numbers.
- **Time squeeze:** defer optional features and chart polish; prioritize SQL paths and cohort evidence, compact text roadmap and end-to-end verification. Confirm any reduction to P0 with the user.

## Review requested

Approve or correct this specification package, particularly Q01–Q06 (scope, repo and live integration), Q07–Q12 (analytics assumptions), and Q14–Q16 (deployment, UI defaults, demo profile). No code, dependency installation, scaffolding or implementation tickets should be created until user approval.
