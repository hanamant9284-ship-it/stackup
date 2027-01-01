import { Router } from 'express'
import { validateRequest } from '../../middleware/validate-request.ts'
import { requirePrivatePassword } from '../../middleware/private-password.ts'
import { createQuestionController } from './question.controller.ts'
import type { QuestionOperations } from './question.service.ts'
import { questionService } from './question.service.ts'
import {
  archiveQuestionRequestSchemas,
  createQuestionRequestSchemas,
  listQuestionRequestSchemas,
  questionIdRequestSchemas,
  updateQuestionAnswerRequestSchemas,
  updateQuestionCompletionRequestSchemas,
  updateQuestionRequestSchemas,
} from './question.validation.ts'

export function createQuestionRouter(
  service: QuestionOperations = questionService,
) {
  const router = Router()
  const controller = createQuestionController(service)
  const requirePassword = requirePrivatePassword()

  router.get(
    '/private',
    requirePassword,
    validateRequest(listQuestionRequestSchemas),
    controller.listPrivate,
  )
  router.get(
    '/:id/private',
    requirePassword,
    validateRequest(questionIdRequestSchemas),
    controller.getPrivate,
  )
  router.patch(
    '/private/:id',
    requirePassword,
    validateRequest(updateQuestionRequestSchemas),
    controller.updatePrivate,
  )
  router.patch(
    '/private/:id/answer',
    requirePassword,
    validateRequest(updateQuestionAnswerRequestSchemas),
    controller.updatePrivateAnswer,
  )
  router.patch(
    '/private/:id/completion',
    requirePassword,
    validateRequest(updateQuestionCompletionRequestSchemas),
    controller.updatePrivateCompletion,
  )
  router.patch(
    '/private/:id/archive',
    requirePassword,
    validateRequest(archiveQuestionRequestSchemas),
    controller.archivePrivate,
  )
  router.delete(
    '/private/:id',
    requirePassword,
    validateRequest(questionIdRequestSchemas),
    controller.deletePrivate,
  )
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
    '/:id/completion',
    validateRequest(updateQuestionCompletionRequestSchemas),
    controller.updateCompletion,
  )
  router.patch(
    '/:id/archive',
    validateRequest(archiveQuestionRequestSchemas),
    controller.archive,
  )
  router.patch(
    '/:id/private',
    requirePassword,
    validateRequest(questionIdRequestSchemas),
    controller.markPrivate,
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
