# API Specification

## Status

The Express infrastructure, health endpoint, shared Zod contracts, and Technology, Topic, Tag, Question, and practice-session endpoints are implemented. Practice setup/session/summary and metrics UI and the browser-side Markdown/JSON import workflow are also implemented. Import persists through the existing Question endpoint; it does not add a bulk API endpoint.

## Conventions

- Base path: `/api/v1`
- Content type: `application/json`
- IDs: MongoDB ObjectIds are validated as 24-character hexadecimal strings and serialized in lowercase.
- Successful JSON responses use `{ "success": true, "data": ... }`. List endpoints that use pagination follow the shared pagination contract below.
- Successful creation returns `201 Created`; successful deletion returns `204 No Content`.
- Dates are ISO-8601 UTC strings ending in `Z`; serialization uses millisecond precision as produced by `Date.prototype.toISOString()`.
- JSON field names use `camelCase`; MongoDB `_id` values are exposed as `id`, never `_id`.
- Do not expose MongoDB internals or stack traces in error responses.

The shared Zod schemas, inferred TypeScript types, and date/ObjectId utilities live in `packages/shared` and are consumed by both applications.

Example success envelope:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "uptimeSeconds": 120
  }
}
```

## Error response

All API errors should use this envelope:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [{ "path": "name", "message": "Required" }]
  }
}
```

`details` is optional and contains safe, field-level validation information. Status mapping:

| HTTP status | Code               | Meaning                                                  |
| ----------- | ------------------ | -------------------------------------------------------- |
| `400`       | `VALIDATION_ERROR` | Invalid body, query, parameter, or ObjectId              |
| `400`       | `BAD_REQUEST`      | Other invalid request data                               |
| `400`       | `INVALID_JSON`     | Malformed JSON request body                              |
| `401`       | `UNAUTHORIZED`     | Private password missing or incorrect                    |
| `404`       | `NOT_FOUND`        | Resource does not exist                                  |
| `409`       | `CONFLICT`         | Duplicate name/slug/tag or a protected deletion conflict |
| `500`       | `INTERNAL_ERROR`   | Unexpected server failure; no internal details exposed   |

These are the current API error codes in the shared contract. Frontend-only transport and invalid-response errors are not server API error codes.

## Shared pagination contract

The shared pagination schema accepts optional `page` and `pageSize` query parameters as positive integers (numbers or decimal strings). Missing values normalize to `page: 1` and `pageSize: 20`; `pageSize` is capped at `100`. Technology, Topic, and Tag listing use this contract.
Question listing uses its domain-specific `page` and `limit` parameters and returns the same total-count fields with `limit` in its pagination metadata.

Paginated success response:

```json
{
  "success": true,
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "totalItems": 0,
      "totalPages": 0
    }
  }
}
```

`totalPages` is zero when `totalItems` is zero. Pagination metadata and envelopes are defined once in `@developer-prep/shared`.

## Shared enums, IDs, and dates

- `ApiErrorCode` is the shared enum of server error codes listed above.
- `PracticeMode` remains an unused shared planning enum (`written | verbal`); it is not part of the current practice-session API and does not imply audio recording or speech recognition.
- `QuestionDifficulty`, `AnswerFormat`, and `QuestionStatus` are implemented for the Question data contract as `EASY | MEDIUM | HARD`, `MARKDOWN | PLAIN_TEXT`, and `ACTIVE | ARCHIVED`.
- Practice contracts include difficulty (`ALL | EASY | MEDIUM | HARD`), requested count (`"5" | "10" | "20" | "ALL"`), attempt status (`PENDING | ANSWERED | SKIPPED`), and self-assessed confidence (`L1 | L2 | L3 | L4`).
- `MongoObjectIdSchema` accepts exactly 24 hexadecimal characters, normalizes them to lowercase, and provides a branded TypeScript type.
- `IsoDateTimeSchema` validates UTC ISO date-time strings. `serializeDate(date)` serializes a JavaScript `Date` to the same contract. Convert database `Date` values explicitly when constructing API DTOs.

## Implemented endpoints

### Health

| Method | Path      | Purpose                                                             |
| ------ | --------- | ------------------------------------------------------------------- |
| `GET`  | `/health` | Process liveness check; the API listens only after MongoDB connects |

