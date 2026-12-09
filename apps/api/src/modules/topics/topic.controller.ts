import type { RequestHandler } from 'express'
import { sendSuccess } from '../../common/api-response.ts'
import { getValidatedRequest } from '../../common/request-validation.ts'
import type { TopicOperations } from './topic.service.ts'
import { topicService } from './topic.service.ts'
import {
  createTopicRequestSchemas,
  deleteTopicRequestSchemas,
  listTopicRequestSchemas,
  updateTopicRequestSchemas,
} from './topic.validation.ts'

export function createTopicController(service: TopicOperations = topicService) {
  return {
    list: (async (_request, response) => {
      const { query } = getValidatedRequest(response, listTopicRequestSchemas)
      const result = await service.list(query)
      sendSuccess(response, result)
    }) satisfies RequestHandler,

    create: (async (_request, response) => {
      const { body } = getValidatedRequest(response, createTopicRequestSchemas)
      const topic = await service.create(body)
      sendSuccess(response, topic, 201)
    }) satisfies RequestHandler,

    update: (async (_request, response) => {
      const { params, body } = getValidatedRequest(
        response,
        updateTopicRequestSchemas,
      )
      const topic = await service.update(params.id, body)
      sendSuccess(response, topic)
    }) satisfies RequestHandler,

    delete: (async (_request, response) => {
      const { params } = getValidatedRequest(
        response,
        deleteTopicRequestSchemas,
      )
      await service.delete(params.id)
      response.status(204).end()
    }) satisfies RequestHandler,
  }
}
