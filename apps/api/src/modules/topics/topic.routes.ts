import { Router } from 'express'
import { validateRequest } from '../../middleware/validate-request.ts'
import { createTopicController } from './topic.controller.ts'
import type { TopicOperations } from './topic.service.ts'
import { topicService } from './topic.service.ts'
import {
  createTopicRequestSchemas,
  deleteTopicRequestSchemas,
  listTopicRequestSchemas,
  updateTopicRequestSchemas,
} from './topic.validation.ts'

export function createTopicRouter(service: TopicOperations = topicService) {
  const router = Router()
  const controller = createTopicController(service)

  router.get('/', validateRequest(listTopicRequestSchemas), controller.list)
  router.post(
    '/',
    validateRequest(createTopicRequestSchemas),
    controller.create,
  )
  router.patch(
    '/:id',
    validateRequest(updateTopicRequestSchemas),
    controller.update,
  )
  router.delete(
    '/:id',
    validateRequest(deleteTopicRequestSchemas),
    controller.delete,
  )

  return router
}

export const topicRouter = createTopicRouter()
