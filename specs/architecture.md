# System architecture

Status: proposed boundaries and folder structure derived from confirmed MVP. Small, deep modules; keep integration and analytics complexity internal. No scaffolding is authorised.

```mermaid
flowchart LR
  U[User] --> UI[React experience]
  UI --> API[Express routes and validation]
  API --> P[Profile module]
  API --> T[Transition intelligence module]
  API --> R[Roadmap module]
  P --> D[Divyam adapter]
  T --> H[Hirist adapter]
  T --> D
  R --> D
  H --> MCP[Official Hirist MCP]
  D --> LLM[Divyam AI]
  MCP --> DB[(Hirist MySQL read only)]
```

## Module boundaries

| Module | Public interface (conceptual) | Responsibility hidden internally |
|---|---|---|
| Browser experience | `analyzeResume`, `analyzeTransitions`, `getRoadmap` HTTP calls | Upload/review, navigation, comparison, selection, loading/error/partial states, request freshness. No provider credentials. |
| HTTP boundary | Three routes defined in [API](api.md) | Validate input, request IDs, bounded request body, timeout/error mapping; delegate business logic; no analytics in controllers. |
| Profile | `extract(source) -> CandidateProfile` | PDF/text extraction, sanitisation, Divyam structured output and normalization; no Hirist access. |
| Transition intelligence | `analyze(profile, preferences) -> TransitionAnalysis` | Domain classification, skill normalization, vetted SQL switch-path aggregates, observed career analysis, market enrichment and evidence validation. Expose one response, not raw tool/schema details. |
| Roadmap | `generate(profile, selectedPath) -> Roadmap` | Grounded milestone generation with Divyam and validated outputs. No market recalculation. |
| Hirist adapter | `discover()`, `call(name, args)`, `select(queryDefinition, safeInputs)` | MCP session/HTTP transport, tool discovery, auth, timeouts, error mapping, SQL read-only query guard, reference-data cache if needed. Concrete tool response parsing lives here or in the relevant internal analysis module. No externally supplied arbitrary SQL. |
| Divyam adapter | `generateStructured(task, input, schema) -> validated result` | Provider configuration, prompt boundaries, token/context limits, timeout, schema validation and at most one bounded retry if warranted. Profile/roadmap prompts belong to their domain modules. |

## Independent vertical slices

- Profile slice: browser → HTTP → profile → Divyam → editable profile.
- Switch-path slice: profile → transition intelligence → Hirist SQL + market tools → comparison; query semantics in [database](database.md).
- Historical slice: profile/source domain → transition intelligence → separate aggregate SQL → observed transitions; does not depend on successful trend/salary enrichment. Runs alongside switch analysis after taxonomy resolution; the dashboard can show partial results.
- Roadmap slice: selected path/gaps → roadmap → Divyam → structured milestones. It must not block comparison.

## Project structure (proposed; adapt to existing repo)

```text
project/
  specs/                     # This approved specification package
  client/
    src/
      features/profile/
      features/transitions/
      features/roadmap/
      api/                   # Small HTTP client and types
      components/            # Reusable UI primitives only
  server/
    src/
      routes/                # HTTP validation and delegation
      modules/profile/
      modules/transitions/   # Internal queries, taxonomy, aggregation
      modules/roadmap/
      integrations/hirist/
      integrations/divyam/
      config/                # Server-only environment validation
  shared/                    # Optional minimal shared wire schemas/types
  tests/                     # Or colocated, per repo conventions
  .env.example               # Placeholders only, future implementation
  README.md                  # Run instructions after approval
```

No separate services, API gateway, event bus, ORM, migration files or authentication system. Build only three API operations. Prefer existing repository layout over creating parallel trees.

## Communication and lifecycle

- Synchronous browser → HTTP JSON, except PDF multipart. No streaming/progress protocol needed. Frontend shows request states and ignores stale responses via a local request token or abort signal.
- Backend makes independent bounded external calls concurrently (max three MCP in flight, proposed). SQL aggregates and historical evidence are separate logical calls; a failure in enrichment does not erase valid core evidence.
- SQL results are request-local, not persisted. Static nonpersonal reference/schema values may be cached for the process if needed; no resume/candidate cache. All frontend profile/analysis/roadmap state is temporary.
- Roadmap route takes a validated copy of selected path/gaps from UI, no persistent analysis ID or server store. Never accept client-supplied numeric evidence as authoritative or repeat it as new market findings.
- External API/LLM results are untrusted. Strip identifiers before exposing them, use vetted query definitions, validate JSON and evidence values. See [constraints](constraints.md).
