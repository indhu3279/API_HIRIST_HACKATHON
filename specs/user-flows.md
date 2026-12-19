# User flows

These flows specify behaviour, not implementation. See [requirements](requirements.md) F1–F7.

```mermaid
flowchart TD
  A[Resume upload or paste] --> B[Extraction via Divyam AI]
  B --> C[Review and confirm profile]
  C --> D[Analyze career transitions]
  D --> E[SQL switch paths and market context]
  D --> F[Observed career transitions]
  E --> G[Career comparison dashboard]
  F --> G
  G --> H[Select domain]
  H --> I[Skill gaps and learning roadmap]
  G --> J[Edit profile]
  J --> C
```

## UF-01 Resume and review (F1, F2)

1. User selects a PDF or switches to paste mode. UI explains external processing and accepts consent; no sign-in.
2. Client validates source type/size; server validates and extracts text, strips unnecessary contact details, sends bounded text to Divyam.AI for structured parsing.
3. During work, show “Reading your resume…” and disable repeated submissions. If it succeeds, present role, domain, skills, experience and history in editable fields. Optional preferred city; not auto-inferred from device location.
4. User corrects fields and confirms. Analysis button requires nonempty role/domain and at least one skill. Unknown experience is allowed and explicitly noted.
5. User triggers analysis. No raw resume sent to Hirist.

Alternatives: scanned/encrypted PDF, parser failure, empty text → paste fallback with short error; LLM timeout/invalid response → retry without losing local input; unknown domain/skill → permit correction, resolve taxonomy before calculations. No fictitious profile.

## UF-02 Career comparison (F3, F4, F5, F7)

1. Confirmed profile initiates `POST /api/transitions`. Show “Comparing skills and market demand…”; show results when response arrives, not fake progress percentages.
2. Backend resolves role and skill reference values, queries SQL-ranked switch paths and observed historical transitions; enriches with trends, skill-market insights, example openings and supplementary mobility when useful; Divyam.AI explains results and missing gaps without creating metrics.
3. Display current profile summary and 3–5 ranked alternative domains if supported. Each row shows score, top 1–2 gaps, distinct openings, disclosed salary range/sample, trend and difficulty. Default sort by score; tie-break by opening count then stable domain ID.
4. Display “People like you who switched” clearly, using aggregate destination counts, cohort context and experience bands only if available. If a company movement insight exists, label it separately. The history panel may be independent of switch-path ranking; do not reorder paths using unverified history.
5. User selects one domain; selected row clearly active. User may return/edit profile or retry the entire analysis; edits invalidate prior output.

Alternative cases: no valid alternatives → “No matching paths in this dataset with these filters”, prompt edit skills or clear location; <3 valid paths → show actual count; missing salary/trend → show unavailable per field; history suppressed/failed → distinct unavailable/insufficient-cohort message, rest of dashboard remains usable. MCP authentication failure → integration unavailable; no mock success. Never conflate zero with an unknown result.

## UF-03 Selected domain and roadmap (F6)

1. User selects a path. The panel immediately displays already-loaded metrics, evidence scope, transferable and missing mandatory skills, observed cohort context when present.
2. User selects “View learning roadmap” (or automatic on first selection, proposed default: explicit action to save calls). Backend uses selected path and gaps with Divyam.AI, validates 3–5 ordered milestones.
3. Show actionable learning outcomes and an optional practice task per milestone. No guaranteed job, fixed learning duration or salary promise. If already compatible, suggest strengthening evidence through practice rather than inventing missing skills.
4. User can switch domain or retry a failed roadmap without re-uploading resume. Ignore stale responses from earlier selections. No learning-plan persistence.

Failure: if gaps unavailable, show market evidence and say a tailored roadmap cannot be grounded; offer retry. If Divyam fails, preserve existing dashboard and offer retry. Never display LLM-generated evidence counts.

## Demo route

Use a consented, anonymised sample resume with a supported source domain, confirm profile, compare three paths and focus on a real aggregate observed historical transition, then open one roadmap. Backup screenshots/fixtures may be clearly labelled if live services fail, but do not meet the live integration acceptance gate. See [testing](testing.md).
