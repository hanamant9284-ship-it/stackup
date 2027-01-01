import {
  CreatePracticeSessionInputSchema,
  MongoObjectIdSchema,
  PracticeFlashcardDeckSchema,
  PracticeMetricsSchema,
  PracticeQuestionSchema,
  PracticeSessionSchema,
  PracticeSessionSummarySchema,
  UpdatePracticeAttemptInputSchema,
  UpdatePracticeProgressInputSchema,
} from '@developer-prep/shared'
import type {
  CreatePracticeSessionInput,
  PracticeFlashcard,
  PracticeMetrics,
  PracticeQuestion,
  PracticeSession,
  PracticeSessionSummary,
  UpdatePracticeAttemptInput,
} from '@developer-prep/shared'
import { z } from 'zod'
import { apiRequest } from './client'

const PracticeSessionListSchema = z.array(
  z.object({
    id: MongoObjectIdSchema,
    status: z.enum(['IN_PROGRESS', 'COMPLETED']),
    currentQuestionIndex: z.number().int().nonnegative(),
    totalQuestions: z.number().int().positive(),
    createdAt: z.string(),
    updatedAt: z.string(),
  }),
)

export async function createPracticeSession(
  input: CreatePracticeSessionInput,
): Promise<PracticeSession> {
  const response = await apiRequest(
    '/practice-sessions',
    PracticeSessionSchema,
    {
      method: 'POST',
      body: JSON.stringify(CreatePracticeSessionInputSchema.parse(input)),
    },
  )
  if (!response) throw new Error('The practice session response was empty.')
  return response.data
}

export async function getPracticeSession(
  id: string,
): Promise<PracticeSession> {
  const response = await apiRequest(
    `/practice-sessions/${encodeURIComponent(id)}`,
    PracticeSessionSchema,
  )
  if (!response) throw new Error('The practice session response was empty.')
  return response.data
}

export async function getPracticeMetrics(): Promise<PracticeMetrics> {
  const response = await apiRequest(
    '/practice-sessions/metrics',
    PracticeMetricsSchema,
  )
  if (!response) throw new Error('The practice metrics response was empty.')
  return response.data
}

export async function getPracticeQuestion(
  sessionId: string,
  questionId: string,
): Promise<PracticeQuestion> {
  const response = await apiRequest(
    `/practice-sessions/${encodeURIComponent(sessionId)}/questions/${encodeURIComponent(questionId)}`,
    PracticeQuestionSchema,
  )
  if (!response) throw new Error('The practice question response was empty.')
  return response.data
}

export async function revealPracticeAnswer(
  sessionId: string,
  questionId: string,
): Promise<PracticeQuestion> {
  const response = await apiRequest(
    `/practice-sessions/${encodeURIComponent(sessionId)}/questions/${encodeURIComponent(questionId)}/reveal`,
    PracticeQuestionSchema,
    { method: 'POST' },
  )
  if (!response) throw new Error('The reveal response was empty.')
  return response.data
}

export async function updatePracticeAttempt(
  sessionId: string,
  questionId: string,
  input: UpdatePracticeAttemptInput,
): Promise<PracticeSession> {
  const response = await apiRequest(
    `/practice-sessions/${encodeURIComponent(sessionId)}/questions/${encodeURIComponent(questionId)}`,
    PracticeSessionSchema,
    {
      method: 'PATCH',
      body: JSON.stringify(UpdatePracticeAttemptInputSchema.parse(input)),
    },
  )
  if (!response) throw new Error('The attempt response was empty.')
  return response.data
}

export async function updatePracticeProgress(
  sessionId: string,
  currentQuestionIndex: number,
): Promise<PracticeSession> {
  const response = await apiRequest(
    `/practice-sessions/${encodeURIComponent(sessionId)}/progress`,
    PracticeSessionSchema,
    {
      method: 'PATCH',
      body: JSON.stringify(
        UpdatePracticeProgressInputSchema.parse({ currentQuestionIndex }),
      ),
    },
  )
  if (!response) throw new Error('The progress response was empty.')
  return response.data
}

export async function completePracticeSession(
  sessionId: string,
): Promise<PracticeSessionSummary> {
  const response = await apiRequest(
    `/practice-sessions/${encodeURIComponent(sessionId)}/complete`,
    PracticeSessionSummarySchema,
    { method: 'POST' },
  )
  if (!response) throw new Error('The practice summary response was empty.')
  return response.data
}

export async function getPracticeSessionSummary(
  sessionId: string,
): Promise<PracticeSessionSummary> {
  const response = await apiRequest(
    `/practice-sessions/${encodeURIComponent(sessionId)}/summary`,
    PracticeSessionSummarySchema,
  )
  if (!response) throw new Error('The practice summary response was empty.')
  return response.data
}

export async function getFlashcards(
  input: CreatePracticeSessionInput,
): Promise<PracticeFlashcard[]> {
  const parsed = CreatePracticeSessionInputSchema.parse(input)
  const search = new URLSearchParams({
    difficulty: parsed.difficulty,
    questionCount: parsed.questionCount,
  })
  if (parsed.topicIds.length > 0) {
    search.set('topicIds', parsed.topicIds.join(','))
  }
  const response = await apiRequest(
    `/practice-sessions/flashcards?${search.toString()}`,
    PracticeFlashcardDeckSchema,
  )
  if (!response) throw new Error('The flashcard response was empty.')
  return response.data
}
