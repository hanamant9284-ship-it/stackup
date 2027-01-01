import { Router } from 'express'
import { validateRequest } from '../../middleware/validate-request.ts'
import { createPracticeSessionController } from './practice-session.controller.ts'
import type { PracticeSessionOperations } from './practice-session.service.ts'
import { practiceSessionService } from './practice-session.service.ts'
import {
  completePracticeSessionRequestSchemas,
  countEligiblePracticeQuestionsRequestSchemas,
  createPracticeSessionRequestSchemas,
  flashcardCountRequestSchemas,
  flashcardDeckRequestSchemas,
  listPracticeSessionsRequestSchemas,
  practiceSessionIdRequestSchemas,
  practiceSessionQuestionRequestSchemas,
  revealPracticeAnswerRequestSchemas,
  updatePracticeAttemptRequestSchemas,
  updatePracticeProgressRequestSchemas,
} from './practice-session.validation.ts'

export function createPracticeSessionRouter(
  service: PracticeSessionOperations = practiceSessionService,
) {
  const router = Router()
  const controller = createPracticeSessionController(service)

  router.get(
    '/',
    validateRequest(listPracticeSessionsRequestSchemas),
    controller.list,
  )
  router.get('/metrics', controller.metrics)
  router.get(
    '/flashcards/count',
    validateRequest(flashcardCountRequestSchemas),
    controller.countEligibleFlashcards,
  )
  router.get(
    '/flashcards',
    validateRequest(flashcardDeckRequestSchemas),
    controller.flashcards,
  )
  router.get(
    '/eligible-count',
    validateRequest(countEligiblePracticeQuestionsRequestSchemas),
    controller.countEligibleQuestions,
  )
  router.post(
    '/',
    validateRequest(createPracticeSessionRequestSchemas),
    controller.create,
  )
  router.get(
    '/:id/questions/:questionId',
    validateRequest(practiceSessionQuestionRequestSchemas),
    controller.getQuestion,
  )
  router.post(
    '/:id/questions/:questionId/reveal',
    validateRequest(revealPracticeAnswerRequestSchemas),
    controller.revealQuestion,
  )
  router.patch(
    '/:id/questions/:questionId',
    validateRequest(updatePracticeAttemptRequestSchemas),
    controller.updateAttempt,
  )
  router.patch(
    '/:id/progress',
    validateRequest(updatePracticeProgressRequestSchemas),
    controller.updateProgress,
  )
  router.post(
    '/:id/complete',
    validateRequest(completePracticeSessionRequestSchemas),
    controller.complete,
  )
  router.get(
    '/:id/summary',
    validateRequest({ params: practiceSessionIdRequestSchemas.params }),
    controller.summary,
  )
  router.get(
    '/:id',
    validateRequest(practiceSessionIdRequestSchemas),
    controller.get,
  )

  return router
}

export const practiceSessionRouter = createPracticeSessionRouter()
