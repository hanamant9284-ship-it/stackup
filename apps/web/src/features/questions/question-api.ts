import {
  CreateQuestionInputSchema,
  MongoObjectIdSchema,
  QuestionAnswerInputSchema,
  QuestionListDataSchema,
  QuestionListQuerySchema,
  QuestionSchema,
  UpdateQuestionInputSchema,
} from '@developer-prep/shared'
import type {
  CreateQuestionInput,
  Question,
  QuestionAnswerInput,
  QuestionListData,
  QuestionListQuery,
  UpdateQuestionInput,
} from '@developer-prep/shared'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'

export async function getQuestion(id: string): Promise<Question> {
  const parsedId = MongoObjectIdSchema.parse(id)
  const response = await apiRequest(
    `/questions/${encodeURIComponent(parsedId)}`,
    QuestionSchema,
  )
  if (!response) {
    throw new Error('The question detail response was empty.')
  }
  return response.data
}

export async function listQuestions(
  query: QuestionListQuery,
): Promise<QuestionListData> {
  const parsedQuery = QuestionListQuerySchema.parse(query)
  const search = new URLSearchParams()
  search.set('page', String(parsedQuery.page))
  search.set('limit', String(parsedQuery.limit))
  search.set('sortBy', parsedQuery.sortBy)
  search.set('sortOrder', parsedQuery.sortOrder)

  if (parsedQuery.technologyId) {
    search.set('technologyId', parsedQuery.technologyId)
  }
  if (parsedQuery.topicId) {
    search.set('topicId', parsedQuery.topicId)
  }
  if (parsedQuery.difficulty) {
    search.set('difficulty', parsedQuery.difficulty)
  }
  if (parsedQuery.tagIds.length > 0) {
    search.set('tagIds', parsedQuery.tagIds.join(','))
  }
  if (parsedQuery.answerStatus) {
    search.set('answerStatus', parsedQuery.answerStatus)
  }
  if (parsedQuery.search) {
    search.set('search', parsedQuery.search)
  }
  if (parsedQuery.includeArchived) {
    search.set('includeArchived', 'true')
  }

  const response = await apiRequest(
    `/questions?${search.toString()}`,
    QuestionListDataSchema,
  )
  if (!response) {
    throw new Error('The question list response was empty.')
  }
  return response.data
}

export async function createQuestion(
  input: CreateQuestionInput,
): Promise<Question> {
  const parsedInput = CreateQuestionInputSchema.parse(input)
  const response = await apiRequest('/questions', QuestionSchema, {
    method: 'POST',
    body: JSON.stringify(parsedInput),
  })
  if (!response) {
    throw new Error('The create question response was empty.')
  }
  return response.data
}

export async function updateQuestion(
  id: string,
  input: UpdateQuestionInput,
): Promise<Question> {
  const parsedId = MongoObjectIdSchema.parse(id)
  const parsedInput = UpdateQuestionInputSchema.parse(input)
  const response = await apiRequest(
    `/questions/${encodeURIComponent(parsedId)}`,
    QuestionSchema,
    {
      method: 'PATCH',
      body: JSON.stringify(parsedInput),
    },
  )
  if (!response) {
    throw new Error('The update question response was empty.')
  }
  return response.data
}

export async function updateQuestionAnswer(
  id: string,
  input: QuestionAnswerInput,
): Promise<Question> {
  const parsedId = MongoObjectIdSchema.parse(id)
  const parsedInput = QuestionAnswerInputSchema.parse(input)
  const response = await apiRequest(
    `/questions/${encodeURIComponent(parsedId)}/answer`,
    QuestionSchema,
    {
      method: 'PATCH',
      body: JSON.stringify(parsedInput),
    },
  )
  if (!response) {
    throw new Error('The update question answer response was empty.')
  }
  return response.data
}

export async function archiveQuestion(id: string): Promise<Question> {
  const parsedId = MongoObjectIdSchema.parse(id)
  const response = await apiRequest(
    `/questions/${encodeURIComponent(parsedId)}/archive`,
    QuestionSchema,
    { method: 'PATCH' },
  )
  if (!response) {
    throw new Error('The archive question response was empty.')
  }
  return response.data
}

export async function deleteQuestion(id: string): Promise<void> {
  const parsedId = MongoObjectIdSchema.parse(id)
  const response = await apiRequest(
    `/questions/${encodeURIComponent(parsedId)}`,
    z.unknown(),
    { method: 'DELETE' },
  )
  if (response) {
    throw new Error('The delete question response was not empty.')
  }
}

export interface QuestionStatistics {
  totalQuestions: number
  answeredQuestions: number
  pendingQuestions: number
}

export async function getQuestionStatistics(): Promise<QuestionStatistics> {
  const query = QuestionListQuerySchema.parse({
    page: 1,
    limit: 1,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  })
  const [all, answered, pending] = await Promise.all([
    listQuestions(query),
    listQuestions({ ...query, answerStatus: 'ANSWERED' }),
    listQuestions({ ...query, answerStatus: 'UNANSWERED' }),
  ])
  return {
    totalQuestions: all.pagination.totalItems,
    answeredQuestions: answered.pagination.totalItems,
    pendingQuestions: pending.pagination.totalItems,
  }
}
