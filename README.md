# Career GPS

Career GPS turns an anonymized résumé into an editable profile and uses Hirist evidence to explore the market for your skills and potential career moves.

## Run locally

Use Node.js 22.12+ and npm. From the repository root:

```sh
npm ci
```

Copy `server/.env.example` to `server/.env` if it does not already exist. Set `HIRIST_MCP_KEY` and keep the official `HIRIST_MCP_URL` from the example. Use the event kit for `DIVYAM_BASE_URL`, `DIVYAM_MODEL` and `DIVYAM_API_KEY`. The Divyam URL can be the OpenAI-compatible API base or the full chat-completions URL. Express reads the ignored server environment file first and the ignored repository-root file as fallback. Environment variables already set in the process take precedence. Restart Express after configuration changes.

```sh
npm run dev
npm run check
npm run build
npm start
```

`npm run dev` serves Vite at http://127.0.0.1:5173 and proxies `/api` to Express at http://127.0.0.1:3001. After a build, `npm start` serves the production bundle and API on port 3001. Stop the development server first to free the port. `npm run check` typechecks both projects.

## Deploy the demo on Render

Use the repository's `render.yaml` to create one Node Web Service. For manual setup, use `npm ci --include=dev && npm run build` as the build command, `npm start` as the start command, and `/api/health` as the health check. Configure the environment variables from `server/.env.example` in the Render dashboard. The same service handles the frontend and API.

## Try the flow

Paste anonymized text and consent to extraction. Review the role, domain, experience, city and skills, then confirm. The market screen fetches up to three skills per batch. Hirist's active jobs and candidate counts are snapshots. The latest reported month is shown separately where present. Median disclosed salary is unavailable when the tool does not report it.

The profile stays in memory for the session. Express strips identifiable contact fields before sending the resume for extraction. The application does not persist raw resumes or provider credentials. Share only an anonymized demo résumé.

The shared API types live in `shared/api.ts`. Express routers use `server/src/http.ts` for response envelopes. Ticket screens share props in `client/src/feature-contract.ts`. Server modules can use `generateStructured` from `server/src/divyam.ts` with a throwing output validator.

demo link: https://youtu.be/KnQ48kCxEF0?si=kUXFnbd3YRST1JqA
