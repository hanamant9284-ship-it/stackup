import type { RequestHandler } from 'express'
import { sendSuccess } from '../../common/api-response.ts'
import { getValidatedRequest } from '../../common/request-validation.ts'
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

export function createQuestionController(
  service: QuestionOperations = questionService,
) {
  return {
    list: (async (_request, response) => {
      const { query } = getValidatedRequest(
        response,
        listQuestionRequestSchemas,
      )
      const result = await service.list(query)
      sendSuccess(response, result)
    }) satisfies RequestHandler,

    get: (async (_request, response) => {
      const { params } = getValidatedRequest(response, questionIdRequestSchemas)
      const question = await service.get(params.id)
      sendSuccess(response, question)
    }) satisfies RequestHandler,

    create: (async (_request, response) => {
      const { body } = getValidatedRequest(
        response,
        createQuestionRequestSchemas,
      )
      const question = await service.create(body)
      sendSuccess(response, question, 201)
    }) satisfies RequestHandler,

    update: (async (_request, response) => {
      const { params, body } = getValidatedRequest(
        response,
        updateQuestionRequestSchemas,
      )
      const question = await service.update(params.id, body)
      sendSuccess(response, question)
    }) satisfies RequestHandler,

    updateAnswer: (async (_request, response) => {
      const { params, body } = getValidatedRequest(
        response,
        updateQuestionAnswerRequestSchemas,
      )
      const question = await service.updateAnswer(params.id, body)
      sendSuccess(response, question)
    }) satisfies RequestHandler,

    archive: (async (_request, response) => {
      const { params } = getValidatedRequest(
        response,
        archiveQuestionRequestSchemas,
      )
      const question = await service.archive(params.id)
      sendSuccess(response, question)
    }) satisfies RequestHandler,

    delete: (async (_request, response) => {
      const { params } = getValidatedRequest(response, questionIdRequestSchemas)
      await service.delete(params.id)
      response.status(204).end()
    }) satisfies RequestHandler,
  }
}
