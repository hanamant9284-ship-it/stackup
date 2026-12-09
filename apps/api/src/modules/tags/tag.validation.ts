import {
  CreateTagInputSchema,
  TagIdParamsSchema,
  TagListQuerySchema,
  UpdateTagInputSchema,
} from '@developer-prep/shared'

export const listTagRequestSchemas = {
  query: TagListQuerySchema,
}

export const createTagRequestSchemas = {
  body: CreateTagInputSchema,
}

export const updateTagRequestSchemas = {
  params: TagIdParamsSchema,
  body: UpdateTagInputSchema,
}

export const deleteTagRequestSchemas = {
  params: TagIdParamsSchema,
}
