import type { RequestHandler } from 'express'
import { sendSuccess } from '../../common/api-response.ts'
import { getValidatedRequest } from '../../common/request-validation.ts'
import type { TagOperations } from './tag.service.ts'
import { tagService } from './tag.service.ts'
import {
  createTagRequestSchemas,
  deleteTagRequestSchemas,
  listTagRequestSchemas,
  updateTagRequestSchemas,
} from './tag.validation.ts'

export function createTagController(service: TagOperations = tagService) {
  return {
    list: (async (_request, response) => {
      const { query } = getValidatedRequest(response, listTagRequestSchemas)
      const result = await service.list(query)
      sendSuccess(response, result)
    }) satisfies RequestHandler,

    create: (async (_request, response) => {
      const { body } = getValidatedRequest(response, createTagRequestSchemas)
      const tag = await service.create(body)
      sendSuccess(response, tag, 201)
    }) satisfies RequestHandler,

    update: (async (_request, response) => {
      const { params, body } = getValidatedRequest(
        response,
        updateTagRequestSchemas,
      )
      const tag = await service.update(params.id, body)
      sendSuccess(response, tag)
    }) satisfies RequestHandler,

    delete: (async (_request, response) => {
      const { params } = getValidatedRequest(response, deleteTagRequestSchemas)
      await service.delete(params.id)
      response.status(204).end()
    }) satisfies RequestHandler,
  }
}
