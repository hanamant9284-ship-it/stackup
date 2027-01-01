import type { RequestHandler } from 'express'
import { sendSuccess } from '../../common/api-response.ts'
import { getValidatedRequest } from '../../common/request-validation.ts'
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

export function createPracticeSessionController(
  service: PracticeSessionOperations = practiceSessionService,
) {
  return {
    list: (async (_request, response) => {
      getValidatedRequest(response, listPracticeSessionsRequestSchemas)
      const sessions = await service.listInProgress()
      sendSuccess(response, sessions)
    }) satisfies RequestHandler,

    metrics: (async (_request, response) => {
      const metrics = await service.metrics()
      sendSuccess(response, metrics)
    }) satisfies RequestHandler,

    countEligibleQuestions: (async (_request, response) => {
      const { query } = getValidatedRequest(
        response,
        countEligiblePracticeQuestionsRequestSchemas,
      )
      const count = await service.countEligibleQuestions(query)
      sendSuccess(response, count)
    }) satisfies RequestHandler,

    countEligibleFlashcards: (async (_request, response) => {
      const { query } = getValidatedRequest(
        response,
        flashcardCountRequestSchemas,
      )
      const count = await service.countEligibleFlashcards(query)
      sendSuccess(response, count)
    }) satisfies RequestHandler,

    flashcards: (async (_request, response) => {
      const { query } = getValidatedRequest(
        response,
        flashcardDeckRequestSchemas,
      )
      const flashcards = await service.selectFlashcards(query)
      sendSuccess(response, flashcards)
    }) satisfies RequestHandler,

    create: (async (_request, response) => {
      const { body } = getValidatedRequest(
        response,
        createPracticeSessionRequestSchemas,
      )
      const session = await service.create(body)
      sendSuccess(response, session, 201)
    }) satisfies RequestHandler,

    get: (async (_request, response) => {
      const { params } = getValidatedRequest(
        response,
        practiceSessionIdRequestSchemas,
      )
      const session = await service.get(params.id)
      sendSuccess(response, session)
    }) satisfies RequestHandler,

    getQuestion: (async (_request, response) => {
      const { params } = getValidatedRequest(
        response,
        practiceSessionQuestionRequestSchemas,
      )
      const question = await service.getQuestion(params.id, params.questionId)
      sendSuccess(response, question)
    }) satisfies RequestHandler,

    revealQuestion: (async (_request, response) => {
      const { params } = getValidatedRequest(
        response,
        revealPracticeAnswerRequestSchemas,
      )
      const question = await service.revealQuestion(
        params.id,
        params.questionId,
      )
      sendSuccess(response, question)
    }) satisfies RequestHandler,

    updateAttempt: (async (_request, response) => {
      const { params, body } = getValidatedRequest(
        response,
        updatePracticeAttemptRequestSchemas,
      )
      const session = await service.updateAttempt(
        params.id,
        params.questionId,
        body,
      )
      sendSuccess(response, session)
    }) satisfies RequestHandler,

    updateProgress: (async (_request, response) => {
      const { params, body } = getValidatedRequest(
        response,
        updatePracticeProgressRequestSchemas,
      )
      const session = await service.updateProgress(
        params.id,
        body.currentQuestionIndex,
      )
      sendSuccess(response, session)
    }) satisfies RequestHandler,

    complete: (async (_request, response) => {
      const { params } = getValidatedRequest(
        response,
        completePracticeSessionRequestSchemas,
      )
      const summary = await service.complete(params.id)
      sendSuccess(response, summary)
    }) satisfies RequestHandler,

    summary: (async (_request, response) => {
      const { params } = getValidatedRequest(
        response,
        practiceSessionIdRequestSchemas,
      )
      const summary = await service.summary(params.id)
      sendSuccess(response, summary)
    }) satisfies RequestHandler,
  }
}
