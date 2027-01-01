# Architecture Decision Records

This file is the append-only history of material architecture decisions. Add a new ADR when a decision changes; do not silently rewrite a prior decision. If an ADR is superseded, update its status and link the replacing ADR while retaining its original context and decision.

**Status meanings:** `Accepted` means selected for the initial design, not necessarily implemented. `Proposed` requires confirmation. `Superseded` means replaced by a later ADR.

## ADR-001: Use a modular monolith

- **Date:** 2026-12-09
- **Status:** Accepted for the initial design
- **Context:** Developer Prep is a personal application with a small initial feature set. Independent services would add deployment and operational complexity before there is a demonstrated need.
- **Decision:** Build one React web application and one Express API, organized into cohesive domain modules and backed by one MongoDB database.
- **Alternatives:** A single combined frontend/backend runtime; microservices; serverless functions.
- **Consequences:** Simpler local development and deployment, with clear boundaries inside the API. Module boundaries must be maintained as the application grows; services can be extracted later only when justified by a new ADR.

## ADR-002: Use MongoDB with Mongoose

- **Date:** 2026-12-09
- **Status:** Accepted for the initial design
- **Context:** The application manages user-defined technologies, topics, tags, questions, and practice records. A document database is selected for the initial implementation.
- **Decision:** Persist application records in MongoDB and define persistence models and indexes with Mongoose.
- **Alternatives:** PostgreSQL or another relational database; MongoDB without an ODM.
- **Consequences:** ObjectId references and Mongoose validation/index definitions are part of the planned persistence layer. Relationship integrity and deletion behavior must be handled deliberately in application logic and tests.

## ADR-003: Validate contracts with Zod

- **Date:** 2026-12-09
- **Status:** Accepted for the initial design
- **Context:** Browser and API need consistent validation for request and response data, and TypeScript types alone do not validate runtime input.
- **Decision:** Use Zod at API boundaries and share suitable schemas/types through a `packages/shared` package. Keep Mongoose models server-only.
- **Alternatives:** Separate handwritten validation in each application; a different runtime schema library; generated contracts.
- **Consequences:** Shared schemas can reduce drift but create a package/build boundary to maintain. Database-level constraints remain necessary; Zod does not replace persistence validation.

## ADR-004: Organize code by feature/domain

- **Date:** 2026-12-09
- **Status:** Accepted for the initial design
- **Context:** Features span UI, API behavior, and data. A purely technical-layer structure can scatter related changes.
- **Decision:** Organize frontend code by feature and backend code by domain module, with shared infrastructure in dedicated app-level folders.
- **Alternatives:** Organize all code only by technical layer; use a single flat application module.
- **Consequences:** Related code is easier to locate and evolve. Shared code should be extracted only when multiple features genuinely need it, avoiding premature abstractions.

## ADR-005: Store answers as Markdown source

- **Date:** 2026-12-09
- **Status:** Accepted for the initial design
- **Context:** The answer editor needs to support Markdown and plain text without requiring a rich-text document model.
- **Decision:** Store an answer as a string containing Markdown source; plain text is valid Markdown. Rendered output must be safely sanitized or rendered with a safe configuration.
- **Alternatives:** Plain text only; structured rich-text JSON; HTML storage.
- **Consequences:** Simple persistence and editing, but the renderer must prevent unsafe markup/script execution. The database stores source, not pre-rendered HTML.
- **Implementation update (2026-12-10):** The web client uses `react-markdown` with `remark-gfm` for Markdown preview and display. Raw HTML parsing is not enabled; plain text is rendered with whitespace preserved.

## ADR-006: Use npm workspaces for the monorepo

- **Date:** 2026-12-09
- **Status:** Accepted
- **Context:** The frontend and planned API/shared contracts need separate package boundaries while remaining straightforward to install and run locally.
- **Decision:** Use npm workspaces, with the current frontend at `apps/web`. Root scripts delegate frontend build, lint, type-check, and development commands to that workspace.
- **Alternatives:** Separate unrelated repositories; pnpm or Yarn workspaces; a single package without workspace boundaries.
- **Consequences:** One root install and lockfile serve the workspace. Add future API/shared packages to the workspace configuration when they are scaffolded; do not assume their scripts exist yet.
- **Implementation update (2026-12-09):** `apps/api` is now the second workspace. Root build/test/lint/type-check/format commands run across both workspaces; `dev` and `dev:api` start them separately.

## ADR-007: Wrap API responses in a consistent envelope

