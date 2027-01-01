# Developer Prep

Developer Prep is a personal technical interview preparation application. The frontend and backend scaffolds, shared contracts, technology/topic/tag management, Question bank and CRUD/answer UI, practice workflows, and a client-side Markdown/JSON import center are implemented.

## Current functionality

### Frontend

- Responsive dashboard shell, sidebar navigation, and shared UI states.
- Persistent light/dark theme toggle available throughout the app.
- Technology management: list, create, edit, activate/deactivate, and delete technologies.
- Topic management: create, list, filter by technology, edit, activate/deactivate, and safely delete topics.
- Reusable custom tags: create, list, rename, search/autocomplete, select multiple tags, and delete tags not used by questions.
- Routes include `/dashboard`, `/technologies`, `/topics`, `/tags`, `/questions`, `/questions/new`, `/questions/:id`, `/private`, `/practice`, `/practice/:id`, `/practice/:id/summary`, `/flashcards`, and `/import`.
- The Question bank dashboard at `/questions` displays active questions, answer status and library statistics, with debounced, URL-synchronized search, filters, sorting, and pagination.
- `/questions/new` creates questions; `/questions/:id` displays/edits question details and answers and supports confirmed archive/delete actions.
- Answers retain Markdown or plain-text source. Markdown preview/detail rendering supports GitHub-Flavored Markdown without rendering raw HTML.
- `/practice` configures a session by topic, difficulty, and question count; saved sessions can be resumed, and practice progress and answers revealed are persisted.
- Practice setup can start a full-screen flashcard deck using the same filters; only active questions with a saved short answer are included. Flip to reveal the short answer, rate confidence, edit the saved short answer, and move between cards. Flashcards run without the sidebar and do not create practice sessions.
- Session screens support confidence/skip tracking and confirmation before early completion; summaries include confidence distribution and revision questions. Confidence is self-assessed, with no automatic grading or audio capture.
- `/import` accepts Markdown or JSON files (up to 5 MB) and direct text paste, validates records, previews duplicates and errors, and only saves selected records after explicit confirmation.

### Backend

- Express API with strict TypeScript, validated environment configuration, request logging, Zod request-validation middleware, and centralized success/error response handling.
- Shared `@developer-prep/shared` workspace defining Zod API envelopes, pagination, common enums, ObjectId/date schemas, and inferred TypeScript contracts for the frontend and API.
- `GET /api/v1/health` reports process liveness.
- Technology CRUD endpoints persist validated records in MongoDB with unique names/slugs and pagination.
- Topic CRUD endpoints validate parent technologies, enforce per-technology name/slug uniqueness, and protect question references during deletion.
- Tag CRUD endpoints enforce unique normalized names and block deletion when a question references a tag.
- Question CRUD, answer, archive, and delete endpoints provide server-side filtering/pagination, validated technology-topic relationships, tag-name upserts, and answer-safe list projections.
- Private questions are excluded from normal Question APIs and the dashboard. The Password-protected `/private` screen and password-protected private list/detail endpoints require `PRIVATE_PASSWORD_HASH`; marking private is available only through `PATCH /api/v1/questions/:id/private`.
- Technology deletion is blocked while topics reference it; topic deletion is blocked while questions reference it.
- The reusable `TagsInput` component supports selecting multiple tags for question forms; Question APIs resolve and persist tag associations.
- MongoDB connection is established before the API listens; SIGINT/SIGTERM close the HTTP server and MongoDB connection gracefully.
- Practice session model, API, setup/session/summary screens, persisted progress, answer reveal, confidence/skip tracking, summaries, and a metrics page with seven-day session activity are implemented.
- Practice-session API flashcard endpoints count eligible short answers and return randomized decks without creating sessions; answer details are requested only when a card is flipped.
- Import parsing and preview run in the browser; selected questions are written sequentially through `POST /api/v1/questions`. There is no bulk import API or transaction, so an import may partially succeed and reports per-record failures.

## Remaining planned product features

Markdown, JSON, and pasted-text import is implemented. CSV and Excel import, advanced analytics, authentication, audio capture, and release hardening remain future work.

See [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) for phase status and [DECISIONS.md](./DECISIONS.md) for unresolved product decisions.

## Technology stack

**Frontend:** React, TypeScript strict mode, Vite, React Router, TanStack Query, Tailwind CSS v4, shadcn/ui-compatible components.

**Backend:** Node.js, Express 5, TypeScript strict mode, MongoDB, Mongoose, and Zod.

**Shared contracts:** TypeScript and Zod in `packages/shared`.

**Tooling:** npm workspaces, ESLint, Prettier, and Vitest.

The Vite development server proxies `/api/*` to `http://localhost:4000`; run the API alongside the frontend to use the technology, topic, tag, question, and practice-session APIs.

## Import formats

The Import Center accepts `.md` and `.json` files no larger than 5 MB, or pasted Markdown/JSON. Parsing and validation happen in the browser. Each record requires a title, an existing technology name, an existing topic name under that technology, and a difficulty (`EASY`, `MEDIUM`, or `HARD`). Tags are optional and can be created by the normal Question API when saving.

