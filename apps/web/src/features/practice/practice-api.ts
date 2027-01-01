import {
  CreatePracticeSessionInputSchema,
  MongoObjectIdSchema,
  PracticeMetricsSchema,
  PracticeEligibleQuestionCountQuerySchema,
  PracticeFlashcardDeckSchema,
  PracticeSessionListItemSchema,
  PracticeQuestionSchema,
  PracticeSessionSchema,
  PracticeSessionSummarySchema,
  UpdatePracticeAttemptInputSchema,
  UpdatePracticeProgressInputSchema,
} from '@developer-prep/shared'
import type {
  CreatePracticeSessionInput,
  PracticeMetrics,
  PracticeEligibleQuestionCountQuery,
  PracticeFlashcard,
  PracticeQuestion,
  PracticeSession,
  PracticeSessionSummary,
  UpdatePracticeAttemptInput,
} from '@developer-prep/shared'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'

const PracticeSessionListSchema = z.array(PracticeSessionListItemSchema)

async function requireData<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const response = await apiRequest(path, schema, init)
  if (!response) {
    throw new Error('The practice session response was empty.')
  }
  return response.data
}

export async function listInProgressPracticeSessions() {
  return requireData('/practice-sessions', PracticeSessionListSchema)
}

export async function getPracticeMetrics(): Promise<PracticeMetrics> {
  return requireData('/practice-sessions/metrics', PracticeMetricsSchema)
}

export async function countEligiblePracticeQuestions(
  input: PracticeEligibleQuestionCountQuery,
): Promise<number> {
  const parsedInput = PracticeEligibleQuestionCountQuerySchema.parse(input)
  const search = new URLSearchParams()
  if (parsedInput.topicIds.length > 0) {
    search.set('topicIds', parsedInput.topicIds.join(','))
  }
  search.set('difficulty', parsedInput.difficulty)
  const result = await requireData(
    `/practice-sessions/eligible-count?${search.toString()}`,
    z.object({ count: z.number().int().nonnegative() }).strict(),
  )
  return result.count
}

export async function countEligibleFlashcards(
  input: PracticeEligibleQuestionCountQuery,
): Promise<number> {
  const parsedInput = PracticeEligibleQuestionCountQuerySchema.parse(input)
  const search = new URLSearchParams()
  if (parsedInput.topicIds.length > 0) {
    search.set('topicIds', parsedInput.topicIds.join(','))
  }
  search.set('difficulty', parsedInput.difficulty)
  const result = await requireData(
    `/practice-sessions/flashcards/count?${search.toString()}`,
    z.object({ count: z.number().int().nonnegative() }).strict(),
  )
  return result.count
}

export async function getPracticeFlashcardDeck(
  input: CreatePracticeSessionInput,
): Promise<PracticeFlashcard[]> {
  const parsedInput = CreatePracticeSessionInputSchema.parse(input)
  const search = new URLSearchParams()
  if (parsedInput.topicIds.length > 0) {
    search.set('topicIds', parsedInput.topicIds.join(','))
  }
  search.set('difficulty', parsedInput.difficulty)
  search.set('questionCount', parsedInput.questionCount)
  return requireData(
    `/practice-sessions/flashcards?${search.toString()}`,
    PracticeFlashcardDeckSchema,
  )
}

export async function createPracticeSession(
  input: CreatePracticeSessionInput,
): Promise<PracticeSession> {
  const parsedInput = CreatePracticeSessionInputSchema.parse(input)
  return requireData('/practice-sessions', PracticeSessionSchema, {
    method: 'POST',
    body: JSON.stringify(parsedInput),
  })
}

export async function getPracticeSession(id: string): Promise<PracticeSession> {
  const parsedId = MongoObjectIdSchema.parse(id)
  return requireData(
    `/practice-sessions/${encodeURIComponent(parsedId)}`,
    PracticeSessionSchema,
  )
}

export async function getPracticeQuestion(
  sessionId: string,
  questionId: string,
): Promise<PracticeQuestion> {
  const parsedSessionId = MongoObjectIdSchema.parse(sessionId)
  const parsedQuestionId = MongoObjectIdSchema.parse(questionId)
  return requireData(
    `/practice-sessions/${encodeURIComponent(parsedSessionId)}/questions/${encodeURIComponent(parsedQuestionId)}`,
    PracticeQuestionSchema,
  )
}

export async function revealPracticeAnswer(
  sessionId: string,
  questionId: string,
): Promise<PracticeQuestion> {
  const parsedSessionId = MongoObjectIdSchema.parse(sessionId)
  const parsedQuestionId = MongoObjectIdSchema.parse(questionId)
  return requireData(
    `/practice-sessions/${encodeURIComponent(parsedSessionId)}/questions/${encodeURIComponent(parsedQuestionId)}/reveal`,
    PracticeQuestionSchema,
    { method: 'POST' },
  )
}

export async function updatePracticeAttempt(
  sessionId: string,
  questionId: string,
  input: UpdatePracticeAttemptInput,
): Promise<PracticeSession> {
  const parsedSessionId = MongoObjectIdSchema.parse(sessionId)
  const parsedQuestionId = MongoObjectIdSchema.parse(questionId)
  const parsedInput = UpdatePracticeAttemptInputSchema.parse(input)
  return requireData(
    `/practice-sessions/${encodeURIComponent(parsedSessionId)}/questions/${encodeURIComponent(parsedQuestionId)}`,
    PracticeSessionSchema,
    { method: 'PATCH', body: JSON.stringify(parsedInput) },
  )
}

export async function updatePracticeProgress(
  sessionId: string,
  currentQuestionIndex: number,
): Promise<PracticeSession> {
  const parsedSessionId = MongoObjectIdSchema.parse(sessionId)
  const parsedInput = UpdatePracticeProgressInputSchema.parse({
    currentQuestionIndex,
  })
  return requireData(
    `/practice-sessions/${encodeURIComponent(parsedSessionId)}/progress`,
    PracticeSessionSchema,
    { method: 'PATCH', body: JSON.stringify(parsedInput) },
  )
}

export async function completePracticeSession(
  sessionId: string,
): Promise<PracticeSessionSummary> {
  const parsedSessionId = MongoObjectIdSchema.parse(sessionId)
  return requireData(
    `/practice-sessions/${encodeURIComponent(parsedSessionId)}/complete`,
    PracticeSessionSummarySchema,
    { method: 'POST' },
  )
}

export async function getPracticeSessionSummary(
  sessionId: string,
): Promise<PracticeSessionSummary> {
  const parsedSessionId = MongoObjectIdSchema.parse(sessionId)
  return requireData(
    `/practice-sessions/${encodeURIComponent(parsedSessionId)}/summary`,
    PracticeSessionSummarySchema,
  )
}
