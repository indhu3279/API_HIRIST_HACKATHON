# API contracts

Proposed MVP HTTP interface. Adapt naming to existing repo only with approval; keep the three operations and shared semantics. JSON except PDF multipart. No browser-facing MCP proxy or arbitrary SQL endpoint. All provider keys stay server-side. Request and response examples below are shapes, not data claims.

## Shared contract

- Success: `{ data: <typed payload>, requestId: string }`.
- Partial success: HTTP 200, `data.status: "partial"` where supported, `issues` list with `section`, `code`, `message`, `retryable`; retain real successful evidence. Empty supported queries return success with zero/empty items and scope. Hard errors use `{ error: { code, message, retryable, field? }, requestId }`.
- Types below use `?` for optional and `| null` for unknown. Required structured fields cannot be omitted to hide lack of data. Numbers finite; counts nonnegative integers; percentages 0–100 except signed growth change. Null = unknown, no string sentinel in numeric fields. Do not send provider raw errors, credentials, SQL, or prompt internals to clients.

## Data shapes (conceptual, not implementation code)

| Type | Fields |
|---|---|
| CandidateProfile | `currentRole:string`, `currentDomain:string`, `experienceYears:number|null`, `skills:string[]`, `workHistory:WorkHistory[]`, `warnings:string[]` |
| WorkHistory | `role:string`, `startYear:number|null`, `endYear:number|null`, optional `industry:string` (no contact identifiers or employer needed) |
| Preferences | `city:string|null` (optional selection, canonical reference value); `experienceYears` lives on profile, not duplicated. |
| EvidenceScope | `source:string` (tool name or deterministic SQL aggregate), `filters` (role/domain, city, experience, status as applicable), `period:{from:string|null,to:string|null}|null`, `retrievedAt:string` (ISO timestamp), `sampleSize:number|null`, `coverage:complete|sample|unknown` |
| Metric | `{value:number|null, evidence:EvidenceScope|null}` used for overlap, count or growth; missing evidence reason captured in `issues`. Salary metric uses min/max/sample count shape instead of `value`. |
| SkillGap | `skill:string`, `requiredByJobs:number|null`, `evidence:EvidenceScope|null` |
| DomainAnalysis | `domainId:string`, `label:string`, `skillCompatibility:Metric`, `activeOpenings:Metric` (only complete count, else null), `sampledOpenings:Metric|null`, `salary:{minLpa:number|null,maxLpa:number|null,evidence:EvidenceScope|null}`, `trend:{direction:growing|stable|declining|unavailable,changePercent:number|null,evidence:EvidenceScope|null}`, `transferableSkills:string[]`, `skillGaps:SkillGap[]`, `gapsAvailable:boolean`, `skillInsights:SkillInsight[]`, `rationale:string|null`, `difficulty:low|medium|high|null`, `difficultyReason:string|null`, `exampleRoles:string[]` |
| SkillInsight | `skill:string`, `jobs:Metric`, `candidates:Metric` (only where supported by skill_market_insights; tool scope may be broader than the ranked path) |
| ObservedTransition | `sourceDomainId:string`, `sourceLabel:string`, `targetDomainId:string`, `targetLabel:string`, `distinctCandidates:number` (suppressed rows omitted), `cohortSize:number|null`, `experienceBands:{label:string,count:number}[]` (suppress small bands), `evidence:EvidenceScope` |
| HistoryAnalysis | `status:available\|empty\|suppressed\|unavailable` for route availability, `sourceDomain:{id:string,label:string}\|null`, `cohortSize:number\|null`, `switchBreakdown:{switched:number,sameDomainOnly:number,sharePercent:number}\|null`, `transitions:ObservedTransition[]`, `explanation:string\|null`. The split is present only if both groups have at least five people. |
| TransitionAnalysis | `status:complete\|partial`, `paths:DomainAnalysis[]`, `resolvedSkills:string[]`, `unmatchedSkills:string[]`, `history:HistoryAnalysis`, `companyMobilityContext:{summary:string,evidence:EvidenceScope}\|null` (optional separate context), `issues:Issue[]` |
| Roadmap | `domainId:string`, `status:available|unavailable`, `milestones:{order:number,skill:string,objective:string,practice:string}[]`, `note:string|null` |
| Issue | `section:profile|switchPaths|history|market|roadmap`, `code:string`, `message:string`, `retryable:boolean` |

