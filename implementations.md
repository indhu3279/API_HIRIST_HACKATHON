# Career GPS implementation tickets

**Build window:** 60 minutes from kickoff, or the event cutoff if earlier. **Demo:** 3 minutes. **Repository:** `API_HIRIST_HACKATHON`. The checkout contains a README and product specs, so the first ticket sets up the app while delivering the first user flow.

This plan sets the one-hour build order. The eight-screen Career GPS brief and the supplied mockups guide the UI. Use [requirements](specs/requirements.md), [API contracts](specs/api.md), [database semantics](specs/database.md) and [testing](specs/testing.md) for the underlying behavior. This document records the screen, API and scope updates to those earlier specs.

## One-hour scope

| Priority | What to deliver |
| --- | --- |
| Required | Paste an anonymized resume with consent, review the profile extracted by Divyam.AI, edit it and confirm it. Show the count of entered skills matched to Hirist and provide market health for existing skills (F1–F2, F4). |
| Required | Show three to five supported SQL-ranked paths, compare them with live trends, and open a selected domain's gaps, transferable skills and posting history (F3–F5). |
| Required | Show at least one verified aggregate source-to-destination career switch for the supported demo profile. Show cohort size and the most common experience band where supported (F7). |
| Required | Open three to five actionable Divyam.AI milestones and up to five live Hirist openings for the selected path (F4, F6). |
| Add only after the live flow passes | Text-based PDF or richer experience-band chart styling. Pick at most one before the freeze. |
| Deferred | Model-generated per-path rationale, `talent_flow` company mobility, simulator, voice, user-added domains, accounts, persistence and public deployment. |

Use React/Vite/TypeScript/Tailwind and Express/TypeScript with a single npm lockfile and local `/api` proxy. Store state in memory. Support three to five ranked paths, aim for three in rehearsal, and show fewer if the data only supports fewer.

## UI handoff

Use the supplied mockups for the navy header, light background, blue active step and action buttons, white cards, profile summary and purple standout history screen. Build one shared stepper with Back and Next. Keep the confirmed profile when moving between steps, and carry the selected path into screens 6–8. Clicking a path card opens its deep dive. The Compare step remains accessible from the stepper and Next control. Editing a profile invalidates dependent results. On narrow screens, let the stepper scroll and stack the cards. Provide accessible table headings and visible keyboard focus.

| Screen | Ticket | UI and live data |
| --- | --- | --- |
| 1. Your profile | T01 | Role/domain, experience, editable skill chips, preferred city and verified matched/entered skill count. [Profile mockup](<C:/Users/under/Downloads/WhatsApp Image 2026-12-19 at 17.03.49.jpeg>) |
| 2. Your skills’ market health | T01 | One row per entered skill. Show verified openings or postings for their reported period, candidate supply, demand per candidate and median disclosed salary where supplied by `skill_market_insights`. |
| 3. Switch paths | T02 | Three to five ranked domain cards with match %, top one or two gaps, active openings, disclosed salary range and sample, and difficulty. [Path cards mockup](<C:/Users/under/Downloads/WhatsApp Image 2026-12-19 at 17.04.02.jpeg>) |
| 4. Compare side by side | T02 | Same domain IDs and order as screen 3. Show match, openings, salary range midpoint, trend, distinct skills to learn and available switch counts. [Comparison mockup](<C:/Users/under/Downloads/WhatsApp Image 2026-12-19 at 17.04.02 (1).jpeg>) |
| 5. People like you who switched | T03 | Headline one verified route and distinct count. Show eligible cohort size and most common supported experience band. Hide groups under five. [History mockup](<C:/Users/under/Downloads/WhatsApp Image 2026-12-19 at 17.04.03.jpeg>) |
| 6. Domain deep dive | T02 | Transferable skill chips, missing skills ranked by jobs requiring them, and the selected area's latest six months of postings where available. [Deep-dive mockup](<C:/Users/under/Downloads/WhatsApp Image 2026-12-19 at 17.04.03 (1).jpeg>) |
| 7. Your roadmap | T04 | Three to five ordered milestones with a skill, practical exercise and verified share or number of jobs requiring that skill where available. |
| 8. Jobs to try now | T04 | Up to five verified active `search_jobs` results scoped to the selected domain. Show the title and available posting details. |

Screens 2, 7 and 8 use the written brief and the shared shell. Mock profile values, counts, salary ranges and chart points are illustrative. Runtime metrics and chart data must come from live results or deterministic calculations over those results.

## Dispatch and integration

