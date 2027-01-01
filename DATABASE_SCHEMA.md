# Database Schema

## Status and conventions

The `technologies`, `topics`, `tags`, `questions`, and `practiceSessions` collections and their Mongoose models/indexes are implemented. Question and practice-session CRUD/workflow behavior is implemented in the API; practice UI and browser-side question import use these existing collections and APIs without introducing another collection.

- Use MongoDB ObjectIds for `_id` and references.
- Use Mongoose timestamps (`createdAt`, `updatedAt`) for mutable records.
- Store domain relationships as references. Practice sessions also embed question metadata snapshots so order and summary labels remain stable.
- All fields are required unless marked optional.
- Mongoose validation and indexes are implemented for technologies, topics, tags, questions, and practice sessions; API inputs must additionally be validated with Zod.
- No user/owner field is specified because the initial product ownership/authentication model is unresolved.

## Collections

### `technologies` (implemented)

| Field         | Type     | Rules                                     |
| ------------- | -------- | ----------------------------------------- |
| `_id`         | ObjectId | MongoDB primary key                       |
| `name`        | string   | Required, trimmed, non-empty              |
| `slug`        | string   | Required, generated from the name, unique |
| `description` | string   | Optional                                  |
| `isActive`    | boolean  | Required; defaults to `true`              |
| `createdAt`   | Date     | Timestamp                                 |
| `updatedAt`   | Date     | Timestamp                                 |

Names are trimmed and unique case-insensitively using an `en` collation with strength 2. Slugs are generated using Unicode NFKD normalization, lowercasing, combining-mark removal, and hyphen separators for non-letter/non-number runs. A name change regenerates the slug. Both unique constraints are backed by MongoDB indexes.

Technology deletion is a hard delete only when no topics reference it. Otherwise the API returns `409 CONFLICT`; topics must be deleted or reassigned first.

### `topics` (implemented)

| Field          | Type                                 | Rules                                                                         |
| -------------- | ------------------------------------ | ----------------------------------------------------------------------------- |
| `_id`          | ObjectId                             | MongoDB primary key                                                           |
| `technologyId` | ObjectId reference to `technologies` | Required                                                                      |
| `name`         | string                               | Required, trimmed, non-empty; unique case-insensitively within `technologyId` |
| `slug`         | string                               | Required, generated from the name, unique within `technologyId`               |
| `description`  | string                               | Optional                                                                      |
| `isActive`     | boolean                              | Required; defaults to `true`                                                  |
| `createdAt`    | Date                                 | Timestamp                                                                     |
| `updatedAt`    | Date                                 | Timestamp                                                                     |

Each topic belongs to exactly one existing technology. Reassigning a topic through `PATCH` validates the destination and its scoped name/slug uniqueness. Inactive topics retain their uniqueness reservation. Topic deletion is a hard delete only when no question references its ID in `questions.topicId`; otherwise the API returns `409 CONFLICT`, and the topic can be deactivated instead.

### `tags` (implemented)

| Field            | Type     | Rules                                      |
| ---------------- | -------- | ------------------------------------------ |
| `_id`            | ObjectId | MongoDB primary key                        |
| `name`           | string   | Required, trimmed, non-empty; display form |
| `normalizedName` | string   | Required; Unicode kebab-case; unique       |
| `createdAt`      | Date     | Timestamp                                  |

Tags are globally reusable within the current single-user application. Normalize by trimming, Unicode NFKD normalization, lowercasing, removing combining marks, and replacing every run of whitespace or punctuation with a hyphen; trim leading/trailing hyphens. Preserve the trimmed user-entered name in `name`. Thus capitalization and punctuation variants that produce the same canonical value conflict. The unique `normalizedName` index protects against concurrent duplicate creates/renames. Tags have no `updatedAt` field.

Tag deletion is a hard delete only when no question uses the tag's ID in `questions.tagIds`; otherwise the API returns `409 CONFLICT`. Renaming changes both `name` and `normalizedName`. The collection has no `updatedAt` or Mongoose version field.

### `questions`

**Implemented, including model, validation, CRUD, and query handlers.**

