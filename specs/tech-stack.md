# Technology stack

Status: core stack confirmed by PRD v1.1; library selections below are proposed and must be checked against the existing repository before implementation. Do not install anything yet.

| Layer | Selection | Rationale and trade-off |
|---|---|---|
| UI | React, Vite, TypeScript | Team familiarity, quick build, type safety; SPA suffices, no SSR. |
| Styling | Tailwind CSS | Fast layout and responsive states; use the repository's existing version/preset if present. |
| Backend | Node.js + Express + TypeScript | Small HTTP surface, familiar ecosystem; single process for this MVP. |
| PDF | Proposed `pdf-parse` or established text-extraction library already installed | Text-based PDFs only; no OCR, fast and low complexity. |
| Upload | Proposed `multer` memory storage or equivalent existing middleware | Bound file size, no disk writes. |
| Validation | Proposed Zod or existing runtime schema validation | Validate model output and route input; avoid redundant schema libraries. |
| MCP | Official TypeScript MCP SDK (`@modelcontextprotocol/sdk`) with compatible HTTP transport | Official server integration; discover actual schemas and verify SDK release/transport at build time. |
| Reasoning | Divyam.AI via OpenAI-compatible API/SDK | Structured profile extraction, grounded explanations and roadmap; event credits; endpoint/model setting must be confirmed. |
| Data | Official Hirist MCP, MySQL 8 via `run_sql` | Real hiring evidence; no direct DB connection or write permission. |
| Graphics | Native CSS/simple tables; optional existing chart library only if time allows | Clear comparisons first, no new dependency purely for decoration. |
| Storage | React in-memory state and request-local server values | No local database, Redux, Redis or persistence. Refresh loses current session by design. |
| Tests | Proposed existing test runner; otherwise Vitest + Supertest or minimal equivalent; manual browser E2E | Deterministic fixtures for logic and service adapters; separate real-provider smoke tests. |
| Voice | ElevenLabs (P1 only) | Optional conversational experience; not necessary for P0 or evidence accuracy. |

## Configuration and dependencies

### Hirist tool scope

The brief advertises 15 tools. P0 uses `describe_schema`, `list_reference_data`, `run_sql`, `hiring_trends`, `skill_market_insights`, and `search_jobs`; `get_job` is conditional if search details are insufficient; `talent_flow` is supporting and conditional on relevant dataset company context. `search_candidates` and `get_candidate` are P1 supporting only, never a bulk profile feed. `match_jobs_to_candidate`, `match_candidates_to_job`, `search_companies`, `get_company`, `list_applications` are not required for the domain-switch MVP. Confirm schemas before implementation. Use `run_sql` to derive paths for an external uploaded resume, not a fabricated Hirist candidate ID.

Use existing lockfile/package manager if repository exists; otherwise proposed npm with a compatible Node.js LTS. Do not assume installed versions; verify after approval. Keep dependencies minimal and use existing libraries instead of inventing parsing, schema, transport or rendering systems. Maintain `.env.example` placeholders only after approval.

| Variable | Scope | Purpose |
|---|---|---|
| `HIRIST_MCP_URL` | Server | `https://www.hirist.com/hiristTechground/mcp` |
| `HIRIST_MCP_KEY` | Server secret | Personal hackathon bearer key, never sent to browser or stored in specs. |
| `DIVYAM_API_KEY` | Server secret | Divyam.AI API credentials. |
| `DIVYAM_BASE_URL` | Server | Confirm endpoint from event developer kit. |
| `DIVYAM_MODEL` | Server | Confirm tool-capable/routed model identifier from developer kit; JSON validation mandatory. |

Optionally set development port via existing repository conventions. Use a Vite dev proxy or same-origin hosting rather than public broad CORS. External requests go from the backend, not the browser. See [API](api.md) and [constraints](constraints.md). No cloud infrastructure, queue, vector store, agent framework or local database required.
