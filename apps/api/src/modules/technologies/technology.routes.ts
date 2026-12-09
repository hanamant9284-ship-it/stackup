import { Router } from 'express'
import { validateRequest } from '../../middleware/validate-request.ts'
import { createTechnologyController } from './technology.controller.ts'
import type { TechnologyOperations } from './technology.service.ts'
import { technologyService } from './technology.service.ts'
import {
  createTechnologyRequestSchemas,
  deleteTechnologyRequestSchemas,
  listTechnologyRequestSchemas,
  updateTechnologyRequestSchemas,
} from './technology.validation.ts'

export function createTechnologyRouter(
  service: TechnologyOperations = technologyService,
) {
  const router = Router()
  const controller = createTechnologyController(service)

  router.get(
    '/',
    validateRequest(listTechnologyRequestSchemas),
    controller.list,
  )
  router.post(
    '/',
    validateRequest(createTechnologyRequestSchemas),
    controller.create,
  )
  router.patch(
    '/:id',
    validateRequest(updateTechnologyRequestSchemas),
    controller.update,
  )
  router.delete(
    '/:id',
    validateRequest(deleteTechnologyRequestSchemas),
    controller.delete,
  )

  return router
}

export const technologyRouter = createTechnologyRouter()