| Field                | Type                                  | Rules                                                                          |
| -------------------- | ------------------------------------- | ------------------------------------------------------------------------------ |
| `_id`                | ObjectId                              | MongoDB primary key                                                            |
| `title`              | string                                | Required, trimmed, non-empty                                                   |
| `technologyId`       | ObjectId reference to `technologies`  | Required                                                                       |
| `topicId`            | ObjectId reference to `topics`        | Required; must belong to `technologyId`                                        |
| `difficulty`         | string enum: `EASY`, `MEDIUM`, `HARD` | Required                                                                       |
| `tagIds`             | ObjectId[] references to `tags`       | Optional on create; defaults to an empty array; supports multiple tags         |
| `answer`             | subdocument                           | Optional                                                                       |
| `answer.content`     | string                                | Required when `answer` exists; empty string is valid                           |
| `answer.format`      | string enum: `MARKDOWN`, `PLAIN_TEXT` | Defaults to `MARKDOWN` when `answer` exists                                    |
| `answer.shortAnswer` | string                                | Optional Markdown source for a concise answer                                  |
| `answer.mainPoints`  | string                                | Optional Markdown source for key points                                        |
| `answer.memoryMap`   | string                                | Optional Markdown source for a text-based memory map                           |
| `status`             | string enum: `ACTIVE`, `ARCHIVED`     | Defaults to `ACTIVE`; normal dashboard queries must exclude archived questions |
| `isPrivate`          | boolean                               | Defaults to `false`; private questions are excluded from normal list/detail/practice queries |
| `createdAt`          | Date                                  | Timestamp                                                                      |
| `updatedAt`          | Date                                  | Timestamp                                                                      |

Answers and their optional aids are stored as source text, not rendered HTML. A question belongs to exactly one topic, and the Question service verifies that topic belongs to the selected technology. Question writes accept `tagNames`; names are normalized and resolved to existing or newly created tag documents, with resulting IDs persisted in `tagIds`. Question list queries include only `ACTIVE` records, match any selected `tagIds`, search title case-insensitively, and filter `answerStatus` by answer-object presence. List DTOs contain `hasAnswer` without answer content; detail and write DTOs include the answer.

### `practiceSessions` (implemented)

| Field                          | Type                                    | Rules                                                                                                  |
| ------------------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `_id`                          | ObjectId                                | MongoDB primary key                                                                                    |
| `status`                       | string enum: `IN_PROGRESS`, `COMPLETED` | Required; new sessions default to `IN_PROGRESS`                                                        |
| `topicIds`                     | ObjectId[] references to `topics`       | Required; empty array means all topics; selected IDs must exist                                        |
| `difficulty`                   | string enum: `ALL`, `EASY`, `MEDIUM`, `HARD` | Required; defaults to `ALL`                                                                         |
| `questionCount`                | string enum: `5`, `10`, `20`, `ALL`      | Required; records the requested count                                                                  |
| `currentQuestionIndex`         | number                                  | Required non-negative index; defaults to `0`                                                           |
| `questions`                    | embedded subdocuments[]                 | Required, non-empty, unique question IDs; randomized once and stored in session order                   |
| `questions[].questionId`       | ObjectId reference to `questions`        | Required                                                                                            |
| `questions[].title`             | string                                  | Required snapshot                                                                                      |
| `questions[].technologyId`      | ObjectId                                | Required snapshot/reference                                                                            |
| `questions[].topicId`           | ObjectId                                | Required snapshot/reference                                                                            |
| `questions[].difficulty`        | string enum: `EASY`, `MEDIUM`, `HARD`   | Required snapshot                                                                                      |
| `questions[].tagIds`            | ObjectId[]                              | Required snapshot; defaults to an empty array                                                         |
| `questions[].status`             | string enum: `PENDING`, `ANSWERED`, `SKIPPED` | Required; defaults to `PENDING`; confidence selection sets `ANSWERED`                              |
| `questions[].confidence`         | string enum: `L1`, `L2`, `L3`, `L4`     | Present only for `ANSWERED` attempts                                                                   |
| `questions[].revealedAt`         | Date                                    | Optional; set when the saved answer is explicitly revealed                                             |
| `completedAt`                  | Date                                    | Optional; set when completed                                                                           |
| `createdAt`                    | Date                                    | Timestamp                                                                                              |
| `updatedAt`                    | Date                                    | Timestamp                                                                                              |