Example response:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "uptimeSeconds": 120
  }
}
```

The health handler reports process liveness, not ongoing database readiness.

### Technologies

| Method   | Path                | Purpose                                                         |
| -------- | ------------------- | --------------------------------------------------------------- |
| `GET`    | `/technologies`     | List all technologies, including inactive ones, with pagination |
| `POST`   | `/technologies`     | Create a technology                                             |
| `PATCH`  | `/technologies/:id` | Update a technology                                             |
| `DELETE` | `/technologies/:id` | Hard-delete a technology                                        |

List query parameters are `page` and `pageSize`, as defined above. The list includes both active and inactive records so inactive technologies can be reactivated. Results are ordered by name.

Create request:

```json
{ "name": "TypeScript", "description": "Typed JavaScript" }
```

Created resource:

```json
{
  "success": true,
  "data": {
    "id": "665000000000000000000001",
    "name": "TypeScript",
    "slug": "typescript",
    "description": "Typed JavaScript",
    "isActive": true,
    "createdAt": "2026-12-09T12:00:00.000Z",
    "updatedAt": "2026-12-09T12:00:00.000Z"
  }
}
```

`name` is required, trimmed, and must contain at least one letter or number; `description` is optional. The server generates `slug` from `name`; callers cannot set it. Names are unique case-insensitively, and slugs are unique. Name or slug conflicts return `409 CONFLICT`. New technologies are active by default.

Technology updates accept one or more of `name`, `description`, and `isActive`. An empty body and unknown fields are rejected. Changing `name` regenerates `slug`; changing `isActive` supports activation and deactivation.

```json
{ "isActive": false }
```

`PATCH` returns the updated technology in the standard success envelope. `DELETE` returns `204 No Content` with no body if no topics reference it. Otherwise it returns `409 CONFLICT`; delete or reassign its topics first.

### Topics

| Method   | Path          | Purpose                                                         |
| -------- | ------------- | --------------------------------------------------------------- |
| `GET`    | `/topics`     | List topics, optionally filtered by technology, with pagination |
| `POST`   | `/topics`     | Create a topic under a technology                               |
| `PATCH`  | `/topics/:id` | Update a topic                                                  |
| `DELETE` | `/topics/:id` | Hard-delete a topic when no question references it              |

List query parameters are optional `technologyId`, `page`, and `pageSize`. An invalid ObjectId or unknown query parameter returns `400`; filtering by a nonexistent technology returns `404`. The response includes inactive topics, ordered by technology and name.

Create request:

```json
{
  "technologyId": "665000000000000000000001",
  "name": "Event Loop",
  "description": "Tasks, microtasks, and scheduling"
}
```

The referenced technology must exist; inactive technologies are valid parents. `name` is required, trimmed, and must contain at least one letter or number. `description` is optional. The server generates `slug` from `name`; callers cannot set it. Names are unique case-insensitively within one technology, and slugs are unique within one technology. Duplicate names/slugs return `409 CONFLICT`; the same name can be used under a different technology. New topics are active by default.

Created resource:

```json
{
  "success": true,
  "data": {
    "id": "665000000000000000000002",
    "technologyId": "665000000000000000000001",
    "name": "Event Loop",
    "slug": "event-loop",
    "description": "Tasks, microtasks, and scheduling",
    "isActive": true,
    "createdAt": "2026-12-09T12:00:00.000Z",
    "updatedAt": "2026-12-09T12:00:00.000Z"
  }
}
```

Updates accept one or more of `technologyId`, `name`, `description`, and `isActive`. An empty body and unknown fields are rejected. Reassigning a topic validates the destination technology and uniqueness there. A name or parent change regenerates the slug. `PATCH` returns the updated topic in the standard success envelope.

`DELETE` returns `204 No Content` only when no question references the topic. If a question uses its ID in `topicId`, deletion returns `409 CONFLICT`; deactivate the topic with `PATCH { "isActive": false }` instead. No cascade or migration occurs.

### Tags

| Method   | Path        | Purpose                            |
| -------- | ----------- | ---------------------------------- |
| `GET`    | `/tags`     | List/search tags with pagination   |
| `POST`   | `/tags`     | Create a reusable tag              |
| `PATCH`  | `/tags/:id` | Rename a tag                       |
| `DELETE` | `/tags/:id` | Delete a tag not used by questions |

List query parameters are optional `search`, `page`, and `pageSize`. `search` matches the beginning of `normalizedName` after the same canonical normalization as tag names, making it suitable for autocomplete.

Create request:

```json
{ "name": "Production Debugging" }
```

Tag names are trimmed and retained as `name`. `normalizedName` is generated by Unicode NFKD normalization, lowercasing, removing combining marks, replacing runs of non-letter/non-number characters with hyphens, and trimming edge hyphens. The client cannot set `normalizedName`. For example, `PRODUCTION_debugging` normalizes to `production-debugging`. A unique MongoDB index enforces global uniqueness of the normalized value; a duplicate returns `409 CONFLICT`.

Created resource:

```json
{
  "success": true,
  "data": {
    "id": "665000000000000000000004",
    "name": "Production Debugging",
    "normalizedName": "production-debugging",
    "createdAt": "2026-12-10T00:00:00.000Z"
  }
}
```

`PATCH` accepts `{ "name": "Performance" }`, recomputes `normalizedName`, and returns the renamed tag. A duplicate normalized value returns `409 CONFLICT`. `DELETE` returns `204 No Content` only if no question references the tag ID in `tagIds`; otherwise it returns `409 CONFLICT`. No question references are detached and no cascade occurs.

## Implemented endpoints

### Questions

| Method   | Path                     | Purpose                                                         |
| -------- | ------------------------ | --------------------------------------------------------------- |
| `GET`    | `/questions`             | List active questions with server-side filtering and pagination |
| `GET`    | `/questions/:id`         | Get a question, including answer content                        |
| `POST`   | `/questions`             | Create a question                                               |
| `PATCH`  | `/questions/:id`         | Update question fields or reactivate an archived question       |
| `PATCH`  | `/questions/:id/answer`  | Replace a question's answer                                     |
| `PATCH`  | `/questions/:id/archive` | Archive a question                                              |
| `GET`    | `/questions/private`     | List private questions; requires `X-Private-Password`           |
| `GET`    | `/questions/:id/private` | Get a private question; requires `X-Private-Password`           |
| `PATCH`  | `/questions/:id/private` | Mark a question private; requires `X-Private-Password`          |
| `DELETE` | `/questions/:id`         | Hard-delete a question                                          |

Create request:

```json
{
  "title": "What is a TypeScript generic?",
  "technologyId": "665000000000000000000001",
  "topicId": "665000000000000000000002",
  "difficulty": "MEDIUM",
  "tagNames": ["architecture", "internals"],
  "answer": {
    "content": "A **generic** is a reusable type parameter.",
    "format": "MARKDOWN",
    "shortAnswer": "A reusable type parameter.",
    "mainPoints": "- Reuse a type-safe pattern\n- Preserve relationships between types",
    "memoryMap": "Generic -> type parameter -> reusable constraint"
  }
}
```

`title`, `technologyId`, `topicId`, and `difficulty` are required. Title is trimmed and cannot be empty. Difficulty accepts `EASY`, `MEDIUM`, or `HARD`. The topic and technology must exist, and the topic must belong to the selected technology; a mismatch returns `400 VALIDATION_ERROR`, while a missing reference returns `404 NOT_FOUND`. `tagNames` is optional and accepts up to 50 names. Each is normalized using the tag normalization rules, resolved to an existing tag or created if missing, and persisted in `tagIds`. Names that normalize identically are resolved once. `answer` is optional; when present, `content` is required but may be the empty string, and `format` defaults to `MARKDOWN` (`MARKDOWN` or `PLAIN_TEXT`). Optional `shortAnswer`, `mainPoints`, and `memoryMap` fields are stored separately as Markdown source; raw HTML is not rendered. New questions default to `ACTIVE`.

Create, detail, update, and answer-update responses use the standard success envelope and contain the full question, including answer content and any saved answer aids when present. Create returns `201 Created`; reads and updates return `200 OK`.

List filters:

| Query parameter           | Behavior                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `technologyId`, `topicId` | Filter by the selected references                                                          |
| `difficulty`              | `EASY`, `MEDIUM`, or `HARD`                                                                |
| `tagIds`                  | Comma-separated or repeated ObjectIds; match any selected tag                              |
| `answerStatus`            | `ANSWERED` when an answer object exists (even if content is empty), otherwise `UNANSWERED` |
| `search`                  | Case-insensitive literal substring search over title only; max 100 characters              |
| `includeArchived`         | Optional boolean; defaults to `false`, and `true` includes archived questions              |
| `sortBy`                  | `title`, `difficulty`, `createdAt`, or `updatedAt`; defaults to `updatedAt`                |
| `sortOrder`               | `asc` or `desc`; defaults to `desc`                                                        |
| `page`, `limit`           | Positive integers; defaults to `1` and `20`; `limit` is capped at `100`                    |

List results include active questions only by default. `includeArchived=true` includes archived questions as well; the Import Center uses this option to avoid missing duplicate candidates. The response pagination object uses `page`, `limit`, `totalItems`, and `totalPages`. Each list item includes `hasAnswer` and omits the answer object and its content. Detail requests return answer content and can retrieve archived questions.

Example list item:

```json
{
  "id": "665000000000000000000005",
  "title": "What is a TypeScript generic?",
  "technologyId": "665000000000000000000001",
  "topicId": "665000000000000000000002",
  "difficulty": "MEDIUM",
  "tagIds": ["665000000000000000000003"],
  "hasAnswer": true,
  "status": "ACTIVE",
  "createdAt": "2026-12-10T00:00:00.000Z",
  "updatedAt": "2026-12-10T00:00:00.000Z"
}
```

`PATCH /questions/:id` accepts one or more of `title`, `technologyId`, `topicId`, `difficulty`, `tagNames`, and `status`. An empty body and unknown fields are rejected. Supplying `tagNames` replaces the question's tag set; `[]` clears it. `status` may be set to `ACTIVE` to restore an archived question; archive transitions use the dedicated endpoint.

`PATCH /questions/:id/answer` accepts `{ "content": "...", "format": "MARKDOWN", "shortAnswer": "...", "mainPoints": "...", "memoryMap": "..." }`. `content` is required but may be empty; omitted `format` defaults to `MARKDOWN`. The optional answer-aid fields are independently stored Markdown source. Each answer update replaces the full answer object, so omitted aid fields are removed.

`PATCH /questions/:id/archive` accepts no request body and sets status to `ARCHIVED`; it returns the updated question in the success envelope. `DELETE /questions/:id` returns `204 No Content`. Missing question IDs return `404 NOT_FOUND`; malformed IDs or request values return `400 VALIDATION_ERROR`.

`PATCH /questions/:id/private` is the only endpoint that marks a question private and requires the `X-Private-Password` header. Normal question lists/details, practice selection, and the web Question bank exclude private questions. `GET /questions/private` and `GET /questions/:id/private` require the same header and are used by the password-protected `/private` screen.

```sh
curl -X PATCH http://localhost:4000/api/v1/questions/<question-id>/private \
  -H "X-Private-Password: <password>"
