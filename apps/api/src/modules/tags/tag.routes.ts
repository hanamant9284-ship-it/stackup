import { Router } from 'express'
import { validateRequest } from '../../middleware/validate-request.ts'
import { createTagController } from './tag.controller.ts'
import type { TagOperations } from './tag.service.ts'
import { tagService } from './tag.service.ts'
import {
  createTagRequestSchemas,
  deleteTagRequestSchemas,
  listTagRequestSchemas,
  updateTagRequestSchemas,
} from './tag.validation.ts'

export function createTagRouter(service: TagOperations = tagService) {
  const router = Router()
  const controller = createTagController(service)

  router.get('/', validateRequest(listTagRequestSchemas), controller.list)
  router.post('/', validateRequest(createTagRequestSchemas), controller.create)
  router.patch(
    '/:id',
    validateRequest(updateTagRequestSchemas),
    controller.update,
  )
  router.delete(
    '/:id',
    validateRequest(deleteTagRequestSchemas),
    controller.delete,
  )

  return router
}

export const tagRouter = createTagRouter()