Sessions select only active questions, including questions with no answer. Fixed counts are rejected if too few questions match; `ALL` selects every match, and zero-match sessions are rejected. Answer content is not copied into a session. Summary revision items are answered attempts rated L1 or L2. Completed session history is retained; question metadata snapshots preserve summaries if the source question is later deleted.

## Relationships

```text
Technology 1 ─── * Topic
Technology 1 ─── * Question   (question.technologyId)
Topic      1 ─── * Question   (question.topicId)
Tag        * ─── * Question   (question.tagIds)
Question   * ─── * PracticeSession (embedded question references/snapshots)
```

The many-to-many tag link is stored as an ObjectId array on `questions`. Technology and topic links are single ObjectId references. There are no inverse arrays in this proposal.

## Indexes

### Implemented

| Collection     | Index                                                                                 | Purpose                                                            |
| -------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `technologies` | `{ name: 1 }`, unique with `{ locale: "en", strength: 2 }` collation                  | Prevent case-insensitive duplicate names                           |
| `technologies` | `{ slug: 1 }`, unique                                                                 | Prevent duplicate slugs                                            |
| `topics`       | `{ technologyId: 1, name: 1 }`, unique with `{ locale: "en", strength: 2 }` collation | Prevent case-insensitive duplicate topic names within a technology |
| `topics`       | `{ technologyId: 1, slug: 1 }`, unique                                                | Prevent duplicate topic slugs within a technology                  |
| `tags`         | `{ normalizedName: 1 }`, unique                                                       | Prevent duplicate tags after Unicode kebab-case normalization      |
| `questions`    | `{ status: 1, updatedAt: -1 }`                                                        | Load active questions in dashboard recency order                   |
| `questions`    | `{ technologyId: 1, topicId: 1 }`                                                     | Filter questions by technology and topic                           |
| `questions`    | `{ tagIds: 1 }`                                                                       | Filter questions by tag                                            |

### Implemented

| Collection         | Index                          | Purpose                                          |
| ------------------ | ------------------------------ | ------------------------------------------------ |
| `practiceSessions` | `{ status: 1, updatedAt: -1 }` | List resumable sessions by recent activity       |

Technology, Topic, Tag, and practice decisions are recorded in [DECISIONS.md](./DECISIONS.md). MongoDB automatically creates the `_id` index.

## Validation and deletion rules

- Trim required names and question titles; reject empty values after trimming.
- Enforce reference existence and reject malformed ObjectIds at the API boundary. Topic creation and reassignment require an existing technology. Invalid ObjectIds return `400`; missing referenced technologies return `404`.
- A practice session contains at least one active question, has no repeated question IDs, and stores its randomized order at creation.
- A fixed question count must be satisfiable; the `ALL` option selects every matching active question. The API rechecks this rule when creating a session.
- Confidence is self-assessed; selecting L1–L4 makes the attempt answered. Only answered attempts may include confidence. Skipping clears confidence; unanswered attempts remain pending.
- Answer content is returned only after the explicit reveal endpoint records `revealedAt`. The session stores answer-free question snapshots.
- Session completion is allowed with pending/skipped attempts; the frontend must confirm before completing an unfinished session.
- Technology hard deletion is rejected while any topic references it; topic and tag hard deletion is rejected while any question references them. No cascade or migration is performed.
- Tag names are normalized before persistence; malformed ObjectIds are rejected by the tag route schema, and duplicate normalized values return `409 CONFLICT`.
- Question-reference protection uses `questions.topicId` and `questions.tagIds`. The Topic and Tag deletion guards check these fields. The Question service validates the technology and topic exist and that the topic belongs to the technology; each tag name is resolved atomically through the unique normalized-name index. Use transactions or another concurrency-safe policy if concurrent relationship writes become supported.
- Question status defaults to `ACTIVE`; normal dashboard queries must explicitly filter to active records so archived questions are excluded.
- Technology, Topic, and Tag name/slug uniqueness rules are recorded in [DECISIONS.md](./DECISIONS.md).
- Configure and verify indexes through Mongoose migrations/startup policy before relying on them.