```

### Client-side question import

The Import Center is a web workflow, not an API endpoint. It accepts Markdown (`.md`), JSON (`.json`), or pasted Markdown/JSON content up to 5 MB. It parses and validates records in the browser, retains invalid records with validation errors, checks possible duplicates using normalized title plus technology/topic (including archived questions and duplicates in the current import), and leaves duplicate records unselected by default. Technology and topic names must resolve to existing records; tags may be created by normal Question creation.

Markdown record boundaries use `## Question: <title>`. Each record requires `Technology:`, `Topic:`, and `Difficulty:` metadata; optional `Tags:` is comma-separated. Optional `### Hint`, `### Short Answer`, `### Explanation`, `### Example`, and `### Key Takeaways` sections are combined into Markdown answer content.

JSON has the form `{ "questions": [{ "title": "...", "technology": "...", "topic": "...", "difficulty": "MEDIUM", "tags": [], "answer": { "content": "...", "format": "MARKDOWN", "shortAnswer": "...", "mainPoints": "...", "memoryMap": "..." } }] }`. Required fields are title, technology, topic, and difficulty. `tags` and `answer` are optional; answer content is a string and format is `MARKDOWN` or `PLAIN_TEXT` (default `MARKDOWN`). The three answer aids are optional Markdown source strings. Unknown fields are rejected.

