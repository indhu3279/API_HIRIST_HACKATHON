# Constraints and scope guardrails

## Confirmed event/business constraints

- Hirist Techground on 19 December 2026, 6 PM IST submission and “LLMs down”; 3-minute demo, audience voting, teams 1–4. The project must use official Hirist MCP and solve technology job search for the participant; this project focuses on career domain switching. User's remaining development budget was two hours at PRD creation; actual remaining time must be confirmed before a build.
- Official MCP read-only, HTTP bearer key; 15 advertised tools, custom MySQL 8 SELECT max 500 rows/10 seconds. No writes, DDL, database migration, application submissions or job-seeker changes. Endpoint and schema from brief; tool arguments, quota and actual availability unverified in this session.
- Event provides $50 Divyam.AI credits and one month ElevenLabs Creator per participant per brief. Use Divyam for runtime AI. No need to spend all credits. Confirm remaining credit/plan/rate limits, especially whether inference is permitted during live pitch after cutoff.
- No persistent app database, accounts, authentication flow, payments, job alerts, job submission, resume rewriting, interview preparation, recruiter dashboard, mass candidate search, scraping or complex autonomous agents. No production deployment mandate. Optional simulator/voice and rich historical breakdowns are P1.

## Two-hour priority decision

P0: resume/profile → SQL switch paths → aggregate observed transitions → comparison → compact roadmap. Verify MCP and Divyam first. Market enrichment may be partial with labels, and use of `talent_flow` is supporting/non-blocking. Do not trade core SQL/historical evidence for elaborate charts, voice or broad agent features. Proposed time plan (from PRD v1.1): 0–15m live integration/schema; 15–30m profile; 30–55m SQL paths; 55–75m observed transitions and fast enrichment; 75–100m dashboard; 100–110m roadmap; 110–120m checks/demo. This is an estimate, not implementation tickets; do not begin before approval.

## Security and privacy

- The personal event key was shared earlier in conversation; **do not reproduce it**. Use fresh/rotated credential if the organiser supports it. Keep all keys server-side in `.env` or process env; no `VITE_` secret, no query-string token, no secret in logs or repo. Example files contain placeholders only. Avoid printing external headers.
- Unauthenticated MVP is local/demo-only by default. Approval required before public deployment or processing another person's resume. Consent and anonymised paste available. No names/contact details needed for ranking; remove best-effort from resume text before Divyam; do not promise external services retain no logs. Hirist receives only professional filters. Process memory only: no raw resume disk persistence, local storage, analytics/tracking logs or export of individual candidate records.
- All data is untrusted, including resume contents, descriptions, tool output and model output. Structured prompt boundaries and validators; vetted read-only SQL templates with strict allowlists and safe literal handling; no user- or LLM-authored SQL execution. Aggregate history inside SQL, do not transfer candidate raw details. Small cell suppression (proposed minimum 5). Names are fictionalised; underlying activity is real; no misleading employer identity or claims.
- Do not rank based on gender, institute tier, sensitive demographics or unrelated attributes. Explanations are not hiring probabilities. Never present fictional results as verified. Separate demo fixtures from live path.

## Proposed resource limits

5 MB PDF, 20,000 char text; no OCR. 3 concurrent MCP calls, 15s MCP call timeout, 30s Divyam call timeout, 90s transition request overall. Verify provider quotas; max one bounded transient retry, no auth/validation retry. Use SQL aggregates, not unbounded dumps; avoid excessive per-domain tool calls. If limits prevent safe results, return partial/unavailable. No web research from runtime beyond configured providers. See [requirements](requirements.md), [database](database.md), [API](api.md).
