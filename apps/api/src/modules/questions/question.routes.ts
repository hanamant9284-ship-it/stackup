import { Router } from 'express'
import { validateRequest } from '../../middleware/validate-request.ts'
import { createQuestionController } from './question.controller.ts'
import type { QuestionOperations } from './question.service.ts'
import { questionService } from './question.service.ts'
import {
  archiveQuestionRequestSchemas,
  createQuestionRequestSchemas,
  listQuestionRequestSchemas,
  questionIdRequestSchemas,
  updateQuestionAnswerRequestSchemas,
  updateQuestionRequestSchemas,
} from './question.validation.ts'

export function createQuestionRouter(
  service: QuestionOperations = questionService,
) {
  const router = Router()
  const controller = createQuestionController(service)

  router.get('/', validateRequest(listQuestionRequestSchemas), controller.list)
  router.post(
    '/',
    validateRequest(createQuestionRequestSchemas),
    controller.create,
  )
  router.get('/:id', validateRequest(questionIdRequestSchemas), controller.get)
  router.patch(
    '/:id/answer',
    validateRequest(updateQuestionAnswerRequestSchemas),
    controller.updateAnswer,
  )
  router.patch(
    '/:id/archive',
    validateRequest(archiveQuestionRequestSchemas),
    controller.archive,
  )
  router.patch(
    '/:id',
    validateRequest(updateQuestionRequestSchemas),
    controller.update,
  )
  router.delete(
    '/:id',
    validateRequest(questionIdRequestSchemas),
    controller.delete,
  )

  return router
}

export const questionRouter = createQuestionRouter()
