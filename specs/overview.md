# Career Transition Intelligence Platform

> Specification status: **proposed for review; implementation not authorised by this document**. Scope baseline: Career_Transition_PRD.md v1.1, user-stated requirements and official Hirist Techground brief, 19 December 2026. All specs describe the same two-hour hackathon MVP; later refinements labelled **Proposed** require review. No product name or visual brand has been finalised.

## Product and audience

Technology professionals who want to **change domains**, not merely employers, struggle to determine which transitions are realistic, whether there is demand, what their existing skills are worth and what they should learn. Examples include frontend → backend, developer → data analyst/data scientist, backend → AI engineering or Java developer → data engineering.

The product accepts a resume, extracts an editable professional profile, identifies alternative role/domain families, and combines live Hirist recruitment evidence with Divyam.AI interpretation to help the person choose a transition and prioritise learning. It is a career decision tool, not a job board, recruiter product or predictor of job offers.

## Value proposition

- **Switch Paths (core):** SQL-derived mandatory skill overlap, top 1–2 missing skills, distinct active openings and disclosed salary ranges across 3–5 plausible alternative domains.
- **People Like You Who Switched (standout):** observed historical switches among people with comparable prior roles, count of distinct candidates and experience bands when supportable. This is evidence of historical mobility, not proof of future success.
- **Next steps:** compact, personalised roadmap grounded in the missing skills and market evidence, with context about uncertainty.

Illustrative examples (not live results): Data Engineer — 70% match, missing Spark and Airflow, ₹12–22 LPA, 340 openings; 38 Java developers moved into Data Engineering, mostly at 3–5 years of experience. Never display these numbers as real unless a live query independently establishes them.

## MVP and success

| Priority | Outcome | Requirement |
|---|---|---|
| P0 | PDF/paste and confirmed editable profile using Divyam.AI | F1–F2 |
| P0 | Switch paths ranked using live Hirist SQL, enriched with market trends and skills | F3–F4 |
| P0 | Comparison with provenance, missing-data handling, and domain detail | F5 |
| P0 | Compact learning milestones for a selected path | F6 |
| P0 | Real aggregate career transition evidence | F7 |
| P1 | Richer historical cohorts, company mobility enrichment, career simulation, voice counsellor, custom comparison domains | P1-01–04 |

For the MVP demonstration, a user can confirm a profile, see at least three distinct alternatives and at least one real supported source-to-target historical cohort, compare paths, and open a roadmap in three minutes. For an unsupported profile or incomplete data, honest partial results take precedence over meeting a numeric display target. See [requirements](requirements.md) and [testing](testing.md).

## Boundaries and future vision

Use a React browser UI, a Node/Express backend, official read-only Hirist MCP and Divyam.AI. No account creation, persistent application database, real job applications, interview prep or elaborate multi-agent orchestration. Longer-term, richer mobility patterns and scenario simulations can extend this evidence layer. Do not expand P0 without approval.

## How agents should use these specs

Start here, then read [requirements](requirements.md), [data flows](data-flows.md), [API](api.md) and [architecture](architecture.md). Read [constraints](constraints.md) before any build; resolve blockers in [open questions](open-questions.md). [Decisions](decisions.md) labels confirmed and proposed choices. Within these files, requirements own behaviour, database owns source schema and metric semantics, API owns wire contracts, design owns presentation, and testing owns verification. If something conflicts, stop and ask rather than silently override the requirement. Prior PRD remains background, not a competing build checklist once this package is approved. No implementation work is authorised yet.

## Evidence basis

- Official attendee-only brief supplied by the user: 15 MCP tools, real skills/salaries/application outcomes with fictionalised names, read-only MySQL 8, three-minute pitch, 6 PM cutoff (IST).
- Career_Transition_PRD.md v1.1: required F1–F7, SQL switch paths and career transitions, Divyam.AI and official MCP, two-hour remaining build budget.
- Earlier independent Hirist MCP repositories are **not** the official event integration and must not be used as authoritative tool contracts.
