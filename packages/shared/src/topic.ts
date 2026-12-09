import { z } from 'zod'
import {
  PaginationMetadataSchema,
  PaginationRequestSchema,
  paginatedApiSuccessResponseSchema,
} from './api-contracts.ts'
import { IsoDateTimeSchema, MongoObjectIdSchema } from './scalars.ts'
import { ResourceNameSchema, SlugSchema } from './technology.ts'

export const TopicSchema = z.object({
  id: MongoObjectIdSchema,
  technologyId: MongoObjectIdSchema,
  name: ResourceNameSchema,
  slug: SlugSchema,
  description: z.string().optional(),
  isActive: z.boolean(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
})

export type Topic = z.infer<typeof TopicSchema>

export const CreateTopicInputSchema = z
  .object({
    technologyId: MongoObjectIdSchema,
    name: ResourceNameSchema,
    description: z.string().trim().optional(),
  })
  .strict()

export type CreateTopicInput = z.infer<typeof CreateTopicInputSchema>

export const UpdateTopicInputSchema = z
  .object({
    technologyId: MongoObjectIdSchema.optional(),
    name: ResourceNameSchema.optional(),
    description: z.string().trim().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((input) => Object.keys(input).length > 0, {
    message: 'At least one topic field must be provided.',
  })

export type UpdateTopicInput = z.infer<typeof UpdateTopicInputSchema>

export const TopicIdParamsSchema = z
  .object({ id: MongoObjectIdSchema })
  .strict()

export const TopicListQuerySchema = z
  .object({
    ...PaginationRequestSchema.shape,
    technologyId: MongoObjectIdSchema.optional(),
  })
  .strict()

export type TopicListQuery = z.output<typeof TopicListQuerySchema>

export const TopicListDataSchema = z.object({
  items: z.array(TopicSchema),
  pagination: PaginationMetadataSchema,
})

export type TopicListData = z.infer<typeof TopicListDataSchema>

export const TopicListResponseSchema =
  paginatedApiSuccessResponseSchema(TopicSchema)