| Elapsed | Work and checkpoints |
| --- | --- |
| 0–8 min | Dispatch T01–T04 in parallel. T01 publishes the scaffold, shared wire types and shell. T02 discovers Hirist tool schemas and runs a small verified aggregate SELECT. T01 verifies a structured Divyam request. T03 inspects the history schema and supported designation values. T04 builds against a test-only path. Report redacted access, quota, schema or inference blockers by minute 8. |
| 8–25 min | T01 connects paste, editable profile and one live skill-market row. T02 connects confirmed profile to at least one live path and trend, then expands the ranking. T03 verifies a real cohort aggregate. T04 connects the roadmap and selected-domain jobs view. |
| 25–40 min | Wire all eight views. Pick an anonymized demo profile with three paths, a lead-path gap, a publishable cohort and live job results. Verify filters and claims against actual responses. |
| 40–48 min | Fix blockers and rerun the demo. If all required gates are already green, use remaining time for at most one optional enhancement. |
| 48–60 min | Freeze features. Run build/type checks, rehearse the timed demo and record which live gates passed. Confirm event inference cutoff with supplied event materials. If inference during the pitch is disallowed, use a clearly labelled pre-cutoff capture of verified results if event rules permit. |

### Shared handoff

- **T01 owns shared setup and shell.** Own the manifests, lockfile, environment placeholders, shared API types, `client/src/App.tsx`, step navigation, and Express entry point. Mount each ticket's exported screen components and route handlers. Use the [API document](specs/api.md) as the base so T02–T04 can start feature modules before the scaffold lands. Tell T01 which runtime dependencies your slice needs.
- **T02 owns the transition route and Hirist integration.** Export the server-only adapter, canonical skill and city resolution and shared taxonomy for the other tickets. Import T03’s `getHistory` into transitions and keep `paths` and `history` independently fallible. Store the selected `domainId` in the shell so T04 can open roadmap and jobs directly from the deep dive.
- **T01 owns the Divyam adapter.** Export the server-only structured generation helper for T04, with provider details encapsulated. Use the verified event base URL and model. T04 owns the roadmap prompt and output validator.
- **Use a single profile shape throughout.** Confirmed `CandidateProfile` feeds `/api/transitions`. Its `DomainAnalysis` items carry `gapsAvailable`, bounded `skillGaps`, transferable skills and scoped metrics. `/api/roadmap` receives the profile and selected path. Retain the [success/error envelopes](specs/api.md#shared-contract), stable domain IDs and numeric-or-null fields. Label test inputs and keep test-only fixture data out of runtime paths.
- **Add two scoped API operations.** T01 owns `POST /api/skills/market` for resolving submitted skill strings and fetching market rows in bounded batches. A resolution-only request returns matched and unmatched skills for screen 1. T04 owns `POST /api/jobs` for a canonical domain ID and optional validated city/experience filters, returning up to five jobs with their evidence scope. Use the existing envelopes. T02 extends trend evidence with month/count points and gap evidence with a denominator and coverage; T01 publishes the updated wire fields.
- **Keep shared-file changes with their owner.** If using separate checkouts, provide agents this file, `specs/` and access to the linked references. Land the scaffold before integrating feature diffs. Run checks on the integrated checkout.

With warm reference data, budget **two core SQL calls**, then up to one `hiring_trends` call per distinct supported area, one `skill_market_insights` call per uncached canonical skill examined, and one `search_jobs` call per selected path and filter set when the jobs view opens. Batch skill queries only if the discovered tool supports it. Load skill rows in small batches when screen 2 is visited, with every entered skill visible and pending, unavailable or populated as appropriate. Fetch the leading path's trend first and reuse the same series in comparison and deep dive. Cache only nonpersonal evidence by canonical skill/area and filters for the demo session. Keep the shared three-call cap and let SQL results render even while insights are pending. Discovery, setup reference data and SQL smoke checks are separate. Report the actual tool count if verified response shapes require additional aggregates.

## T01 · Confirm an editable profile and assess existing skills

**Owns:** Screens 1–2, `POST /api/profile`, `POST /api/skills/market`, Divyam adapter, top-level wiring and run instructions. **Handoff:** Confirmed `CandidateProfile` and preferences to T02, structured generation helper to T04. **Target:** Scaffold and provider check by minute 8, live profile and initial skill-market rows by minute 25.

- Set up one local app, server-only `.env` loading, an ignored local `.env`, `.env.example` placeholders and README dev/build/check commands. Name the required keys `HIRIST_MCP_URL`, `HIRIST_MCP_KEY`, `DIVYAM_BASE_URL`, `DIVYAM_MODEL` and `DIVYAM_API_KEY`. The official MCP URL is in [tech stack](specs/tech-stack.md). Take the Divyam endpoint/model from the event kit and verify them. Keep credentials and raw provider errors out of logs and the browser.
- Build the consented paste form, limit input to 20,000 characters, and call the profile endpoint. Validate source and consent server-side. Before sending to Divyam, remove unnecessary name/contact details where identifiable and bound the input. Treat resume text as data and validate returned fields. Unknown experience stays null and missing role/skills are visibly editable.
- Render editable role, domain, skills, experience and preferred city with extracted work history. Require role/domain and at least one skill before confirmation and validate nullable experience in the 0–60 range. Use T02's reference resolver for the matched/entered skill count and label unmatched skills. Validate a supplied city against Hirist reference data and let the user correct unrecognized values. Show pending and retry states. On edits, clear downstream results and ignore responses issued for earlier inputs.
- Render one market row per entered skill. Use T02's adapter to query `skill_market_insights` for canonical skills and show reported jobs, candidates and median disclosed salary where supported. Identify the period when the tool reports monthly postings. Divide jobs by candidates only for compatible filters, definitions and periods with a positive candidate count. Use unavailable for an unreported median and for unmatched skills. Keep this screen skippable while rows load.
- **Acceptance:** A real Divyam profile can be edited and confirmed. Hirist match totals reflect those edits, and a skill row displays real scoped market evidence. Empty input, missing consent and provider errors have a useful recovery. Only professional filters reach Hirist. If PDF is added, keep it memory-only, validate the signature and 5 MB limit, and preserve paste fallback for unreadable files.

## T02 · Compare live SQL-ranked career paths

**Owns:** Screens 3, 4 and 6, official Hirist MCP adapter, domain/skill resolution, switch-path SQL, trends and `POST /api/transitions`. **Depends on:** T01’s profile contract. **Target:** Tool discovery by minute 8, one live displayed row by minute 25, at least three supported paths and a verified lead-path trend on the rehearsal profile by minute 40.

- Verify bearer-authenticated MCP transport with the official SDK and discover actual schemas for `describe_schema`, `list_reference_data`, `run_sql`, `hiring_trends`, `skill_market_insights` and `search_jobs`. Verify the necessary tables, tool arguments and conditional SQL support. Share discovery, the adapter and the validated mapping/reference values with the other tickets. Show an edit prompt if the source domain or all skills are unrecognized.
- Use vetted read-only SQL to filter eligible active jobs by known experience and optional verified city. Exclude the current domain and deduplicate job, mandatory-skill and location rows. Per job, compute `matched distinct mandatory skills / distinct mandatory skills`. Rank by the unrounded domain mean over scored jobs, then distinct openings, then stable domain ID. Include up to five supported paths with overlap. Count openings over eligible jobs, including jobs without scored requirements. Aggregate salary only across valid disclosed ranges in LPA. Rank missing mandatory skills by distinct eligible jobs that require them, and retain transferable skills for detail. Follow [DB-00 through DB-03](specs/database.md#db-00-canonical-roleskill-model-and-job-cohort).
- Render the same ranked paths in both cards and table. Show salary range with sample on the cards and the arithmetic midpoint of that range in the table, labelled as such. Show the exact distinct gap count only if computed, and show overlap-based difficulty with its rule ([D14](specs/decisions.md)). For a gap share in the deep dive, divide distinct eligible jobs that require the skill by the valid same-cohort eligible opening count. If the query only yields a sample, label it and never treat it as complete.
- Fetch `hiring_trends` for verified areas and reuse each result across views. Plot or list the latest six available complete months where supported. Show direction and change over a labelled comparable three-to-six-month window with a positive baseline. Label broader tool filters when the series is area-level. Render unavailable for missing evidence and keep valid cards on provider errors.
- **Acceptance:** Three to five supported paths render in the same order in cards and comparison. Selecting a card opens the matching deep dive with verified gap frequencies and trends where supported. Verify duplicate skill/job handling, current-domain exclusion and undisclosed salary. A history or trend error leaves valid SQL metrics visible.

## T03 · Show observed career switches

**Owns:** Screen 5, history SQL and parser, and aggregate history status for comparison. **Depends on:** T02’s Hirist adapter and shared taxonomy. Implement the panel and chronology checks against the wire contract while discovery runs. **Target:** One verified aggregate by minute 30 and integrated screen by minute 40.

- Export `getHistory` for the confirmed source domain and `HistoryPanel` for the aggregate response. Map historical designations using T02’s taxonomy. Sequence the full relevant histories before filtering consecutive pairs, so an unclassified intermediate role never turns into an inferred direct move. Require clear year ordering and exclude ambiguous ties/overlaps, unresolved designations and same-domain moves from destinations. A clearly ordered current role can be a destination even when its end year is null.
- Aggregate distinct people inside SQL by source and destination, plus a distinct comparable source cohort when supported. Suppress destinations and cohorts under five. Label the source-role and chronology scope and whether there was a historical experience filter. Use current profile experience only if there is an explicitly supported comparable historical basis. Return aggregate rows only. Keep history’s failure independent of ranking. See [DB-04](specs/database.md#db-04-observed-domain-transitions).
- Render **People like you who switched** with a verified headline route, distinct people and cohort context. Share the permitted aggregates with screen 4. Show the unique most common experience band when history supports it, suppress small cells and label the historical experience proxy. On a tie or inadequate evidence, leave the most common band unavailable. Use a band table or bars driven by the verified counts. Handle empty, suppressed and unavailable states.
- **Acceptance:** The demo source domain produces a live, unsuppressed source-to-target count. Check that duplicate moves for one candidate count once, an ambiguous sequence contributes no move, and a cell of four is hidden. No individual candidate record or identifier reaches the browser. `talent_flow` does not satisfy this ticket.

## T04 · Open a learning roadmap and live jobs for a selected path

**Owns:** Screens 7–8, `POST /api/roadmap`, `POST /api/jobs`, prompt and validation. **Depends on:** T01’s Divyam adapter and T02’s Hirist adapter and selected-path contract. Build with a test-only `DomainAnalysis` input until integration. **Target:** Local screens by minute 25, live from the selected path by minute 40.

- Call `POST /api/roadmap` on user action from the deep dive or roadmap screen. Validate the selected domain and bounded gap labels. Pass Divyam only the domain, relevant skills and gaps. Request three to five ordered milestones with an objective and practical task, and validate the response. Unknown gaps show unavailable without a provider call. A supported empty gap list can lead to practice using demonstrated skills.
- Attach evidence from the selected path separately when rendering a skill milestone. Use wording such as “Required by 62% of eligible openings” only when the SQL-backed numerator and denominator support it. This percentage describes prevalence in the scoped job cohort. Multiple skills can appear in the same jobs, so do not add these percentages. Keep numeric claims out of generated milestone text.
- On the jobs screen, call `search_jobs` via `POST /api/jobs` using the validated domain and supported filters. Display up to five distinct active postings, using verified listing links if returned. Show fewer when the source returns fewer, and keep the jobs page usable when roadmap generation fails. Ignore responses for stale selections or profiles.
- **Acceptance:** Select a live ranked path, open validated Divyam milestones with applicable scoped skill evidence, and retrieve up to five live jobs for the same domain. Change the selected path during either request and verify the results stay associated with the correct path.

## Live release check

Use the [spec verification cases](specs/testing.md) and complete this gate on the merged checkout. Each owner reports their build/check result, one observed browser result, and any remaining blocker. The coordinator owns the final smoke and marks each item passed or unmet.

- [ ] Local start, production build and TypeScript check pass with documented commands. Secrets remain server-side and ignored. Resume and individual history data are absent from logs and storage.
- [ ] Official Hirist MCP and Divyam each return a verified live response. MCP uses bounded calls (max three concurrent, 15-second call timeout), read-only vetted queries within provider limits, and validated lookup inputs. Divyam requests time out within 30 seconds, and comparison has a 90-second overall deadline. Never execute user- or model-supplied SQL.
- [ ] Verify a matched-skill count and a live market-health row, a live hiring trend for the lead path, an unsuppressed historical route, a Divyam roadmap and live selected-domain job results. Every displayed metric has an appropriate scope label. If an evidence tool fails, its gate remains unmet and successful sections stay usable.
- [ ] Rehearse the eight-screen journey in under three minutes, starting with consented paste and ending with live jobs for the path opened in the deep dive.
- [ ] An invalid input and at least one forced provider failure produce actionable recovery. Preserve valid partial data and distinguish zero, unavailable and suppressed. Basic keyboard and narrow-screen navigation remain usable.

If a provider gate is red, continue testing the other slices. A labelled development fixture may exercise wiring but cannot pass a live gate. For a slow or unsupported query, narrow the verified cohort and label scope, otherwise show unavailable and record the gap. Freeze with an honest list of unmet criteria if a blocker remains.