Markdown uses `## Question: <title>` as the record boundary. Each record starts with `Technology:`, `Topic:`, and `Difficulty:` metadata; optional `Tags:` is a comma-separated list. Optional `### Hint`, `### Short Answer`, `### Explanation`, `### Example`, and `### Key Takeaways` sections are combined into Markdown answer source.

```markdown
## Question: What is a closure?

Technology: JavaScript
Topic: Closures
Difficulty: MEDIUM
Tags: internals, architecture

### Short Answer

A closure retains access to its lexical environment.

### Example

`function makeCounter() { /* ... */ }`
```

JSON must be an object with a `questions` array. Each question object has the same required title/technology/topic/difficulty fields, optional `tags` string array, and optional `answer` object with required string `content` and optional `format` (`MARKDOWN` or `PLAIN_TEXT`). Unknown fields are rejected.

```json
{
  "questions": [
    {
      "title": "What is a closure?",
      "technology": "JavaScript",
      "topic": "Closures",
      "difficulty": "MEDIUM",
      "tags": ["internals"],
      "answer": {
        "content": "A closure retains access to its lexical environment.",
        "format": "MARKDOWN"
      }
    }
  ]
}
```

Invalid records remain visible with actionable errors and cannot be selected. Possible duplicates are matched using normalized title plus technology/topic and include archived questions; they are unchecked by default. Import never overwrites a question. Selecting a possible duplicate and confirming explicitly creates another record. CSV and Excel imports are not supported.

## Setup

Requirements: Node.js `^20.19.0 || >=22.12.0`, npm 10 or later, and a running MongoDB instance.

From the repository root:

```sh
npm install
cp apps/web/.env.example apps/web/.env
cp apps/api/.env.example apps/api/.env
```

Start the web app and API in separate terminals:

```sh
npm run dev
npm run dev:api
```

## Android app

The React Native/Expo Android app is in `apps/mobile`. It uses the same
`/api/v1` backend and shared Zod contracts as the web app.

Start the mobile app from the repository root:

```sh
npm run dev:mobile
npm run android
```

The app is currently configured for
`https://hush-wagon-daily.ngrok-free.dev/api/v1`. The URL can be changed in
the app's **Settings** screen; the configured URL is stored on the Android
device. Private passwords are stored in Android SecureStore.

Build the Android JavaScript bundle:

```sh
npm run build:mobile
```

Generate the native Android project:

```sh
npm run prebuild --workspace @developer-prep/mobile
```

The root development commands build shared contracts before starting the web app or API. The web app runs on the Vite URL shown in its terminal. The API defaults to port `4000`. The API refuses to listen if configuration is invalid or MongoDB cannot be reached.

## Environment variables

### Frontend (`apps/web/.env`)

| Variable            | Purpose                                           | Default   |
| ------------------- | ------------------------------------------------- | --------- |
| `VITE_API_BASE_URL` | Base URL used by the reusable frontend API client | `/api/v1` |

Never put secrets in `VITE_` variables because frontend values are bundled into browser code.

### API (`apps/api/.env`)

| Variable      | Purpose                                                      | Default                                        |
| ------------- | ------------------------------------------------------------ | ---------------------------------------------- |
| `NODE_ENV`    | Runtime environment (`development`, `test`, or `production`) | `development`                                  |
| `PORT`        | HTTP listening port                                          | `4000`                                         |
| `MONGODB_URI` | MongoDB connection string                                    | Required; see `.env.example` for local example |
| `CORS_ORIGIN` | Comma-separated allowed browser origins                      | `http://localhost:8081,http://localhost:5173`  |
| `PRIVATE_PASSWORD_HASH` | Salted scrypt hash of the private password, in `saltHex:keyHex` format | Optional; private endpoints return `401` until configured |

The root `.gitignore` excludes local environment files. Keep credentials out of source control.

To mark a question private, use curl only (the web UI has no privacy control):

```sh
curl -X PATCH http://localhost:4000/api/v1/questions/<question-id>/private \
  -H "X-Private-Password: <password>"
```

Private-list and private-detail requests use the same header:

```sh
curl -H "X-Private-Password: <password>" \
  http://localhost:4000/api/v1/questions/private
```

## Development commands

Run from the repository root:

```sh
npm run dev
npm run dev:api
npm run build
npm test
npm run lint
npm run typecheck
npm run format
npm run format:check
npm run start:api
```

`npm run start:api` runs the previously built API from `apps/api/dist`.

After editing `packages/shared`, rerun the relevant root command so the shared workspace is rebuilt before the importing app.

## Project documentation

- [AGENTS.md](./AGENTS.md): repository and AI-agent contribution instructions
- [AI_USAGE.md](./AI_USAGE.md): policy for AI-assisted development
- [DECISIONS.md](./DECISIONS.md): architecture decision records
- [ARCHITECTURE.md](./ARCHITECTURE.md): implemented frontend/backend infrastructure and planned system design
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md): implemented collection schemas, relationships, indexes, and validation rules
- [API_SPECIFICATION.md](./API_SPECIFICATION.md): implemented health, Technology, Topic, Tag, Question, and practice-session contracts
- [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md): implementation phases and acceptance criteria
- [CODING_STANDARDS.md](./CODING_STANDARDS.md): implementation conventions
