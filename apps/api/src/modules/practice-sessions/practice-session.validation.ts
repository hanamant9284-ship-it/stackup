import { z } from 'zod'
import {
  CreatePracticeSessionInputSchema,
  EmptyPracticeSessionInputSchema,
  PracticeEligibleQuestionCountQuerySchema,
  PracticeFlashcardDeckQuerySchema,
  PracticeSessionIdParamsSchema,
  PracticeSessionQuestionParamsSchema,
  UpdatePracticeAttemptInputSchema,
  UpdatePracticeProgressInputSchema,
} from '@developer-prep/shared'

export const listPracticeSessionsRequestSchemas = {
  query: z.object({}).strict(),
}

export const createPracticeSessionRequestSchemas = {
  body: CreatePracticeSessionInputSchema,
}

export const countEligiblePracticeQuestionsRequestSchemas = {
  query: PracticeEligibleQuestionCountQuerySchema,
}

export const flashcardCountRequestSchemas = {
  query: PracticeEligibleQuestionCountQuerySchema,
}

export const flashcardDeckRequestSchemas = {
  query: PracticeFlashcardDeckQuerySchema,
}

export const practiceSessionIdRequestSchemas = {
  params: PracticeSessionIdParamsSchema,
}

export const practiceSessionQuestionRequestSchemas = {
  params: PracticeSessionQuestionParamsSchema,
}

export const updatePracticeAttemptRequestSchemas = {
  params: PracticeSessionQuestionParamsSchema,
  body: UpdatePracticeAttemptInputSchema,
}

export const updatePracticeProgressRequestSchemas = {
  params: PracticeSessionIdParamsSchema,
  body: UpdatePracticeProgressInputSchema,
}

export const revealPracticeAnswerRequestSchemas = {
  params: PracticeSessionQuestionParamsSchema,
  body: z.preprocess(
    (value) => (value === undefined ? {} : value),
    EmptyPracticeSessionInputSchema,
  ),
}

export const completePracticeSessionRequestSchemas = {
  params: PracticeSessionIdParamsSchema,
  body: z.preprocess(
    (value) => (value === undefined ? {} : value),
    EmptyPracticeSessionInputSchema,
  ),
}
