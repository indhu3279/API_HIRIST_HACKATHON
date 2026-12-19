# Product and architecture decisions

This register records the choices and rationale for reviewers. Confirmed = explicitly agreed or retained in PRD v1.1/official brief. Proposed = concrete implementation clarification that does not become final until review. No decision here authorises implementation. See [open questions](open-questions.md).

| ID | Status | Decision | Rationale, alternative and trade-off |
|---|---|---|---|
| D01 | Confirmed | Career domain switching, not job switching or recruiter screening | Solves the user's stated problem; alternative generic job assistant is crowded and out of scope. |
| D02 | Confirmed | Hirist official MCP is mandatory and is source of employment evidence; Divyam.AI provides AI reasoning | Event integration + user requirement; no independent scraping/third-party MCP and no unsupported LLM market data. |
| D03 | Confirmed | Two standout P0 features: SQL-ranked switch paths and observed historical transitions | Distinguishes product from generic AI advice; more demanding analytics, so defer voice and simulation. |
| D04 | Confirmed | SQL score is mandatory skill match per job then mean across scored jobs per domain; show score denominator and top 1–2 gaps | Transparent and achievable; avoids black-box matching of an external resume. Not hiring probability. |
| D05 | Confirmed | Use history designations rather than current role to infer domain switches; distinct people counts; `talent_flow` is company mobility context | Prevents conflating company moves or current skills with past domain changes; year-only records limit attribution. |
| D06 | Confirmed | React/Vite/TS/Tailwind; Node/Express; official MCP SDK and Divyam; in-memory state | Familiar stack and 2-hour constraint. No Next.js/server framework migration, Java, persistent DB or agent orchestration. |
| D07 | Confirmed | No application/authentication/account/real profile write flows | Read-only service and limited time; no production suitability claim. |
| D08 | Confirmed | Missing data shown unavailable; partial output allowed; fictionalised identities not presented as verified | Evidence integrity, no generated market statistics. |
| D09 | Confirmed | Three-minute demo; compact roadmap P0, ElevenLabs P1 | Real populated comparison is primary screen; voice adds integration risk. |
| D10 | Proposed | Shared vetted domain taxonomy based on source functional-area family/category where usable plus designation/title mapping | Grouping raw title strings fragments roles; arbitrary LLM categories hinder reproducibility. Mapping validation required at event. |
| D11 | Proposed | Use active jobs/known experience range and optional exact preferred city; exclude unknown experience bounds when experience filter applied, no default location | Consistent comparison; may reduce coverage; explain excluded data and unfiltered conditions. |
| D12 | Proposed | Use disclosed full salary range min-of-min/max-of-max and distinct sample; not typical salary | Simple and deterministic. More robust percentiles could be P1; full range sensitive to outliers. |
| D13 | Proposed | Suppression <5 people per destination/band, chronology strict, experience proxy years since first recorded role and fixed bins | Avoid overclaiming and privacy risk; can shrink cohorts. No reconstruction from current candidate experience. |
| D14 | Proposed | Difficulty score bins: low ≥75% match; medium ≥50% and <75%; high <50%, based only on supported mandatory overlap plus known experience constraints; unknown score → null | Direct explainable heuristic, not measured employability. When a gap in experience is known, surface reason; cohort is experience filtered where available so don't invent experience penalties. Thresholds not empirical. |
| D15 | Proposed | Three synchronous API operations with request-local state; client carries selected domain/gaps to roadmap | Simpler than jobs/queues/session store. No separate API for each tool; partial result semantics handle timeouts. |
| D16 | Proposed | Provider adapters hide transport/prompt/schema, vetted read-only query templates | Avoid arbitrary generated SQL, minimise coupling, easier tests. Some query flexibility sacrificed for safety. |
| D17 | Proposed | 5 MB/20,000 chars, 3 concurrent MCP calls, 90s analysis deadline; one bounded retry | Protect demo reliability and credit budget; adjust if event tool limits are stricter. |
| D18 | Proposed | System sans, neutral light analytics dashboard with blue primary; comparison and history prominently on same screen | Clarity and speed, no custom brand work. |
| D19 | Proposed | Local/same-origin demo only, informed consent before external resume processing; redact contact data best-effort | No production auth/persistence; external retention not verified. Public deployment needs additional approval. |
| D20 | Proposed | Open roadmap on explicit click and use compact 3–5 practice milestones | Reduces calls, preserves comparison even if AI fails; no time or salary guarantees. |

## Change protocol

Record future decisions here as approved/proposed/rejected, update canonical owner spec and relevant tests/acceptance criteria; do not create contradictory parallel copies. Existing PRD v1.1 is source background. Once the spec set is approved, use these files as the single source; meaningful scope changes need user approval. No implementation tickets until approval.