No write occurs on upload or parse. Users select valid records and confirm before the client sequentially calls `POST /questions`; importing does not overwrite existing questions. The user can explicitly select a possible duplicate, in which case a second record is created after confirmation. Failures are reported per record, and successful earlier writes are not rolled back. CSV and XLSX are unsupported.

## Implemented endpoints

### Practice sessions

| Method  | Path                                                  | Purpose                                             |
| ------- | ----------------------------------------------------- | --------------------------------------------------- |
| `GET`   | `/practice-sessions`                                  | List in-progress sessions for resumption            |
| `GET`   | `/practice-sessions/metrics`                          | Get all-time practice totals and recent activity    |
| `GET`   | `/practice-sessions/eligible-count`                   | Count matching active questions for setup           |
| `GET`   | `/practice-sessions/flashcards/count`                 | Count matching active questions with a short answer |
| `GET`   | `/practice-sessions/flashcards`                       | Select a randomized flashcard deck                  |
| `POST`  | `/practice-sessions`                                  | Create a randomized session                         |
| `GET`   | `/practice-sessions/:id`                              | Get session progress and ordered question snapshots |
| `GET`   | `/practice-sessions/:id/questions/:questionId`        | Get one question without an unrevealed answer       |
| `POST`  | `/practice-sessions/:id/questions/:questionId/reveal` | Persist answer reveal and return saved answer       |
| `PATCH` | `/practice-sessions/:id/questions/:questionId`        | Record confidence or skip an attempt                |
| `PATCH` | `/practice-sessions/:id/progress`                     | Persist current question index                      |
| `POST`  | `/practice-sessions/:id/complete`                     | Complete a session and return its summary           |
| `GET`   | `/practice-sessions/:id/summary`                      | Retrieve a completed session summary                |

