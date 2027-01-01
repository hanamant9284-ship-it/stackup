import {
  MongoObjectIdSchema,
  QuestionListDataSchema,
  QuestionSchema,
  UpdateQuestionInputSchema,
  QuestionAnswerInputSchema,
} from '@developer-prep/shared'
import type {
  Question,
  QuestionAnswerInput,
  QuestionListData,
  UpdateQuestionInput,
} from '@developer-prep/shared'
import { z } from 'zod'
import { apiRequest } from './client'

export async function listPrivateQuestions(
  password: string,
  page = 1,
): Promise<QuestionListData> {
  const response = await apiRequest(
    `/questions/private?page=${page}&limit=100&sortBy=updatedAt&sortOrder=desc`,
    QuestionListDataSchema,
    { headers: { 'X-Private-Password': password } },
  )
  if (!response) throw new Error('The private question list response was empty.')
  return response.data
}

export async function getPrivateQuestion(
  id: string,
  password: string,
): Promise<Question> {
  const parsedId = MongoObjectIdSchema.parse(id)
  const response = await apiRequest(
    `/questions/${encodeURIComponent(parsedId)}/private`,
    QuestionSchema,
    { headers: { 'X-Private-Password': password } },
  )
  if (!response) throw new Error('The private question response was empty.')
  return response.data
}

export async function updatePrivateQuestion(
  id: string,
  input: UpdateQuestionInput,
  password: string,
): Promise<Question> {
  const response = await apiRequest(
    `/questions/private/${encodeURIComponent(id)}`,
    QuestionSchema,
    {
      method: 'PATCH',
      headers: { 'X-Private-Password': password },
      body: JSON.stringify(UpdateQuestionInputSchema.parse(input)),
    },
  )
  if (!response) throw new Error('The private update response was empty.')
  return response.data
}

export async function updatePrivateQuestionAnswer(
  id: string,
  input: QuestionAnswerInput,
  password: string,
): Promise<Question> {
  const response = await apiRequest(
    `/questions/private/${encodeURIComponent(id)}/answer`,
    QuestionSchema,
    {
      method: 'PATCH',
      headers: { 'X-Private-Password': password },
      body: JSON.stringify(QuestionAnswerInputSchema.parse(input)),
    },
  )
  if (!response) throw new Error('The private answer response was empty.')
  return response.data
}

export async function deletePrivateQuestion(
  id: string,
  password: string,
): Promise<void> {
  await apiRequest(
    `/questions/private/${encodeURIComponent(id)}`,
    z.unknown(),
    {
      method: 'DELETE',
      headers: { 'X-Private-Password': password },
    },
  )
}
