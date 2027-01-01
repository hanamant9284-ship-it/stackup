import {
  CreateQuestionInputSchema,
  MongoObjectIdSchema,
  QuestionAnswerInputSchema,
  QuestionCompletionInputSchema,
  QuestionListDataSchema,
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
  QuestionCompletionInput,
} from '@developer-prep/shared'
import { z } from 'zod'
import { apiRequest } from './client'

export async function listQuestions(
  query: QuestionListQuery,
): Promise<QuestionListData> {
  const search = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    sortBy: query.sortBy,
    sortOrder: query.sortOrder,
  })
  if (query.search) search.set('search', query.search)
  if (query.technologyId) search.set('technologyId', query.technologyId)
  if (query.topicId) search.set('topicId', query.topicId)
  if (query.difficulty) search.set('difficulty', query.difficulty)
  if (query.answerStatus) search.set('answerStatus', query.answerStatus)
  if (query.completionStatus) {
    search.set('completionStatus', query.completionStatus)
  }
  if (query.tagIds.length > 0) search.set('tagIds', query.tagIds.join(','))
  if (query.includeArchived) search.set('includeArchived', 'true')
  const response = await apiRequest(
    `/questions?${search.toString()}`,
    QuestionListDataSchema,
  )
  if (!response) throw new Error('The question list response was empty.')
  return response.data
}

export async function getQuestion(id: string): Promise<Question> {
  const parsedId = MongoObjectIdSchema.parse(id)
  const response = await apiRequest(
    `/questions/${encodeURIComponent(parsedId)}`,
    QuestionSchema,
  )
  if (!response) throw new Error('The question detail response was empty.')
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
  if (!response) throw new Error('The create question response was empty.')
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
    { method: 'PATCH', body: JSON.stringify(parsedInput) },
  )
  if (!response) throw new Error('The update question response was empty.')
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
    { method: 'PATCH', body: JSON.stringify(parsedInput) },
  )
  if (!response) throw new Error('The answer response was empty.')
  return response.data
}

export async function updateQuestionCompletion(
  id: string,
  isCompleted: boolean,
): Promise<Question> {
  const parsedId = MongoObjectIdSchema.parse(id)
  const parsedInput = QuestionCompletionInputSchema.parse({ isCompleted })
  const response = await apiRequest(
    `/questions/${encodeURIComponent(parsedId)}/completion`,
    QuestionSchema,
    { method: 'PATCH', body: JSON.stringify(parsedInput) },
  )
  if (!response) {
    throw new Error('The completion response was empty.')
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
  if (response) throw new Error('The delete response was not empty.')
}

export async function archiveQuestion(id: string): Promise<Question> {
  const parsedId = MongoObjectIdSchema.parse(id)
  const response = await apiRequest(
    `/questions/${encodeURIComponent(parsedId)}/archive`,
    QuestionSchema,
    { method: 'PATCH' },
  )
  if (!response) throw new Error('The archive response was empty.')
  return response.data
}
