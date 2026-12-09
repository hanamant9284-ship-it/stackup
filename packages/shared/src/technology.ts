import { z } from 'zod'
import {
  PaginationMetadataSchema,
  PaginationRequestSchema,
  paginatedApiSuccessResponseSchema,
} from './api-contracts.ts'
import { IsoDateTimeSchema, MongoObjectIdSchema } from './scalars.ts'

export function slugifyName(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
}

export const slugifyTechnologyName = slugifyName

export const ResourceNameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required.')
  .refine((name) => slugifyName(name).length > 0, {
    message: 'Name must contain at least one letter or number.',
  })

export const TechnologyNameSchema = ResourceNameSchema

export const SlugSchema = z
  .string()
  .regex(
    /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u,
    'Expected a lowercase slug separated by hyphens.',
  )
  .refine((slug) => slug === slug.toLowerCase(), {
    message: 'Slug must be lowercase.',
  })

export const TechnologySlugSchema = SlugSchema

export const TechnologySchema = z.object({
  id: MongoObjectIdSchema,
  name: ResourceNameSchema,
  slug: SlugSchema,
  description: z.string().optional(),
  isActive: z.boolean(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
})

export type Technology = z.infer<typeof TechnologySchema>

export const CreateTechnologyInputSchema = z
  .object({
    name: TechnologyNameSchema,
    description: z.string().trim().optional(),
  })
  .strict()

export type CreateTechnologyInput = z.infer<typeof CreateTechnologyInputSchema>

export const UpdateTechnologyInputSchema = z
  .object({
    name: TechnologyNameSchema.optional(),
    description: z.string().trim().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((input) => Object.keys(input).length > 0, {
    message: 'At least one technology field must be provided.',
  })

export type UpdateTechnologyInput = z.infer<typeof UpdateTechnologyInputSchema>

export const TechnologyIdParamsSchema = z
  .object({ id: MongoObjectIdSchema })
  .strict()

export const TechnologyListQuerySchema = PaginationRequestSchema.strict()

export const TechnologyListDataSchema = z.object({
  items: z.array(TechnologySchema),
  pagination: PaginationMetadataSchema,
})

export type TechnologyListData = z.infer<typeof TechnologyListDataSchema>

export const TechnologyListResponseSchema =
  paginatedApiSuccessResponseSchema(TechnologySchema)
