# AI Usage

## Status

This document defines the AI-assisted development policy for Developer Prep. The frontend and backend infrastructure, Technology, Topic, Tag, Question and practice-session modules, Question dashboard, CRUD and answer screens, practice screens, and client-side bulk import were AI-assisted.

## AI tools used in development

AI tools may be used for planning, code drafting, test suggestions, documentation, code review, and debugging. Record the tools actually used for significant contributions in the contribution log below. Do not imply that a tool was used when it was not.

## GitHub Copilot

GitHub Copilot may assist with:

- Exploring existing code and explaining unfamiliar areas.
- Drafting small, reviewable implementation changes and focused tests.
- Suggesting documentation updates and identifying potential edge cases.

Use repository instructions and the current implementation as context. Copilot suggestions are proposals, not authoritative requirements or verified results.

## AI-assisted development workflow

1. Define the user-visible requirement and inspect the relevant code, tests, and documentation.
2. Ask AI for bounded assistance tied to that requirement; do not provide secrets or unnecessary personal data.
3. Review generated changes for correctness, scope, style, compatibility, and security.
4. Run relevant tests, type checks, builds, and static analysis. Inspect the final diff.
5. Update contracts and documentation when behavior or architecture changes.
6. Record significant AI-assisted contributions in the log below, including what was generated and how it was verified.

## Human review and verification

A human developer remains accountable for every merged change. Review generated code line by line; verify assumptions against the repository and authoritative dependency documentation. Confirm behavior by running appropriate checks rather than relying on AI explanations or generated test output.

## Rules for generated code

- Do not merge generated code without human review and verification.
- Do not accept invented APIs, dependencies, configuration, or product behavior as fact.
- Do not include secrets, credentials, personal data, or confidential code in prompts to unapproved services.
- Avoid copied code with unclear provenance or licensing.
- Keep generated changes minimal, typed, consistent with project conventions, and maintainable.
- AI output must not weaken authentication, authorization, validation, privacy, or error handling.

## Testing and security review expectations

- Generated or AI-modified behavior requires relevant automated tests and a human review of test coverage.
- Review input validation, output encoding, authorization, data exposure, dependency changes, and error handling for security impact.
- Obtain a security review for security-sensitive changes; tests do not replace security review.
- Manually verify privacy-sensitive or browser-dependent features where automation is insufficient.

## Features requiring manual verification

When implemented, manually verify behavior that depends on browser permissions, speech recognition or audio capture, Markdown rendering and sanitization, keyboard/screen-reader accessibility, responsive layouts, and real MongoDB configuration. Audio and speech features are not currently approved or implemented; manual verification requirements do not imply that they are in scope.

## Significant AI-assisted contribution log

Add entries for substantial AI-assisted implementation, design, or review. Routine autocomplete does not need an entry. Do not record secrets or sensitive prompt contents.

