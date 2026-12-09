import { z } from 'zod'
import {
  PaginationMetadataSchema,
  PaginationRequestSchema,
  paginatedApiSuccessResponseSchema,
} from './api-contracts.ts'
import { IsoDateTimeSchema, MongoObjectIdSchema } from './scalars.ts'
import { ResourceNameSchema, slugifyName } from './technology.ts'

export function normalizeTagName(name: string): string {
  return slugifyName(name)
}

export const NormalizedTagNameSchema = z
  .string()
  .regex(
    /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u,
    'Expected a normalized tag name.',
  )
  .refine((value) => value === value.toLowerCase(), {
    message: 'Normalized tag names must be lowercase.',
  })

export const TagSchema = z.object({
  id: MongoObjectIdSchema,
  name: ResourceNameSchema,
  normalizedName: NormalizedTagNameSchema,
  createdAt: IsoDateTimeSchema,
})

export type Tag = z.infer<typeof TagSchema>

export const CreateTagInputSchema = z
  .object({ name: ResourceNameSchema })
  .strict()

export type CreateTagInput = z.infer<typeof CreateTagInputSchema>

export const UpdateTagInputSchema = z
  .object({ name: ResourceNameSchema })
  .strict()

export type UpdateTagInput = z.infer<typeof UpdateTagInputSchema>

export const TagIdParamsSchema = z.object({ id: MongoObjectIdSchema }).strict()

export const TagListQuerySchema = z
  .object({
    ...PaginationRequestSchema.shape,
    search: z.string().trim().max(100).optional(),
  })
  .strict()

export type TagListQuery = z.output<typeof TagListQuerySchema>

export const TagListDataSchema = z.object({
  items: z.array(TagSchema),
  pagination: PaginationMetadataSchema,
})

export type TagListData = z.infer<typeof TagListDataSchema>

export const TagListResponseSchema =
  paginatedApiSuccessResponseSchema(TagSchema)
