import { z } from 'zod'
import { ApiErrorCodeSchema } from './enums.ts'

export const ApiErrorDetailSchema = z.object({
  path: z.string(),
  message: z.string(),
})

export type ApiErrorDetail = z.infer<typeof ApiErrorDetailSchema>

export const ApiErrorSchema = z.object({
  code: ApiErrorCodeSchema,
  message: z.string(),
  details: z.array(ApiErrorDetailSchema).optional(),
})

export type ApiError = z.infer<typeof ApiErrorSchema>

export const ApiErrorResponseSchema = z.object({
  success: z.literal(false),
  error: ApiErrorSchema,
})

export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>

export function apiSuccessResponseSchema<DataSchema extends z.ZodType>(
  dataSchema: DataSchema,
) {
  return z
    .object({
      success: z.literal(true),
      data: dataSchema,
    })
    .superRefine((response, context) => {
      if (!Object.hasOwn(response, 'data')) {
        context.addIssue({
          code: 'custom',
          path: ['data'],
          message: 'Required',
        })
      }
    })
}

export type ApiSuccessResponse<T> = z.output<
  ReturnType<typeof apiSuccessResponseSchema<z.ZodType<T>>>
>

const positiveIntegerQuerySchema = z.union([
  z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)),
])

export const PaginationRequestSchema = z.object({
  page: positiveIntegerQuerySchema.optional().default(1),
  pageSize: positiveIntegerQuerySchema
    .pipe(z.number().max(100))
    .optional()
    .default(20),
})

export type PaginationRequest = z.output<typeof PaginationRequestSchema>

export const PaginationMetadataSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(100),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
})

export type PaginationMetadata = z.infer<typeof PaginationMetadataSchema>

export function paginatedApiSuccessResponseSchema<ItemSchema extends z.ZodType>(
  itemSchema: ItemSchema,
) {
  return apiSuccessResponseSchema(
    z.object({
      items: z.array(itemSchema),
      pagination: PaginationMetadataSchema,
    }),
  )
}

export type PaginatedApiSuccessResponse<T> = z.output<
  ReturnType<typeof paginatedApiSuccessResponseSchema<z.ZodType<T>>>
>
