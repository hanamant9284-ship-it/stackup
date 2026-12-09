# Development Roadmap

## Status

Frontend/API infrastructure, shared contract foundations, technology/topic/tag management, the Question backend and UI, practice-session backend and UI, and the Markdown/JSON import center are implemented. CSV/Excel imports, analytics, authentication, and audio features remain out of scope or future decisions.

## Phase 1: Confirm scope and scaffold

**Work:** Resolve initial product decisions; use the selected npm workspace; scaffold web, API, and shared-contract packages; configure TypeScript, Vite, Express, linting, formatting, environment loading, and test runners.

**Acceptance criteria:**

- **Complete:** React/Vite web workspace, strict TypeScript, client-side routes, TanStack Query provider, Tailwind/shadcn setup, API client/environment example, ESLint, and Prettier.
- **Complete:** Root npm workspace commands for frontend/API development, build, tests, lint, type-check, and formatting verification.
- **Complete:** Express API workspace, strict TypeScript, validated environment configuration, Mongoose connection, request logging, Zod request validation, response/error utilities, 404 handling, health route, and graceful shutdown.
- **Complete:** Vitest runner and focused frontend API-client/backend health/error/validation tests.
- **Complete:** Shared `@developer-prep/shared` workspace with common Zod response/error contracts, pagination, enums, ObjectId/date schemas, inferred types, and focused tests.
- **Pending:** clean-install verification from the lockfile.
- **Verified:** frontend/API production builds, test suites, lint, type-check, formatting checks, and frontend route smoke check.

## Phase 2: Shared contracts and persistence

**Work:** Define remaining domain-specific Zod contracts, create Mongoose models and collections, establish index policy, and implement persistence error mapping. Common transport contracts and the technology model/indexes are implemented.

**Acceptance criteria:**

- Environment is validated at startup and invalid configuration fails explicitly.
- Database connection failures are surfaced and prevent the API from listening.
- **Complete for technologies:** The Mongoose model, unique indexes, shared Zod schemas, and API DTO fields agree.
- **Complete for topics:** The Mongoose model, scoped unique indexes, shared Zod schemas, parent references, and API DTO fields agree.
- **Complete for tags:** The Mongoose model, unique normalized-name index, shared Zod schemas, and API DTO fields agree.
- **Complete for Question data:** The Mongoose model, enums, shared Zod schemas, defaults, indexes, and topic/technology association validation agree.
- **Complete for practice sessions:** The model, shared schemas, and API DTOs agree on field types and constraints.
- Tests cover validation, persistence constraints, and error responses.

## Phase 3: Technology, topic, and tag management

**Work:** Implement domain endpoints and frontend management flows.

**Acceptance criteria:**

- **Complete:** Users can list, create, update, activate/deactivate, and delete technologies; duplicate names and slugs are rejected.
- **Complete:** Users can list, create, update, activate/deactivate, filter topics by technology, and delete unreferenced topics. Duplicate names/slugs are scoped to a technology; topic deletion is blocked when questions reference it, and technology deletion is blocked while topics reference it.
- **Complete:** Users can create, list/search, and rename tags; duplicate normalized names are rejected and tags referenced by questions cannot be deleted.
- **Complete:** The reusable frontend `TagsInput` supports multiple selected tags, autocomplete, and creating a tag from the search field. The Question API resolves submitted tag names to existing or newly created tag IDs.
- Invalid input and missing resources produce documented error envelopes.
- UI states include loading, empty, success, and error behavior.
- Relevant API and UI tests pass.

## Phase 4: Question bank and answer editor

**Work:** Implement Question creation/editing and Markdown/plain-text answer editing and display. The Question model, validation, backend endpoints, dashboard, and CRUD/answer UI are implemented.

**Acceptance criteria:**

- **Complete for backend:** Users can create, view, update, archive/reactivate, delete, and filter questions through the API; question list responses omit answer content and include `hasAnswer`.
- **Complete for backend:** Question writes validate technology/topic ownership and resolve tag names to existing or new references.
- **Complete for frontend dashboard:** Users can search, filter, sort, and paginate active questions; technology, topic, difficulty, tags, and answer status are shown. Filters stay synchronized with the URL, and list cards never receive answer content.
- **Complete for frontend dashboard:** Total, answered, and pending counts are shown for active questions.
- **Complete for frontend CRUD UI:** Users can create, edit, view, archive, and delete questions; form flows select a technology and its topics and use the reusable multiple-tag input.
- Normal Question list queries exclude archived records; `PATCH /questions/:id` with `status: ACTIVE` restores an archived question.
- Answer source is stored and retrieved consistently.
- Markdown rendering is safe; plain text remains readable.
- **Complete for answer UI:** Users can add/edit Markdown or plain-text answers, preview Markdown, and view safe rendered output. Source text is stored; raw HTML is not rendered.
- Tests cover input validation, associations, and rendering-sensitive behavior.

## Phase 5: Practice sessions and confidence tracking

**Work:** Implement session setup, resumable practice, confidence recording, and summaries. The session model, shared contracts, API, randomized active-question selection, persisted progress, answer reveal, summary logic, and practice screens are implemented.

**Acceptance criteria:**

- **Complete for backend:** Create sessions from selected topics or All Topics; filter by difficulty; select 5/10/20/All active questions; and reject insufficient or empty matches. Questions without saved answers are eligible.
- **Complete for backend:** Randomize once, persist an ordered unique question snapshot, current index, and attempt state; list/resume in-progress sessions.
- **Complete for backend:** Persist reveal state, answer/skip status, confidence, completion, and summaries with confidence distribution and L1/L2 revision items.
- **Complete for frontend:** Setup selects one/multiple topics or All Topics, difficulty, and count; displays a server match count; disables unavailable fixed counts; and starts sessions.
- **Complete for frontend:** Focused session screen hides answers until reveal, supports confidence/skip/navigation, persists progress for refresh/resumption, and confirms unfinished completion.
- **Complete for frontend:** Summary displays totals, reveal and confidence counts, question-wise status, L1/L2 revision items, and navigation to dashboard/new session.
- Confidence is self-assessed and does not imply grading; session behavior is recorded in ADR-014/ADR-015.
- Do not imply audio recording or speech recognition.

## Phase 6: Import Center

**Work:** Implemented Markdown, JSON, and direct-text import with preview and explicit save confirmation.

**Acceptance criteria:**

- **Complete:** Parse Markdown and JSON, validate each record, detect duplicates using normalized title/technology/topic (including archived questions), and show actionable errors without dropping invalid records.
- **Complete:** Let users select valid records and explicitly confirm before saving; possible duplicates are unchecked by default and existing questions are never overwritten.
- **Complete:** Document Markdown boundaries and the JSON schema in the README and API specification; CSV/XLSX remain deferred.
- **Complete:** Report successful and failed per-record writes; persistence is sequential through the existing Question endpoint and is not transactional.

## Phase 7: Hardening and release readiness

**Work:** Verify accessibility, responsive behavior, security, error paths, operational configuration, and deployment documentation.

**Acceptance criteria:**

- Automated checks pass from a clean environment.
- Manual verification covers permission-, rendering-, and browser-dependent behavior.
- Security-sensitive flows have been reviewed.
- Production configuration, backups/data handling, and deployment steps are documented.
- Known limitations and deferred decisions are explicit.

## Sequencing notes

Build shared contracts and persistence foundations before feature endpoints. Complete relationship and deletion rules before management UI depends on them. Do not implement audio recording, authentication, multi-user support, analytics, or other unapproved scope as a side effect of these phases.
