# Coding Standards

## Status

These standards apply to the implemented frontend and API infrastructure. Workspace-wide test, lint, formatting, build, and type-check commands are configured at the root.

## TypeScript conventions

- Enable strict TypeScript checking for frontend, API, and shared packages.
- Prefer explicit domain and API types; infer types from Zod schemas where that keeps runtime validation and static types aligned.
- Avoid `any`, non-null assertions, and type casts unless justified and narrowly scoped.
- Keep shared contracts runtime-neutral. Do not import Node-only or Mongoose code into the browser package.
- Define shared API schemas in `packages/shared` with Zod and infer TypeScript types from those schemas where practical. Do not redeclare shared envelopes or validation rules in an app.
- Represent MongoDB IDs on the wire as validated 24-character hexadecimal strings; never expose BSON/Mongoose objects or `_id` fields.
- Represent API dates as ISO-8601 UTC strings ending in `Z`; explicitly serialize `Date` values with the shared date utility.
- Represent expected failures explicitly; do not hide errors behind `undefined`, empty values, or broad catches.

## React conventions

- Use function components and hooks.
- Keep UI code organized by feature; promote components to shared UI only when reuse is real.
- Use React Router for navigation and TanStack Query for server state.
- Keep local interaction/form state local unless it is genuinely shared.
- Handle loading, empty, success, and error states for asynchronous UI.
- Use semantic HTML, keyboard-accessible controls, visible focus, and appropriate labels.
- Keep Markdown source separate from rendered output and render it safely.

## Express conventions

- Keep route definitions thin and group them by domain.
- Parse and validate request parameters, query strings, and bodies at the boundary with Zod.
- Keep domain rules in services rather than duplicating them in route handlers.
- Use centralized error middleware with stable public error codes and safe messages.
- Do not expose stack traces, database errors, credentials, or internal implementation details to clients.
- Keep Mongoose models and database access on the server.
- Make asynchronous errors reach the centralized handler; do not silently swallow rejected promises.

## Error handling

- Distinguish expected validation, not-found, conflict, and unexpected errors.
- Return the common error envelope defined in [API_SPECIFICATION.md](./API_SPECIFICATION.md).
- Log unexpected server failures with enough context to diagnose them, without logging secrets or unnecessary personal data.
- Avoid broad catch blocks. If a catch is required to add context or translate an error, preserve the original cause and rethrow/map it explicitly.
- On the frontend, surface actionable errors and do not present failed operations as successful.

## Naming conventions

- Use `PascalCase` for React components, TypeScript types, and classes.
- Use `camelCase` for variables, functions, object properties, and methods.
- Use `kebab-case` for filenames unless an established framework convention requires otherwise.
- Use `UPPER_SNAKE_CASE` for true module-level constants where appropriate; avoid turning ordinary values into constants solely by naming.
- Use plural resource names in REST paths and consistent domain terms across UI, API, schemas, and database fields.
- Use `camelCase` for JSON fields, `id` for serialized identifiers, and `page`/`pageSize` for pagination query and response fields.

## Testing conventions

- Put tests near the code they cover or in a clearly named test directory, following Vitest conventions.
- Write focused tests for observable behavior, edge cases, validation, and regressions.
- Test API success and error contracts, including malformed input and missing references.
- Use isolated test data and a controlled test database for persistence tests.
- Mock external boundaries, not the domain logic under test.
- Do not weaken assertions or skip failing tests merely to obtain a passing suite.
- Run and report the relevant tests and type checks; add broader checks when changes cross module boundaries.

## Formatting and dependencies

- Use the formatter and linter configured by the project once selected; do not introduce conflicting style tools.
- Keep dependency additions minimal and update the manifest and lockfile together.
- Prefer existing project utilities and established patterns over duplicate abstractions.