- **Date:** 2026-12-09
- **Status:** Accepted
- **Context:** The frontend and API need predictable success and failure shapes, including for validation errors and health checks.
- **Decision:** JSON successes use `{ "success": true, "data": ... }`; failures use `{ "success": false, "error": { "code", "message", "details?" } }`. `204 No Content` responses have no body.
- **Alternatives:** Return resources directly and use a separate ad hoc format for errors; return HTTP status messages without a structured body.
- **Consequences:** Clients can handle responses consistently. Endpoint contracts and the frontend API client must preserve this envelope; public error messages must not expose internal details.

## ADR-008: Centralize runtime API contracts in a shared workspace

- **Date:** 2026-12-09
- **Status:** Accepted
- **Context:** The frontend and API need the same response, pagination, enum, ObjectId, and date contracts. Duplicating TypeScript interfaces or validation rules in each app would allow them to drift.
- **Decision:** Implement `packages/shared` as the `@developer-prep/shared` npm workspace. Define runtime schemas with Zod, infer public types from those schemas where practical, and make both applications consume the workspace. Compile the shared package before app development, tests, and builds.
- **Alternatives:** Duplicate schemas in each app; share TypeScript types without runtime validation; generate contracts from a separate API description.
- **Consequences:** Contract changes are made once and validated at runtime in the frontend and API. The shared package must remain browser/server neutral, and root scripts must build it before importing workspaces. Pagination and `PracticeMode` schemas define conventions only; no business endpoints or practice behavior are implemented.

## ADR-009: Generate unique technology slugs and names

- **Date:** 2026-12-09
- **Status:** Accepted
- **Context:** The technology module requires stable slugs and must prevent duplicate technology names. MongoDB uniqueness must also protect against concurrent requests.
- **Decision:** Trim technology names and compare them case-insensitively using an `en` collation at strength 2. Generate slugs from names by Unicode NFKD normalization, lowercasing, removing combining marks, and replacing runs of non-letter/non-number characters with hyphens. Enforce unique indexes on both name (using the same collation) and slug. Recompute the slug when the name changes; conflicts return `409 CONFLICT`. These rules apply to active and inactive technologies.
- **Alternatives:** Case-sensitive names; caller-supplied slugs; allow duplicate names and disambiguate slugs; enforce uniqueness only in service code.
- **Consequences:** Names differing only by case conflict; distinct names that normalize to the same slug also conflict. Database indexes protect against races. Technology deletion is currently a hard delete because no dependent topic module exists; define relationship behavior before adding topics.
- **Implementation update (2026-12-09):** Relationship and deletion behavior is defined in ADR-010. Technology deletion now returns a conflict while topics reference the technology.

## ADR-010: Scope topics to a technology and protect referenced records