`GET /practice-sessions/eligible-count` accepts optional comma-separated `topicIds` and `difficulty`; omitted/empty topics mean All Topics and omitted difficulty means `ALL`. It returns `{ "success": true, "data": { "count": 8 } }`. Only active questions are counted.

`GET /practice-sessions/flashcards/count` accepts the same filters and counts active questions with a nonblank saved `shortAnswer`. `GET /practice-sessions/flashcards` also accepts `questionCount` (`"5"`, `"10"`, `"20"`, or `"ALL"`) and returns a random deck containing only question IDs and titles; answer content is fetched by the frontend only after the user flips a card. Flashcard decks are not practice sessions and do not contribute to practice metrics. A fixed count that is no longer available returns `400 VALIDATION_ERROR`.

`GET /practice-sessions/metrics` returns all-time `totalSessions`, `completedSessions`, `inProgressSessions`, `totalQuestions`, `answeredQuestions`, `skippedQuestions`, `pendingQuestions`, and `confidenceDistribution` values, plus `recentActivity` with seven UTC dates and session-start counts (including zero-activity days). Repeated questions in different sessions count as separate attempts. Confidence is self-assessed, not an automatic grade.

Create request:

```json
{
  "topicIds": ["665000000000000000000002"],
  "difficulty": "MEDIUM",
  "questionCount": "5"
}
```

`topicIds` may be an empty array for All Topics. Every selected topic must exist. `difficulty` defaults to `ALL`; `questionCount` defaults to `"10"` and accepts `"5"`, `"10"`, `"20"`, or `"ALL"`. The server filters to active questions and does not require an answer. It selects and randomizes the matching question snapshots once, then persists their order and the initial `currentQuestionIndex: 0`. Question IDs are unique within a session. The response includes snapshots and attempt state but never answer content.

Created session response:

```json
{
  "success": true,
  "data": {
    "id": "665000000000000000000010",
    "status": "IN_PROGRESS",
    "topicIds": ["665000000000000000000002"],
    "difficulty": "MEDIUM",
    "questionCount": "5",
    "currentQuestionIndex": 0,
    "questions": [
      {
        "questionId": "665000000000000000000005",
        "title": "What is a closure?",
        "technologyId": "665000000000000000000001",
        "topicId": "665000000000000000000002",
        "difficulty": "MEDIUM",
        "tagIds": [],
        "status": "PENDING"
      },
      {
        "questionId": "665000000000000000000006",
        "title": "How does lexical scope work?",
        "technologyId": "665000000000000000000001",
        "topicId": "665000000000000000000002",
        "difficulty": "MEDIUM",
        "tagIds": [],
        "status": "PENDING"
      },
      {
        "questionId": "665000000000000000000007",
        "title": "Explain closure use cases.",
        "technologyId": "665000000000000000000001",
        "topicId": "665000000000000000000002",
        "difficulty": "MEDIUM",
        "tagIds": [],
        "status": "PENDING"
      },
      {
        "questionId": "665000000000000000000008",
        "title": "What is a closure's lifetime?",
        "technologyId": "665000000000000000000001",
        "topicId": "665000000000000000000002",
        "difficulty": "MEDIUM",
        "tagIds": [],
        "status": "PENDING"
      },
      {
        "questionId": "665000000000000000000009",
        "title": "How does a closure retain a binding?",
        "technologyId": "665000000000000000000001",
        "topicId": "665000000000000000000002",
        "difficulty": "MEDIUM",
        "tagIds": [],
        "status": "PENDING"
      }
    ],
    "createdAt": "2026-12-10T00:00:00.000Z",
    "updatedAt": "2026-12-10T00:00:00.000Z"
  }
}
```

