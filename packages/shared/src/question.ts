import { z } from 'zod'
import { apiSuccessResponseSchema } from './api-contracts.ts'
import {
  AnswerFormatSchema,
  QuestionDifficultySchema,
  QuestionStatusSchema,
} from './enums.ts'
import { IsoDateTimeSchema, MongoObjectIdSchema } from './scalars.ts'
import { ResourceNameSchema } from './technology.ts'

export const QuestionTitleSchema = z
  .string()
  .trim()
  .min(1, 'Title is required.')

export const QuestionAnswerSchema = z
  .object({
    content: z.string(),
    format: AnswerFormatSchema,
    shortAnswer: z.string().optional(),
    mainPoints: z.string().optional(),
    memoryMap: z.string().optional(),
  })
  .strict()

export type QuestionAnswer = z.infer<typeof QuestionAnswerSchema>

export const QuestionAnswerInputSchema = z
  .object({
    content: z.string(),
    format: AnswerFormatSchema.default('MARKDOWN'),
    shortAnswer: z.string().optional(),
    mainPoints: z.string().optional(),
    memoryMap: z.string().optional(),
  })
  .strict()

export type QuestionAnswerInput = z.output<typeof QuestionAnswerInputSchema>

const QuestionFieldsSchema = z.object({
  id: MongoObjectIdSchema,
  title: QuestionTitleSchema,
  technologyId: MongoObjectIdSchema,
  topicId: MongoObjectIdSchema,
  difficulty: QuestionDifficultySchema,
  tagIds: z.array(MongoObjectIdSchema),
  status: QuestionStatusSchema,
  isCompleted: z.boolean().default(false),
  isPrivate: z.boolean().optional(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
})

export const QuestionSchema = QuestionFieldsSchema.extend({
  answer: QuestionAnswerSchema.optional(),
})

export type Question = z.infer<typeof QuestionSchema>

export const QuestionListItemSchema = QuestionFieldsSchema.extend({
  hasAnswer: z.boolean(),
}).strict()

export type QuestionListItem = z.infer<typeof QuestionListItemSchema>

export const CreateQuestionInputSchema = z
  .object({
    title: QuestionTitleSchema,
    technologyId: MongoObjectIdSchema,
    topicId: MongoObjectIdSchema,
    difficulty: QuestionDifficultySchema,
    tagNames: z.array(ResourceNameSchema).max(50).default([]),
    answer: QuestionAnswerInputSchema.optional(),
  })
  .strict()

export type CreateQuestionInput = z.output<typeof CreateQuestionInputSchema>

export const UpdateQuestionInputSchema = z
  .object({
    title: QuestionTitleSchema.optional(),
    technologyId: MongoObjectIdSchema.optional(),
    topicId: MongoObjectIdSchema.optional(),
    difficulty: QuestionDifficultySchema.optional(),
    tagNames: z.array(ResourceNameSchema).max(50).optional(),
    status: z.literal('ACTIVE').optional(),
  })
  .strict()
  .refine((input) => Object.keys(input).length > 0, {
    message: 'At least one question field must be provided.',
  })

export type UpdateQuestionInput = z.output<typeof UpdateQuestionInputSchema>

export const QuestionCompletionInputSchema = z
  .object({ isCompleted: z.boolean() })
  .strict()

export type QuestionCompletionInput = z.infer<typeof
  QuestionCompletionInputSchema>

export const QuestionCompletionStatusSchema = z.enum([
  'COMPLETED',
  'UNCOMPLETED',
])

export type QuestionCompletionStatus = z.infer<
  typeof QuestionCompletionStatusSchema
>

export const QuestionIdParamsSchema = z
  .object({ id: MongoObjectIdSchema })
  .strict()

export const QuestionAnswerStatusSchema = z.enum(['ANSWERED', 'UNANSWERED'])

export type QuestionAnswerStatus = z.infer<typeof QuestionAnswerStatusSchema>

const includeArchivedQuerySchema = z.preprocess((value) => {
  if (value === 'true') return true
  if (value === 'false') return false
  return value
}, z.boolean().default(false))

const tagIdsQuerySchema = z.preprocess((value) => {
  if (typeof value === 'string') {
    return value.split(',')
  }
  return value
}, z.array(MongoObjectIdSchema).max(50).optional().default([]))

export const QuestionListQuerySchema = z
  .object({
    technologyId: MongoObjectIdSchema.optional(),
    topicId: MongoObjectIdSchema.optional(),
    difficulty: QuestionDifficultySchema.optional(),
    tagIds: tagIdsQuerySchema,
    answerStatus: QuestionAnswerStatusSchema.optional(),
    completionStatus: QuestionCompletionStatusSchema.optional(),
    includeArchived: includeArchivedQuerySchema,
    search: z.string().trim().max(100).optional(),
    sortBy: z
      .enum(['title', 'difficulty', 'createdAt', 'updatedAt'])
      .default('updatedAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()

export type QuestionListQuery = z.output<typeof QuestionListQuerySchema>

export const QuestionTopicAssociationSchema = z
  .object({
    technologyId: MongoObjectIdSchema,
    topicTechnologyId: MongoObjectIdSchema,
  })
  .strict()
  .refine(
    ({ technologyId, topicTechnologyId }) => technologyId === topicTechnologyId,
    {
      path: ['topicTechnologyId'],
      message: 'Topic must belong to the selected technology.',
    },
  )

export const QuestionPaginationMetadataSchema = z.object({
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(100),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
})

export const QuestionListDataSchema = z.object({
  items: z.array(QuestionListItemSchema),
  pagination: QuestionPaginationMetadataSchema,
})

export type QuestionListData = z.infer<typeof QuestionListDataSchema>

export const QuestionListResponseSchema = apiSuccessResponseSchema(
  QuestionListDataSchema,
)

export const QuestionResponseSchema = apiSuccessResponseSchema(QuestionSchema)