- **Date:** 2026-12-09
- **Status:** Accepted and implemented; question-reference shape superseded by [ADR-012](#adr-012-assign-each-question-to-one-technology-and-one-topic)
- **Context:** A topic belongs to one technology. Topic names need to be unique within that parent, and question records are planned to reference topics through `topicIds`. MongoDB does not enforce foreign-key or cascade behavior for these references.
- **Decision:** Store one required `technologyId` on each topic. Generate topic slugs using the shared Unicode-normalizing name slugifier. Enforce case-insensitive name uniqueness and slug uniqueness within each technology, including inactive topics. Validate the parent technology on create and reassignment. Allow reassignment through `PATCH` after destination validation. Hard-delete a topic only when no document in `questions.topicIds` references it; otherwise return `409 CONFLICT` and allow deactivation. Block hard deletion of a technology while any topic references it. Do not cascade or migrate dependent records.
- **Alternatives:** Reuse topics across technologies; make topic names globally unique; cascade-delete questions; detach question references automatically; soft-delete every topic without hard deletion.
- **Consequences:** The initial MongoDB `questions` collection reference shape is `topicIds: ObjectId[]`; the Topic delete guard checks that collection. When question creation is implemented, its reference validation and deletion behavior must stay consistent; transaction/concurrency policy must be revisited before supporting concurrent relationship writes. Renames/reassignments reserve uniqueness even for inactive topics. Question-to-topic cardinality remains a separate decision.
- **Implementation update (2026-12-10):** The provisional question reference/cardinality language above is superseded by ADR-012. The Topic deletion guard now checks the singular `questions.topicId`; ADR-010's remaining decisions are unchanged.

## ADR-011: Normalize globally reusable tags and protect question references

- **Date:** 2026-12-10
- **Status:** Accepted and implemented
- **Context:** The application needs reusable custom tags that can be selected in multiples for a question. Case and punctuation variations should not create duplicate labels. Questions are planned to store tag references in `tagIds`.
- **Decision:** Tags are globally reusable in the current single-user application. Preserve a trimmed display `name` and derive `normalizedName` by Unicode NFKD normalization, lowercasing, removing combining marks, replacing runs of non-letter/non-number characters with hyphens, and trimming edge hyphens. Enforce global uniqueness with a unique MongoDB index on `normalizedName`; duplicate create/rename attempts return `409 CONFLICT`. List/search supports prefix matching against the normalized value. Hard-delete a tag only if no question document references its ID in `tagIds`; otherwise return `409 CONFLICT`. Provide a reusable frontend input that can select multiple existing tags and create missing ones.
- **Alternatives:** Case-insensitive equality without punctuation normalization; preserve spaces in canonical names; scope tags to technology or question; cascade or detach tag references on deletion; restrict selection to a single tag.
- **Consequences:** Inputs like `Production Debugging` and `PRODUCTION_debugging` normalize to the same value. Display casing is retained from the first/most recent submitted name and is not canonical. Tag collection and selection are implemented, but question APIs and persistence of `tagIds` remain future work; the question module must validate and retain multiple tag references consistently. Safe-delete checks use the planned `questions.tagIds` array and, as with other MongoDB references, require a concurrency-safe policy if concurrent question writes are later supported. Global scope must be revisited before multi-user ownership is implemented.
- **Implementation update (2026-12-10):** The Question API now accepts `tagNames`, resolves normalized names to existing or newly created tags, and persists the resulting IDs in `tagIds`. The question service does not silently alter an existing tag's display name when resolving it.

## ADR-012: Assign each question to one technology and one topic

- **Date:** 2026-12-10
- **Status:** Accepted and implemented
- **Context:** The Question data model needs a stable relationship shape for technology/topic selection. ADR-010 recorded `topicIds` as a provisional proposal and left question-to-topic cardinality unresolved.
- **Decision:** Store exactly one required `technologyId` and one required `topicId` on each question. The referenced topic must belong to the selected technology. Store optional multiple tag references in `tagIds`. Question difficulty is `EASY`, `MEDIUM`, or `HARD`; an optional answer contains string `content` and a `MARKDOWN` or `PLAIN_TEXT` format; status is `ACTIVE` or `ARCHIVED`. New questions default to `ACTIVE`, tag references default to an empty array, and answer format defaults to `MARKDOWN` when an answer is supplied. Normal dashboard queries must exclude archived questions.
- **Alternatives:** Allow multiple topics per question; infer technology from the topic; store answers as a single string without a format; include archived records in default dashboard queries.
- **Consequences:** The Question Mongoose model, shared schemas/types, validation schemas, and indexes use this shape. The Topic delete guard checks `questions.topicId`. This ADR supersedes only the question-topic cardinality and `topicIds` shape proposed in ADR-010; ADR-010's other decisions remain in effect.
- **Implementation update (2026-12-10):** The Question service now validates technology/topic existence and ownership, and normal list queries exclude archived records.

## ADR-013: Resolve question tags by name and return answer-safe lists

- **Date:** 2026-12-10
- **Status:** Accepted and implemented
- **Context:** The Question API needs searchable/filterable lists without transferring stored answer content, and question forms submit human-readable custom tag names. List/archive and answer-presence behavior must be consistent.
- **Decision:** Question writes accept `tagNames`, normalize them using the existing Tag rules, resolve them to existing tags or create missing tags through the unique normalized-name index, and store references as `tagIds`. Deduplicate equivalent names within a request. The normal question list includes only `ACTIVE` records; filtering by multiple `tagIds` matches any selected tag. `ANSWERED` means an answer object exists, including an empty-content answer. Search is a case-insensitive literal substring over title. Sorting defaults to `updatedAt desc`; pagination defaults to page 1 and limit 20 with a maximum limit of 100. List items return `hasAnswer` and never return answer content; detail and write responses include the answer. The archive action sets `ARCHIVED`; reactivation uses the general update endpoint with `status: ACTIVE`.
- **Alternatives:** Accept tag IDs from write callers; match all selected tags; treat an empty answer as unanswered; search answer contents; include archived questions by default; return answer text in list payloads.
- **Consequences:** Tag normalization and unique indexes prevent duplicate tags during concurrent resolution, while clients can submit labels without first coordinating tag creation. List payloads remain suitable for the question bank without disclosing full answers; retrieving archived questions requires a detail request. The current question list has no archived-status filter.
- **Implementation update (2026-12-10):** An optional `includeArchived=true` list query now includes archived records while the default remains active-only; the client-side Import Center uses it only for duplicate detection.

## ADR-014: Mark confidence-rated practice questions as answered

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** A practice attempt can be answered, skipped, or pending, and confidence is a self-assessment rather than an automatic grade.
- **Decision:** Selecting an L1–L4 confidence rating records the attempt as answered. A user can separately mark an attempt skipped; unanswered questions remain pending. A session stores only one attempt record per question.
- **Alternatives:** Require a separate “mark answered” action; infer completion from navigation; automatically grade answers.
- **Consequences:** The session UI maps confidence selection directly to answer completion. The scale remains subjective and does not imply correctness. Summary identifies L1/L2 attempts as needing revision based on their supplied definitions.

## ADR-015: Enforce requested practice question counts

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** The setup screen offers fixed counts (5, 10, or 20) and All, but the selected filters may match fewer active questions.
- **Decision:** Disable fixed-count start choices when fewer eligible questions match than requested. The API also rejects a fixed-count request that cannot be fulfilled; All selects every matching active question, and an empty match is rejected.
- **Alternatives:** Silently start a shorter session; automatically fall back to All; allow empty sessions.
- **Consequences:** The setup screen needs an eligible-question count, while the API independently enforces the rule. A session always contains at least one question.

## ADR-016: Keep initial question import client-side and confirmation-driven

- **Date:** 2026-12-10
- **Status:** Accepted and implemented
- **Context:** The initial import workflow must support common text formats while preserving the existing Question API's validation and avoiding accidental writes or overwrites. A dedicated bulk endpoint would add server contract and failure/transaction semantics beyond the initial need.
- **Decision:** Parse `.md`, `.json`, and pasted Markdown/JSON in the web client with a 5 MB limit. Markdown records begin with `## Question: <title>` and use `Technology`, `Topic`, `Difficulty`, optional comma-separated `Tags`, and optional `Hint`, `Short Answer`, `Explanation`, `Example`, and `Key Takeaways` sections. JSON is a strict `{ "questions": [...] }` document validated against shared Zod contracts. Match technology/topic names against existing records. Detect possible duplicates by normalized title plus technology/topic, including archived and same-import records; leave duplicates unchecked by default and require explicit selection and confirmation to create one. Save selected records sequentially through `POST /api/v1/questions`; never update or overwrite existing questions.
- **Alternatives:** Add a dedicated server-side bulk import endpoint; automatically save after parsing; discard malformed records; reject all imports containing any possible duplicate; support CSV/XLSX in the initial release.
- **Consequences:** Validation and preview are modular client features and reuse normal Question business rules/tag creation. The Question list API adds optional `includeArchived=true` for duplicate lookup while preserving active-only defaults. Sequential requests can partially succeed; the UI reports per-record failures, and completed writes are not rolled back. CSV/XLSX and transactional bulk writes remain deferred.

## ADR-017: Edit saved question answers from practice mode

- **Date:** 2026-12-15
- **Status:** Accepted and implemented
- **Context:** Practice mode should support maintaining the question and its answer without switching to the question bank. Short recall aids should be reusable anywhere that question answers are displayed.
- **Decision:** Edits in practice mode update the saved question globally. An answer may include optional Markdown-source `shortAnswer`, `mainPoints`, and `memoryMap` fields alongside its existing content and format. The active practice-question endpoint reads current question metadata, falls back to the session snapshot if the source question no longer exists, and returns answer content and aids only after reveal. Session order, progress, and summary snapshots remain persisted as before.
- **Alternatives:** Keep practice edits session-only; combine all notes into the main answer body; build a graphical node-and-edge memory-map editor.
- **Consequences:** Existing answers remain valid because the new fields are optional. Question detail and practice views render the additional Markdown safely. Editing a question during practice is visible in the question bank and active question view, while existing session summaries retain their original snapshots.

## ADR-018: Protect private questions with a static environment password

- **Date:** 2026-12-29
- **Status:** Accepted and implemented
- **Context:** A personal Question bank needs a private section that is hidden from normal views, but the application does not implement user authentication or multi-user ownership.
- **Decision:** Add `isPrivate` to each Question, defaulting to `false`. Normal list/detail and practice selection exclude private questions. Private list/detail endpoints require `X-Private-Password`; the password is verified against a salted scrypt hash from `PRIVATE_PASSWORD_HASH`. `PATCH /api/v1/questions/:id/private` is the only API mutation that marks a question private. The web UI provides no control to mark or unmark questions private and prompts for the password when `/private` is opened.
- **Alternatives:** Hide private questions only in the frontend; store private questions in a separate collection; implement user accounts and authorization; accept an unhashed password.
- **Consequences:** Private questions remain in the normal MongoDB collection and are excluded through repository filters. Password transport is a static local application secret, not a complete authentication system. The hash is stored in environment configuration rather than plaintext, and private endpoints should use HTTPS outside local development.

## Future decisions to record

Create new ADRs before implementing material choices that are currently unresolved, including authentication and user ownership, multi-user tag ownership, retention of completed practice history, verbal-practice capabilities, and deployment. Do not treat this list as approval for a particular choice.
