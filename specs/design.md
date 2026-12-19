# UI and UX specification

**Confirmed direction:** desktop-first, clean analytics dashboard, readable comparisons, minimal decoration, working beats pretty. No supplied design reference/brand assets; the following is a **proposed** visual direction for review. Do not reproduce another proprietary UI or spend time on a custom design system.

## Visual foundation

| Token | Proposed value |
|---|---|
| Background / surfaces | #F6F8FA / #FFFFFF |
| Text / secondary | #172033 / #475569 |
| Primary action | #1D4ED8, white text |
| Positive / critical / warning | #166534 / #B91C1C / #92400E; use labels and icons, not colour alone |
| Border | #D9E1EA |
| Typography | System sans (Inter only if already available), 14–16px body, 24–32px headings, tabular numerals if supported |
| Layout | Max width about 1200px, 24px desktop padding, 16px mobile; consistent 8px spacing scale, modest radius (8–12px). |

Use high-contrast text, white cards, simple tables, no gradients or decorative badges. No fabricated charts, unnecessary stock photos or filler copy. Numbers only where sourced; label “Observed” and “Estimated difficulty” to differentiate evidence from interpretation.

## S1 Resume and profile (F1–F2)

- Header: product working title and brief explanation: discover realistic career domains using Hirist market data.
- Upload/paste controls; file size/type guidance; privacy notice and consent control; primary Analyse resume button. Show file name, replace/remove action and inline validation.
- After extraction, editable fields for current role/domain, skills chips/edit area, years of experience and optional preferred city. Show warnings for unknown or unmatched values; confirm the profile with “Explore career paths”. No unnecessary account setup.
- Empty/reading/unsupported/error/confirmed states. Keep input on recoverable errors.

## S2 Career comparison (F3–F5, F7)

```text
Current profile                                  Edit profile
Career paths to explore         Scope / data source
-----------------------------------------------------------------
Domain | Skill match | Top missing skills | Open jobs | Salary | Trend
-----------------------------------------------------------------
Each row: concise rationale, estimated difficulty, select action

People like you who switched
Source domain → Destination          Distinct people | Band | Scope
Separate company mobility note only where relevant
```

- Make both the comparison and historical evidence visible without hunting for tabs. Score bar with printed percentage; distinct openings and LPA ranges prominent. Provide sample/filters/period in small adjacent labels or accessible details. “No gaps identified” is different from “Unavailable”. No empty salary printed as ₹0.
- Historical panel: count and cohort definition, source role and target role; experience label only if supported. If unavailable or suppressed, use neutral explanatory message rather than blank or invented counts. Do not show named people/company trajectories. Company mobility context, if present, separately labelled.
- Clear distinction between data-backed match and heuristic difficulty. Domain row/card opens detail; avoid large modal if it harms readability.

## S3 Domain detail / roadmap (F6)

Inline panel or same-page section. Display selected domain, rationale, transferable skills, full/bounded missing skill list with job frequencies, available market-demand/supply evidence for the highest-priority skills (label its scope), aggregate historical evidence and example role titles. Provide explicit “View learning roadmap” action. Show 3–5 numbered milestones with skill, objective and practice task. No estimated hiring chance, fixed promised time or marketing badges.

## Reusable components and responsive behaviour

Use basic button/input/file drop area, skill tag/edit control, summary row/card, comparison table, evidence label, score bar, alert, empty state, skeleton/loading message, details panel. A component should have a clear user purpose. Wide table can become cards (preferred) or scroll with clear focus/headers on narrow screens; stack history below paths. Form fields have labels, keyboard focus, accessible errors and meaningful button text. Loading controls prevent duplicate calls; use `aria-live` for status where practical. No auto-playing voice or animations. At 360px width no clipped text or inaccessible primary button.

## Interaction states

| State | UI treatment |
|---|---|
| Loading | Specific operation text, disabled repeated action, no false percentage. |
| Partial | Preserve successful fields, show unobtrusive issue and retry control. |
| Empty (valid result) | Describe active filters and what can be changed; don't imply provider failure. |
| Unavailable / suppressed | Explain missing evidence or insufficient cohort; not zero. |
| Fatal failure | Clear next step (paste, edit, retry, check service), retain editable input. |
| Selected | Visible row focus/selection and accessible detail. |

Design review: compare against [requirements](requirements.md), ensure demo-critical information fits the viewport and evidence stays attached to claims. No exact logo, name, colour palette or reference is confirmed yet; confirm after review only if time permits.
