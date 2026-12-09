import {
  CreateTechnologyInputSchema,
  TechnologyIdParamsSchema,
  TechnologyListQuerySchema,
  UpdateTechnologyInputSchema,
} from '@developer-prep/shared'

export const listTechnologyRequestSchemas = {
  query: TechnologyListQuerySchema,
}

export const createTechnologyRequestSchemas = {
  body: CreateTechnologyInputSchema,
}

export const updateTechnologyRequestSchemas = {
  params: TechnologyIdParamsSchema,
  body: UpdateTechnologyInputSchema,
}

export const deleteTechnologyRequestSchemas = {
  params: TechnologyIdParamsSchema,
}