A fixed count that exceeds the number of matching active questions returns `400 VALIDATION_ERROR`; no matching questions returns `400 BAD_REQUEST`. The setup UI should use the count endpoint to disable unavailable fixed counts, and the create endpoint rechecks eligibility.

`GET /practice-sessions` returns only `IN_PROGRESS` sessions. `GET /:id` resumes persisted progress. `GET /:id/questions/:questionId` returns current question metadata and attempt state but does not include answer content or answer aids until the reveal route has been called. It falls back to the session's question snapshot if the source question no longer exists. Reveal persists `revealedAt`; if the source question has no saved answer, the response omits `answer`. Question and answer edits made in practice mode update the saved question globally; edits to metadata are reflected in the active question, while session summaries continue to use their persisted snapshots. Flashcard confidence selections are temporary for the open deck and are not included in practice-session metrics.

Attempt updates accept exactly one of:

```json
{ "confidence": "L2" }
```

Selecting confidence marks the attempt `ANSWERED`. Alternatively, `{ "status": "SKIPPED" }` marks it skipped and clears confidence. Other attempts stay `PENDING`; one embedded attempt is stored for each selected question. Confidence is self-assessed and does not grade the answer.

Progress updates accept `{ "currentQuestionIndex": 2 }`; the index must be within the session's question order. Completing a session is allowed even with pending or skipped questions. The frontend is responsible for confirmation before completing an unfinished session. Completion returns and persists a summary with total, answered, skipped, pending, reveals, confidence counts, question-wise attempt details, and revision items (answered L1/L2). `GET /:id/summary` works after completion; completion is idempotent.

Summary response data:

```json
{
  "sessionId": "665000000000000000000010",
  "totalQuestions": 1,
  "answeredQuestions": 1,
  "skippedQuestions": 0,
  "pendingQuestions": 0,
  "answersRevealed": 1,
  "confidenceDistribution": { "L1": 1, "L2": 0, "L3": 0, "L4": 0 },
  "questions": [
    {
      "questionId": "665000000000000000000005",
      "title": "What is a closure?",
      "technologyId": "665000000000000000000001",
      "topicId": "665000000000000000000002",
      "difficulty": "MEDIUM",
      "tagIds": [],
      "status": "ANSWERED",
      "confidence": "L1",
      "revealedAt": "2026-12-10T00:00:00.000Z"
    }
  ],
  "questionsToReview": [
    {
      "questionId": "665000000000000000000005",
      "title": "What is a closure?",
      "technologyId": "665000000000000000000001",
      "topicId": "665000000000000000000002",
      "difficulty": "MEDIUM",
      "tagIds": [],
      "status": "ANSWERED",
      "confidence": "L1",
      "revealedAt": "2026-12-10T00:00:00.000Z"
    }
  ]
}
```

All session writes except completion require an in-progress session. Invalid session/question IDs return `400`; missing resources return `404`; updates after completion or a race that prevents the requested operation return `409 CONFLICT`. The practice setup, session, and summary screens consume these APIs.

## General validation rules

- Validate all path IDs as ObjectIds and return `400` for malformed IDs.
- Validate request bodies with Zod before domain operations.
- Reject unknown fields unless an explicit compatibility policy is adopted.
- Trim required text fields and reject empty results.
- Validate referenced records and return `404` when a required resource does not exist.
- Apply consistent error mapping and never return stack traces or credentials.

## Contract maintenance

Update this specification, shared Zod schemas, and API tests together when implementing or changing an endpoint. Clearly mark any contract item that remains proposed until confirmed.
