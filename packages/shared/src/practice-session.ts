import { z } from 'zod'
import { apiSuccessResponseSchema } from './api-contracts.ts'
import { QuestionDifficultySchema } from './enums.ts'
import { QuestionAnswerSchema } from './question.ts'
import { IsoDateTimeSchema, MongoObjectIdSchema } from './scalars.ts'

export const PracticeSessionStatusSchema = z.enum(['IN_PROGRESS', 'COMPLETED'])
export type PracticeSessionStatus = z.infer<typeof PracticeSessionStatusSchema>

export const PracticeAttemptStatusSchema = z.enum([
  'PENDING',
  'ANSWERED',
  'SKIPPED',
])
export type PracticeAttemptStatus = z.infer<typeof PracticeAttemptStatusSchema>

export const PracticeConfidenceSchema = z.enum(['L1', 'L2', 'L3', 'L4'])
export type PracticeConfidence = z.infer<typeof PracticeConfidenceSchema>

export const PracticeDifficultySchema = z.enum([
  'ALL',
  ...QuestionDifficultySchema.options,
])
export type PracticeDifficulty = z.infer<typeof PracticeDifficultySchema>

export const PracticeQuestionCountSchema = z.enum(['5', '10', '20', 'ALL'])
export type PracticeQuestionCount = z.infer<typeof PracticeQuestionCountSchema>

export const PracticeTopicIdsSchema = z
  .array(MongoObjectIdSchema)
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: 'Topic selections must not contain duplicates.',
  })

export const CreatePracticeSessionInputSchema = z
  .object({
    topicIds: PracticeTopicIdsSchema.default([]),
    difficulty: PracticeDifficultySchema.default('ALL'),
    questionCount: PracticeQuestionCountSchema.default('10'),
  })
  .strict()
export type CreatePracticeSessionInput = z.output<
  typeof CreatePracticeSessionInputSchema
>

export const PracticeSessionQuestionSchema = z
  .object({
    questionId: MongoObjectIdSchema,
    title: z.string(),
    technologyId: MongoObjectIdSchema,
    topicId: MongoObjectIdSchema,
    difficulty: QuestionDifficultySchema,
    tagIds: z.array(MongoObjectIdSchema),
    status: PracticeAttemptStatusSchema,
    confidence: PracticeConfidenceSchema.optional(),
    revealedAt: IsoDateTimeSchema.optional(),
  })
  .strict()
  .superRefine((question, context) => {
    if (question.status === 'ANSWERED' && question.confidence === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['confidence'],
        message: 'Answered practice questions require a confidence rating.',
      })
    }
    if (question.status !== 'ANSWERED' && question.confidence !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['confidence'],
        message: 'Only answered practice questions can have confidence.',
      })
    }
  })
export type PracticeSessionQuestion = z.infer<
  typeof PracticeSessionQuestionSchema
>

export const PracticeSessionSchema = z
  .object({
    id: MongoObjectIdSchema,
    status: PracticeSessionStatusSchema,
    topicIds: PracticeTopicIdsSchema,
    difficulty: PracticeDifficultySchema,
    questionCount: PracticeQuestionCountSchema,
    currentQuestionIndex: z.number().int().nonnegative(),
    questions: z.array(PracticeSessionQuestionSchema).min(1),
    createdAt: IsoDateTimeSchema,
    updatedAt: IsoDateTimeSchema,
    completedAt: IsoDateTimeSchema.optional(),
  })
  .strict()
  .superRefine((session, context) => {
    const ids = session.questions.map((question) => question.questionId)
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: 'custom',
        path: ['questions'],
        message: 'A question can appear only once in a practice session.',
      })
    }
    if (session.currentQuestionIndex >= session.questions.length) {
      context.addIssue({
        code: 'custom',
        path: ['currentQuestionIndex'],
        message: 'The current question index is outside this session.',
      })
    }
  })
export type PracticeSession = z.infer<typeof PracticeSessionSchema>

export const PracticeSessionListItemSchema = z
  .object({
    id: MongoObjectIdSchema,
    status: PracticeSessionStatusSchema,
    currentQuestionIndex: z.number().int().nonnegative(),
    totalQuestions: z.number().int().positive(),
    createdAt: IsoDateTimeSchema,
    updatedAt: IsoDateTimeSchema,
  })
  .strict()
export type PracticeSessionListItem = z.infer<
  typeof PracticeSessionListItemSchema
>

export const PracticeQuestionSchema = z
  .object({
    questionId: MongoObjectIdSchema,
    title: z.string(),
    technologyId: MongoObjectIdSchema,
    topicId: MongoObjectIdSchema,
    difficulty: QuestionDifficultySchema,
    tagIds: z.array(MongoObjectIdSchema),
    status: PracticeAttemptStatusSchema,
    confidence: PracticeConfidenceSchema.optional(),
    revealedAt: IsoDateTimeSchema.optional(),
    answer: QuestionAnswerSchema.optional(),
  })
  .strict()