Evidence scope filters are structured metadata, not executable SQL. Display units and sample sizes. See [database](database.md) for score/count/period semantics. Fetch `skill_market_insights` for a small bounded subset of high-priority gaps (e.g. one or two per path as time permits); returned demand/supply evidence informs rationale and selected-domain detail with labelled scope. Empty insights and corresponding issue denote unavailable/not retrieved. No mandatory separate supply card or extra endpoint.

## POST /api/profile — F1, F2

**Request:** `multipart/form-data` with single `resume` PDF and `consent=true`; or `application/json` with `resumeText:string`, `consent:true`. Exactly one source. Validate V1, consent, text/size/type. Proposed 5 MB PDF/20,000 characters; show truncation warning when applicable. Output `CandidateProfile`. `currentRole/currentDomain` may be empty at extraction if unknown; confirmation requires values. Never return raw resume or contact details.

**Errors:** `400 INVALID_INPUT/CONSENT_REQUIRED`, `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_FILE`, `422 RESUME_UNREADABLE`, `502 PROVIDER_RESPONSE_INVALID`, `503 DIVYAM_UNAVAILABLE`, `504 UPSTREAM_TIMEOUT`. User may switch to paste or retry.

## POST /api/transitions — F3, F4, F5, F7

**Request:** JSON `{profile:CandidateProfile, preferences?:Preferences}`. Validate confirmed role/domain, nonempty skills, experience and optional city. Domain aliases must map to the same vetted taxonomy. Unknown role/domain that cannot be classified → `422 DOMAIN_UNRECOGNISED` with suggestion to edit (no plausible domain invented). A profile need not be registered on Hirist and requires no Hirist candidate ID.

**Response:** `TransitionAnalysis`. Sorted top 3–5 SQL paths where supported; no minimum invented. `history` may be independent and partial. `activeOpenings` only complete counts, sample count separately. Salary and trend null if unavailable; no hidden-salary zero. `skillGaps` may be empty with `gapsAvailable=false` for unknowns. History source cohorts and bands have suppression rules. Examples of missing-data issue codes: `SALARY_UNAVAILABLE`, `TREND_UNAVAILABLE`, `COHORT_INSUFFICIENT`, `QUERY_TIMEOUT`, `ENRICHMENT_UNAVAILABLE`, `EXPLANATION_UNAVAILABLE`.

Hard errors include `400 INVALID_INPUT`, `422 DOMAIN_UNRECOGNISED`, `422 SKILLS_UNRECOGNISED` if no canonical skills, `503 HIRIST_UNAVAILABLE` if connection/auth prevents data retrieval, `504 UPSTREAM_TIMEOUT` if no useful analysis completed. Partial data must not be claimed complete, and fixtures cannot satisfy live integration.

## POST /api/roadmap — F6

**Request:** JSON `{profile:CandidateProfile, selectedPath:DomainAnalysis}`. Validate canonical role ID/label and gap labels, cap list size; strip unnecessary fields before sending to Divyam. No persistence/analysis ID needed. The selected path comes from browser state and is untrusted; use only domain, relevant skills/gaps and qualitative context. Do not repeat client-supplied metrics as trusted new data. If `gapsAvailable=false`, return `Roadmap.status=unavailable` with explanation, not invented milestones. If gaps genuinely empty, propose practice to strengthen demonstrated skills.

**Response:** `Roadmap` with 3–5 ordered actionable milestones if available. No time/salary/job-offer guarantees. Errors `400 INVALID_INPUT`, `502 PROVIDER_RESPONSE_INVALID`, `503 DIVYAM_UNAVAILABLE`, `504 UPSTREAM_TIMEOUT`.

## Authentication and errors

No end-user login for hackathon. Limit deployment to demo/local trusted environment (see [constraints](constraints.md)); optional same-origin proxy. Hirist HTTP bearer auth and Divyam API auth stay on backend. Missing configuration is typed integration-unavailable, not exposed as server stack trace. 429 may indicate provider quota; use `503 UPSTREAM_RATE_LIMITED` retryable, preserve partial results if possible. 500 `INTERNAL_ERROR` only generic public message. Avoid automatic retry on validation/auth failure. No browser access to secrets or raw SQL.
