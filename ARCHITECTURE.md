# Architecture

## Status and scope

This document distinguishes implemented infrastructure and technology/topic/tag/question/practice behavior from future work. The health, technology, topic, tag, question, and practice-session routes, shared contract package, Question dashboard and CRUD/answer UI, practice screens, client-side import center, and startup wiring exist. Product choices still requiring confirmation are listed in [DECISIONS.md](./DECISIONS.md).

## High-level design (HLD)

```text
Browser
  └── React + TypeScript + Vite
        ├── React Router: page/navigation state
        ├── TanStack Query: API/server state
        └── API client
              │ HTTP / JSON, /api/v1
              ▼
        Node.js + Express + TypeScript
          ├── Request logging, validation, and error handling
          ├── Health route
          ├── Technology, Topic, Tag, Question, and Practice Session routes
          └── Mongoose connection
                │
                ▼
              MongoDB
```

The design is a modular monolith: one browser application, one API process, one runtime-neutral shared-contract package, and one MongoDB database. The browser does not connect directly to MongoDB. The API establishes its MongoDB connection before listening.

## Low-level design (LLD)

The API uses domain modules. Technologies, topics, tags, questions, and practice sessions are implemented:

- **Technologies:** language, framework, platform, or other preparation area.
- **Topics:** subjects associated with exactly one technology. Names and slugs are unique within that technology; deletion is blocked when questions reference a topic.
- **Tags:** globally reusable labels for organizing questions. Their canonical `normalizedName` is Unicode kebab-case; questions store references in `tagIds`.
- **Questions:** required title, one technology and one belonging topic, difficulty, optional tag references and answer, plus active/archive status. The backend supports validated CRUD, answer and archive operations, active-only filtering, pagination, sorting, title search, tag-name resolution, and list responses that expose `hasAnswer` without answer content. The frontend supports dashboard search/filter/sort/pagination, question create/edit/detail, and answer editing.
- **Practice sessions:** store a randomized ordered set of question snapshots, current index, answer reveal time, attempt status, and self-rated confidence. The API supports eligibility counts, session creation/resumption, progress updates, reveal/attempt updates, completion, and summaries; setup, session, and summary screens are implemented.
- **Question import:** the web client parses Markdown and JSON, validates records, resolves technology/topic names from existing records, detects duplicate normalized title/technology/topic keys (including archived questions), and requires record selection plus confirmation before writing. It uses existing question creation APIs; there is no import API or transaction.

Each module owns its route handlers, domain/service behavior, validation, and persistence interactions. Express routes should translate HTTP requests and responses; domain rules should not be embedded in route declarations. Mongoose models remain in the API. `packages/shared` contains runtime-neutral schemas and API types only; it has no database or application responsibilities.

## Frontend architecture (implemented scaffold)

- `app/`: application shell, router, and providers.
- `features/`: domain-oriented screens, hooks, and feature-specific UI.
- `features/technologies/`: technology list, create/edit, activity controls, and API operations.
- `features/topics/`: topic list, technology filter, create/edit, activity controls, and API operations.
- `features/tags/`: tag list, create/rename/delete, search, and API operations.
- `features/questions/`: active question dashboard, create/edit/detail screens, answer-safe list client, URL-synchronized search/filters/sort/page, reusable question cards, statistics, and the answer editor/renderer.
- `features/practice/`: session setup, resume links, focused question-by-question practice, confidence/skip controls, and session summary screens.
- `features/import/`: Markdown/JSON parser, validation and duplicate preview, selection, explicit confirmation, and per-record import results.
- `components/tags/TagsInput.tsx`: reusable multi-select tag search/autocomplete for use by question forms.
- `components/`: reusable UI components, including configured shadcn/ui components.
- `lib/`: shared API client and general utilities.
- The API client consumes shared response/error schemas, validates success payloads against a caller-provided Zod schema, and exposes structured `ApiError` failures.
- React Router handles page navigation.
- TanStack Query handles remote data fetching, caching, mutation, and invalidation.
- Keep transient form and interaction state local to the relevant component/feature.
- Render stored Markdown safely. Do not trust stored or submitted content as HTML.
- Markdown is previewed/rendered with `react-markdown` and `remark-gfm`; raw HTML parsing is not enabled. Plain text preserves whitespace.
- Current route screens: dashboard, technologies, topics, tags, Question bank dashboard, question create/detail, practice setup/session/summary, Import Center, and not-found.
- Technology, topic, and tag screens use TanStack Query for API lists and mutations.
- The Question bank uses TanStack Query for answer-safe paginated question lists, all-active library statistics, and technology/topic/tag filter options. Search is debounced; filters, sorting, and pagination are reflected in URL search parameters.
- The reusable API client reads `VITE_API_BASE_URL`, defaults to `/api/v1`, and uses the Vite development proxy to reach the API.

## Backend architecture (implemented infrastructure)

