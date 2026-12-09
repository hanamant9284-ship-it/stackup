import type { RequestHandler } from 'express'
import { sendSuccess } from '../../common/api-response.ts'
import { getValidatedRequest } from '../../common/request-validation.ts'
import type { TechnologyOperations } from './technology.service.ts'
import { technologyService } from './technology.service.ts'
import {
  createTechnologyRequestSchemas,
  deleteTechnologyRequestSchemas,
  listTechnologyRequestSchemas,
  updateTechnologyRequestSchemas,
} from './technology.validation.ts'

export function createTechnologyController(
  service: TechnologyOperations = technologyService,
) {
  return {
    list: (async (_request, response) => {
      const { query } = getValidatedRequest(
        response,
        listTechnologyRequestSchemas,
      )
      const result = await service.list(query)
      sendSuccess(response, result)
    }) satisfies RequestHandler,

    create: (async (_request, response) => {
      const { body } = getValidatedRequest(
        response,
        createTechnologyRequestSchemas,
      )
      const technology = await service.create(body)
      sendSuccess(response, technology, 201)
    }) satisfies RequestHandler,

    update: (async (_request, response) => {
      const { params, body } = getValidatedRequest(
        response,
        updateTechnologyRequestSchemas,
      )
      const technology = await service.update(params.id, body)
      sendSuccess(response, technology)
    }) satisfies RequestHandler,

    delete: (async (_request, response) => {
      const { params } = getValidatedRequest(
        response,
        deleteTechnologyRequestSchemas,
      )
      await service.delete(params.id)
      response.status(204).end()
    }) satisfies RequestHandler,
  }
}
