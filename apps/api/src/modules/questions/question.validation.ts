import { z } from 'zod'
import {
  CreateQuestionInputSchema,
  QuestionAnswerInputSchema,
  QuestionCompletionInputSchema,
  QuestionIdParamsSchema,
  QuestionListQuerySchema,
  QuestionTopicAssociationSchema,
  UpdateQuestionInputSchema,
} from '@developer-prep/shared'

export const listQuestionRequestSchemas = {
  query: QuestionListQuerySchema,
}

export const questionIdRequestSchemas = {
  params: QuestionIdParamsSchema,
}

export const createQuestionRequestSchemas = {
  body: CreateQuestionInputSchema,
}

export const updateQuestionRequestSchemas = {
  params: QuestionIdParamsSchema,
  body: UpdateQuestionInputSchema,
}

export const updateQuestionAnswerRequestSchemas = {
  params: QuestionIdParamsSchema,
  body: QuestionAnswerInputSchema,
}

export const updateQuestionCompletionRequestSchemas = {
  params: QuestionIdParamsSchema,
  body: QuestionCompletionInputSchema,
}

export const archiveQuestionRequestSchemas = {
  params: QuestionIdParamsSchema,
  body: z.preprocess(
    (value) => (value === undefined ? {} : value),
    z.object({}).strict(),
  ),
}

export const validateQuestionTopicAssociation = QuestionTopicAssociationSchema