| Date       | Tool         | Contribution                                                                                                                                                                                                                                                                                                                                        | Human verification                                                                                                                                                                                                                                                                                                                                        |
| ---------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-09 | AI assistant | Drafted project documentation and implemented frontend UI plus Express/Mongoose/Zod infrastructure, health/error/validation handling, and tests.                                                                                                                                                                                                    | Frontend/backend builds, 10 tests, lint, type checks, formatting checks, and frontend route smoke checks passed; human review remains required.                                                                                                                                                                                                           |
| 2026-12-09 | AI assistant | Added the shared Zod contracts workspace, pagination/ObjectId/date conventions, typed API response handling, and aligned API/frontend contracts and documentation.                                                                                                                                                                                  | Shared, frontend, and API builds, 17 tests, lint, type checks, and formatting checks passed; human review remains required.                                                                                                                                                                                                                               |
| 2026-12-09 | AI assistant | Implemented Technology CRUD across shared contracts, Mongoose persistence, validated API routes, and the React management page; updated architecture/API/database guidance and recorded uniqueness/deletion decisions.                                                                                                                              | Build, lint, type checks, formatting checks, and all 34 tests passed. Browser create/list flow passed against a mocked API; live MongoDB behavior was not verified. Human review remains required.                                                                                                                                                        |
| 2026-12-09 | AI assistant | Implemented Topic contracts, CRUD APIs, technology filtering, management UI, scoped uniqueness, and safe topic/technology deletion guards; updated ADRs and architecture/API/database/roadmap docs.                                                                                                                                                 | Build, lint, type checks, formatting checks, and all 51 tests passed. Browser filter/create/deactivate/delete/conflict flows passed against a temporary local mock API; live MongoDB behavior was not verified. Human review remains required.                                                                                                            |
| 2026-12-09 | AI assistant | Implemented reusable Tag contracts, API, Mongoose persistence, management UI, multi-select autocomplete input, tests, and related documentation/ADR updates.                                                                                                                                                                                        | Build, lint, type checks, formatting checks, and all 64 tests passed. Browser create/rename/delete and referenced-tag conflict flows passed against a temporary local mock API. Live MongoDB and an interactive question-form integration for `TagsInput` were not verified; question functionality remains unimplemented. Human review remains required. |
| 2026-12-10 | AI assistant | Added the Question Mongoose model, shared enums/types/Zod contracts, API validation schemas, defaults, indexes, topic-technology association validation, and updated the Topic deletion guard to use the singular `topicId`; updated schema/architecture/API/roadmap documentation and ADR-012.                                                     | Build, lint, type checks, formatting checks, and all 73 tests passed. Mongoose schema validation ran without a live MongoDB connection; database-backed reference existence and query behavior remain unverified and unimplemented. Human review remains required.                                                                                        |
| 2026-12-10 | AI assistant | Implemented Question list/detail/create/update/answer/archive/delete endpoints, server-side filters and pagination, answer-safe list projections, technology-topic validation, and normalized tag-name upserts; added service, repository, and HTTP route tests plus API/schema/decision documentation.                                             | Build, lint, type checks, formatting checks, and all 86 tests passed. Express route integration tests and repository/service tests passed without a live MongoDB instance; MongoDB-specific execution remains unverified. Human review remains required.                                                                                                  |
| 2026-12-10 | AI assistant | Implemented the Question bank dashboard with debounced title search, URL-synchronized filters/sorting/pagination, answer-safe question cards, metadata labels, active-library statistics, loading/error/empty states, and navigation to the existing add-question and practice placeholders; added API, URL parsing, and component rendering tests. | Web build, lint, type checks, and focused tests passed. Browser behavior was checked against the available local app where possible; no Question creation or practice behavior was added. Human review remains required.                                                                                                                                  |
| 2026-12-10 | AI assistant | Implemented Question create/edit/detail flows, confirmed archive/delete actions, answer editing, safe Markdown preview/rendering, and focused interaction tests; updated architecture, roadmap, decision, README, and agent guidance. | Root tests passed (101 tests across shared, web, and API), as did lint, type-check, production build, and format check. Browser/MongoDB manual verification was not performed; the web build reports an existing-sized >500 kB chunk warning. Human review remains required. |
| 2026-12-10 | AI assistant | Added practice-session shared contracts, Mongoose model/index, active-question count and randomized selection, session creation/resumption, reveal/attempt/progress/completion APIs, setup/session/summary screens, focused tests, ADRs, and database/API/architecture/roadmap documentation. | Root tests passed (119 tests across shared, web, and API), as did lint, type-check, production build, and format check. Live MongoDB and manual browser verification were not performed; the web build reports a >500 kB main-chunk warning. Import Center remains unfinished; human review remains required. |
| 2026-12-10 | AI assistant | Implemented browser-side Markdown/JSON import parsing, field validation, duplicate detection (including archived questions), selectable preview, explicit confirmation, sequential Question API writes, partial-failure summary, UI navigation, focused parser/UI tests, and import documentation/ADR updates. | Focused import parser, import UI, and Question API tests passed (7 tests), and the root type-check passed before final documentation changes. Full root tests, lint, type-check, build, format check, live MongoDB, and manual browser verification are not yet completed for this contribution; human review remains required. |
| 2026-12-11 | AI assistant | Added a persistent app-wide light/dark theme toggle, compact one-line confidence controls, and fixed practice navigation; updated theme-aware surfaces and answer rendering and added focused tests. | All 39 web tests, frontend lint, type-check, build, and formatting checks for modified files passed. Manual browser verification was not performed; the web build reports a >500 kB main-chunk warning. Human review remains required. |
| 2026-12-29 | AI assistant | Added password-protected private Question listing, API-only private marking, private filtering across normal Question/practice queries, environment-hash configuration, focused route coverage, and related API/database/decision documentation. | Automated validation is in progress; manual browser and live-MongoDB verification remain required. Human review remains required. |