- `config/env.ts`: loads dotenv values and validates runtime configuration with Zod.
- `config/database.ts`: connects/disconnects Mongoose.
- `middleware/`: request validation, 404 forwarding, and centralized error mapping.
- `common/`: response helpers using shared response and error types, application errors, and validation types.
- `modules/health/`: process liveness route at `GET /api/v1/health`.
- `modules/technologies/`: Mongoose model, unique indexes, repository, service, controller, Zod-validated routes, and module tests.
- `modules/topics/`: Mongoose model, scoped unique indexes, parent validation, question-reference guard, repository, service, controller, and Zod-validated CRUD routes.
- `modules/tags/`: Mongoose model, unique normalized-name index, normalized prefix search, question-reference guard, repository, service, controller, and Zod-validated CRUD routes.
- `modules/questions/`: Mongoose Question model, indexes, filtered repository, business service, thin controller, Zod-validated routes, and tests.
- `modules/practice-sessions/`: Mongoose session snapshots and index, active-question selection/randomization, service rules, thin controller, Zod-validated routes, and tests.
- No import API module exists. Import validation and preview are performed in the web client; persistence uses `POST /api/v1/questions`.
- `app.ts`: configures security headers, CORS, JSON parsing, request logging, routing, and error handling.
- `server.ts`: connects to MongoDB before listening and closes HTTP/MongoDB connections on SIGINT/SIGTERM.

The Technology, Topic, Tag, Question, and practice-session backend modules plus Question, practice, and import UI are implemented. The import feature is browser-side and persists each selected question through the existing Question API. Question list queries exclude archived questions by default; an optional `includeArchived=true` query is used for duplicate detection. Practice selection filters to active questions and persists a single randomized order. Question details can retrieve archived questions. Topic deletion checks `questions.topicId`; tag deletion checks `questions.tagIds`. Technology deletion is blocked when topics reference that technology. The health endpoint reports process liveness only; it does not continuously verify database readiness.

Request validation stores parsed Zod values in `res.locals.validatedRequest`. Technology, Topic, Tag, Question, and practice-session input/DTO schemas are shared with the web client. Known validation/not-found/conflict errors map to stable HTTP responses; unexpected failures are logged server-side and returned without leaking internals.

The `packages/shared` workspace exports API success/error envelopes, common pagination plus Question list pagination, error and domain enums, strict ObjectId and ISO date-time schemas, practice session contracts, and a date serializer. Both apps consume the same package; root commands build it before app workspaces.

## Data flow

Health, technology, topic, tag, question, and practice-session requests pass through request logging, security/CORS middleware, Zod validation, module handling, and the shared response envelope. The technology, topic, tag, and question features use TanStack Query and validate API responses with shared Zod schemas. The Question dashboard reads list DTOs that omit answer content and resolves displayed names from the technology, topic, and tag collections. Practice-session question details return saved answer content only after reveal is persisted. Import parses and validates locally, fetches existing question metadata (including archived questions) to detect possible duplicates, and calls the existing Question create endpoint sequentially only after confirmation; individual failures are reported without rolling back earlier successes.

Future domain data flow:

1. A feature calls the typed API client.
2. Express parses the request and validates body, parameters, and query with Zod.
3. A domain handler/service applies rules and uses Mongoose.
4. The API returns the documented success envelope or common error envelope.
5. TanStack Query updates or invalidates affected cached data.

## Repository layout

```text
apps/
  web/                     # Implemented frontend workspace
    src/
      app/
      components/
      features/
        technologies/
        topics/
        tags/
        questions/
        practice/
        import/
      lib/
  api/                     # Implemented API infrastructure workspace
    src/
      config/
      middleware/
      common/
      modules/health/
      modules/technologies/
      modules/topics/
      modules/tags/
      modules/questions/
      modules/practice-sessions/
      types/
      app.ts
      server.ts
packages/
  shared/                  # Implemented runtime-neutral API contracts
    src/
      api-contracts.ts
      enums.ts
      scalars.ts
      practice-session.ts
```

The root uses npm workspaces for `packages/shared`, `apps/web`, and `apps/api`. Shared contracts, technology/topic/tag management, Question backend and UI, practice-session backend and UI, and client-side Markdown/JSON import are implemented. See [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md).

## Boundaries and risks

- Authentication, multi-user ownership, and authorization are not part of the initial approved scope; settle them before exposing the app to multiple users or the public internet.
- Topic ownership and safe topic/technology deletion are defined in ADR-010; tag normalization, scope, and reference protection are defined in ADR-011. Practice completion, confidence, and count behavior are defined in ADR-014 and ADR-015.
- Browser speech recognition/audio recording are not assumed. A verbal mode can initially be a self-guided practice flow only if that behavior is confirmed.
- MongoDB references do not provide relational cascade integrity automatically; the topic and tag modules block deletion when question references exist. Session question snapshots preserve metadata after question deletion, but do not preserve answer content.
- Markdown rendering must be safe against script/HTML injection.
