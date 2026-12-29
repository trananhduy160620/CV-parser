# CV parser and editor

[![CI](https://github.com/trananhduy160620/CV-parser/actions/workflows/ci.yml/badge.svg)](https://github.com/trananhduy160620/CV-parser/actions/workflows/ci.yml)

Upload a PDF CV, review it as structured sections, edit it and export a clean new PDF.

- **Live app:** [cv-parser-frontend-iota.vercel.app](https://cv-parser-frontend-iota.vercel.app). The first visit can take about a minute, because the free plan stops the API when it is idle.
- **API:** [cv-parser-api-pbwc.onrender.com](https://cv-parser-api-pbwc.onrender.com/api/health)

## Setup

You need Node 24.15 or later and Docker.

```bash
cd backend
npm install
cp .env.example .env        # then set BETTER_AUTH_SECRET: openssl rand -base64 32
docker compose up -d        # local Postgres on port 5434
npm run db:migrate
npm run dev                 # http://localhost:4000/api/health
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

The web app sends `/api` requests to `http://localhost:4000`. Set `API_URL` to use another address.

An LLM key is optional. Without one, the rule-based parser does all the work.

These commands run in `backend/`. In `frontend/`, use `npm run lint`, `npm run typecheck` and `npm test`.

| Command                                         | What it does                                             |
| ----------------------------------------------- | -------------------------------------------------------- |
| `npm run lint`, `npm run typecheck`             | ESLint and Prettier, TypeScript                          |
| `npm run test:unit`, `npm run test:integration` | Tests. They need no database, key or network             |
| `npm run test:api`                              | Runs the Postman collection against a running server     |
| `npm run db:generate`                           | Creates a migration after a change in `src/db/schema.ts` |
| `npm run fixtures`                              | Prints the sample CVs in `tests/fixtures` to PDF again   |

## Architecture

```mermaid
flowchart LR
    browser["Browser<br/>React web app"]
    vercel["Vercel<br/>serves the web app,<br/>forwards /api"]
    api["Render<br/>Express API"]
    gemini["Gemini<br/>optional"]
    db[("Neon<br/>Postgres")]

    browser <--> vercel
    vercel <-->|"/api"| api
    api <-->|"CV text"| gemini
    api <-->|"sessions and CVs"| db
```

What happens to an uploaded PDF:

```mermaid
flowchart LR
    pdf["PDF"] --> lines["Rebuild the lines<br/>extract-pdf.ts<br/>layout.ts, wrap.ts"]
    lines --> llm["Sort with Gemini<br/>llm.ts"]
    llm --> check{"Good<br/>answer?"}
    check -->|"yes"| contact["Check contact,<br/>add missing lines<br/>parse-cv.ts"]
    check -->|"no"| rules["Sort with rules<br/>parse-with-rules.ts"]
    lines -.->|"no LLM key"| rules
    contact --> save[("Save in<br/>Postgres")]
    rules --> save
```

A good answer has the right shape and contains at least 70% of the words in the CV.

| Folder in `backend/src` | Responsibility                                                     |
| ----------------------- | ------------------------------------------------------------------ |
| `parser/`               | PDF to structured CV                                               |
| `cv/`                   | CV schema, validation, database access and routes                  |
| `export/`               | CV to PDF, using an embedded font with Vietnamese letters          |
| `http/`                 | Errors, uploads, sessions and rate limits                          |
| `db/`, `config/`        | Tables and connection, checked environment variables               |
| `app.ts`, `server.ts`   | Builds the app from its dependencies, and starts it with real ones |

| Folder in `frontend/src` | Responsibility                                                  |
| ------------------------ | --------------------------------------------------------------- |
| `api/`                   | Requests to the API, its errors and the anonymous sign-in       |
| `session/`               | State of the connection: connecting, waking up, ready or failed |
| `upload/`                | File checks, upload progress, drop area and saved CVs           |
| `editor/`                | Autosave, section list and one form per section                 |
| `export/`                | The finished PDF, its language and the problems that are left   |
| `preview/`               | The CV drawn like the PDF, updated on every key                 |
| `ui/`                    | Form fields and buttons that the forms share                    |
| `layout/`                | Header, step indicator and connection messages                  |
| `pages/`                 | One file per page: upload, edit and export                      |

### How the rules parser works

1. **Layout.** A PDF stores text by position, not in reading order. `layout.ts` groups text into lines and looks for a second column. A column needs a section heading and a shared left edge, so right-aligned dates are not mistaken for one.
2. **Wrapped lines.** `wrap.ts` joins a line to the one above when the next word would not have fitted there. Bullet characters are not enough, because many PDFs draw bullets as shapes.
3. **Sections.** `headings.ts` lists English and Vietnamese titles, compared without accents, spaces or capitals.
4. **Entries.** `entries.ts` finds where each job, degree or project starts, using dates, bold text, size and indentation. `vocabulary.ts` then tells a job title from a company.

### API

Errors always look like `{ "error": { "code", "message", "details" } }`, with a message written for the user.

| Request                                   | Result                                                            |
| ----------------------------------------- | ----------------------------------------------------------------- |
| `POST /api/auth/sign-in/anonymous`        | Starts a session. Send `{}` as JSON                               |
| `POST /api/cvs`                           | Parses the PDF in the form field `file` and saves the result      |
| `GET /api/cvs`                            | Lists the visitor's CVs                                           |
| `GET /api/cvs/:id`                        | Returns the content, issues to fix and confidence of each section |
| `PUT /api/cvs/:id`                        | Replaces the content. Body: `{ "content": … }`                    |
| `DELETE /api/cvs/:id`                     | Deletes the CV                                                    |
| `GET /api/cvs/:id/export?lang=en` or `vi` | Returns the PDF. `lang` sets the language of the section titles   |

## Key decisions and trade-offs

- **LLM first, rules as a fallback.** An LLM handles unusual layouts better, but a free tier has limits and can fail. Every upload therefore works without it.
- **Two LLM models, 30 seconds at most.** In testing, the free Gemini models were often overloaded. The next model is tried when one fails, and each gets up to 20 seconds. After that, the rules take over.
- **LLM output is not trusted.** It must match a Zod schema and contain at least 70% of the words in the CV, or the rules take over. An email or phone number that is not in the PDF is replaced by the one the rules found. Lines the LLM left out are added under "Additional information".
- **Confidence is measured, not asked for.** It combines missing fields, invalid values and the share of text that really appears in the PDF.
- **Shape errors block saving, quality errors do not.** Autosave must not lose work because an email is half typed. Such problems come back as `issues` for inline messages.
- **Anonymous sessions.** There is no sign-up form, but each CV still belongs to one visitor. The cost: clearing cookies loses access to it.
- **One JSON column per CV.** A CV is always read and written as a whole. The cost: the database cannot easily search inside it.
- **The uploaded PDF is not stored.** Only the extracted content is, because a CV is personal data.
- **An export with characters the font cannot print fails with a clear message**, instead of printing empty boxes.
- **React with Vite, not Next.js.** Express already does the server work, and every page belongs to one visitor, so rendering on a server would add little.
- **Express, Drizzle with Postgres, and better-auth.** I chose Express because it is simple, and it is my main stack for backend development. I can also easily follow the order of the middleware. Drizzle gives TypeScript types for every table, and its queries look like SQL. Better-auth has anonymous sessions ready to use, so visitors do not need a sign-up form.
- **Autosave sends the whole CV, one save at a time.** Changes are saved 0.8 seconds after the last key, and a newer change waits for the running save, so an old version never overwrites a new one.
- **The API is the only place that validates.** Every save returns the problems that are left, and the forms show them. The cost: a message appears about a second after typing, not immediately.
- **The preview is drawn in the browser, not by the API.** It changes on every key and needs no requests. The cost: the template exists twice, in `render-pdf.ts` and `cv-preview.tsx`. It also wraps text to fit the screen and does not show page breaks.
- **The export page shows the real PDF on a computer and the preview on a phone.** Phone browsers cannot show a whole PDF inside a page. The download is the same file everywhere.
- **Contact links show a name, not an address.** "GitHub" opens the profile in the form, the preview and the PDF. The name comes from the address, so it is not stored. The cost: a printed CV no longer shows the address, and the name cannot be changed.
- **The browser talks to one address.** The frontend host forwards `/api` to the API, so the session cookie also works in browsers that block third-party cookies.
- **Tests use PGlite**, which is Postgres running inside the test process, with the real migrations. They need no Docker.

### Privacy

With `LLM_API_KEY` set, the text of each CV is sent to the provider. Google states that it may use free-tier Gemini input to improve its products. Leave the key empty to keep all data on the server.

## Deployment

CI runs lint, type check and tests on every push and pull request. Render deploys `main` after those checks pass (`autoDeployTrigger` in `render.yaml`).

1. In GitHub, add a branch rule for `main` that requires a pull request and the `backend` and `frontend` checks.
2. Create a free Postgres database at [Neon](https://neon.com), in a region close to Singapore, where the API runs. Copy the direct connection string, not the pooled one, because the API also applies the migrations and keeps its own small pool.
3. In Render, create a Blueprint from the `main` branch and enter these values:

| Variable          | Value                                                                     |
| ----------------- | ------------------------------------------------------------------------- |
| `DATABASE_URL`    | The Neon connection string                                                |
| `BETTER_AUTH_URL` | The address of the API, such as `https://cv-parser-api-pbwc.onrender.com` |
| `CORS_ORIGINS`    | The same address, until the web app is deployed                           |
| `LLM_API_KEY`     | A Gemini key, or empty to use only the rules                              |

4. Render adds letters to the address when the name is taken. Copy the real address from the top of the service page and correct both address values. Without the letters, the address can belong to someone else's app.
5. Open `/api/health`, then run the API tests against the deployed address:

```bash
cd backend
npm run test:api -- --env-var baseUrl=https://cv-parser-api-pbwc.onrender.com
```

The free plan stops the API after 15 minutes without requests, and the next one then takes about a minute.

### Web app

The web app runs on [Vercel](https://vercel.com). `frontend/vercel.json` forwards `/api` to Render, because browsers block cookies between unrelated sites, and sends every other address to `index.html`, where React Router picks the page.

1. Merge the frontend into `main`, because Vercel builds the live site from that branch.
2. In Vercel, import the repository and set **Root Directory** to `frontend`. It needs no environment variables.
3. In Render, set `BETTER_AUTH_URL` and `CORS_ORIGINS` to the Vercel address, without a slash at the end. Sign-in is refused from any other address, so Vercel's preview deployments cannot sign in.
4. `TRUST_PROXY_HOPS` in `render.yaml` is 4: Vercel and three proxies of Render. To check it, send two sign-in requests from one computer: `pk` in the `ratelimit-policy` header must stay the same. The cost: someone who calls the Render address directly can fake their address and avoid the sign-in limit. Uploads are limited per session.

Vercel builds each push to `main` without waiting for CI. The branch rule keeps untested code out, because it requires the checks before a merge.

## Limits and next steps

- The rules do not handle three columns, and they only know the headings and places listed in `headings.ts` and `vocabulary.ts`.
- The sample CVs are invented. Anonymised real ones from Word, Canva and LinkedIn would be a better test.
- Scanned CVs are rejected. OCR could support them.
- When two tabs edit the same CV, the last save wins. A version number would detect this.
- Old anonymous CVs are never removed. A scheduled job should delete them.
- Next: DOCX upload and a second template.