export type PracticeQuestion = z.infer<typeof PracticeQuestionSchema>

export const PracticeConfidenceDistributionSchema = z
  .object({
    L1: z.number().int().nonnegative(),
    L2: z.number().int().nonnegative(),
    L3: z.number().int().nonnegative(),
    L4: z.number().int().nonnegative(),
  })
  .strict()

export const PracticeMetricsActivityDaySchema = z
  .object({
    date: z.iso.date(),
    sessionsStarted: z.number().int().nonnegative(),
  })
  .strict()

export const PracticeMetricsSchema = z
  .object({
    totalSessions: z.number().int().nonnegative(),
    completedSessions: z.number().int().nonnegative(),
    inProgressSessions: z.number().int().nonnegative(),
    totalQuestions: z.number().int().nonnegative(),
    answeredQuestions: z.number().int().nonnegative(),
    skippedQuestions: z.number().int().nonnegative(),
    pendingQuestions: z.number().int().nonnegative(),
    confidenceDistribution: PracticeConfidenceDistributionSchema,
    recentActivity: z.array(PracticeMetricsActivityDaySchema).length(7),
  })
  .strict()
export type PracticeMetrics = z.infer<typeof PracticeMetricsSchema>

export const PracticeSessionSummarySchema = z
  .object({
    sessionId: MongoObjectIdSchema,
    totalQuestions: z.number().int().positive(),
    answeredQuestions: z.number().int().nonnegative(),
    skippedQuestions: z.number().int().nonnegative(),
    pendingQuestions: z.number().int().nonnegative(),
    answersRevealed: z.number().int().nonnegative(),
    confidenceDistribution: PracticeConfidenceDistributionSchema,
    questions: z.array(PracticeSessionQuestionSchema),
    questionsToReview: z.array(PracticeSessionQuestionSchema),
  })
  .strict()
export type PracticeSessionSummary = z.infer<
  typeof PracticeSessionSummarySchema
>

export const PracticeSessionIdParamsSchema = z
  .object({ id: MongoObjectIdSchema })
  .strict()

const PracticeTopicIdsQuerySchema = z.preprocess((value) => {
  if (typeof value === 'string') return value === '' ? [] : value.split(',')
  return value
}, PracticeTopicIdsSchema.default([]))

export const PracticeEligibleQuestionCountQuerySchema = z
  .object({
    topicIds: PracticeTopicIdsQuerySchema,
    difficulty: PracticeDifficultySchema.default('ALL'),
  })
  .strict()
export type PracticeEligibleQuestionCountQuery = z.output<
  typeof PracticeEligibleQuestionCountQuerySchema
>

export const PracticeEligibleQuestionCountSchema = z
  .object({ count: z.number().int().nonnegative() })
  .strict()

export const PracticeFlashcardSchema = z
  .object({
    questionId: MongoObjectIdSchema,
    title: z.string(),
  })
  .strict()
export type PracticeFlashcard = z.infer<typeof PracticeFlashcardSchema>

export const PracticeFlashcardDeckSchema = z
  .array(PracticeFlashcardSchema)
  .min(1)

export const PracticeFlashcardDeckQuerySchema =
  PracticeEligibleQuestionCountQuerySchema.extend({
    questionCount: PracticeQuestionCountSchema.default('10'),
  }).strict()
export type PracticeFlashcardDeckQuery = z.output<
  typeof PracticeFlashcardDeckQuerySchema
>

export const PracticeSessionQuestionParamsSchema = z
  .object({
    id: MongoObjectIdSchema,
    questionId: MongoObjectIdSchema,
  })
  .strict()

export const UpdatePracticeAttemptInputSchema = z.union([
  z.object({ confidence: PracticeConfidenceSchema }).strict(),
  z.object({ status: z.literal('SKIPPED') }).strict(),
])
export type UpdatePracticeAttemptInput = z.infer<
  typeof UpdatePracticeAttemptInputSchema
>

export const UpdatePracticeProgressInputSchema = z
  .object({ currentQuestionIndex: z.number().int().nonnegative() })
  .strict()

export const EmptyPracticeSessionInputSchema = z.object({}).strict()

export const PracticeSessionResponseSchema = apiSuccessResponseSchema(
  PracticeSessionSchema,
)
export const PracticeQuestionResponseSchema = apiSuccessResponseSchema(
  PracticeQuestionSchema,
)
export const PracticeSessionSummaryResponseSchema = apiSuccessResponseSchema(
  PracticeSessionSummarySchema,
)
export const PracticeMetricsResponseSchema = apiSuccessResponseSchema(
  PracticeMetricsSchema,
)
export const PracticeEligibleQuestionCountResponseSchema =
  apiSuccessResponseSchema(PracticeEligibleQuestionCountSchema)
