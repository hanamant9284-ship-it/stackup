import {
  CreateTopicInputSchema,
  TopicListDataSchema,
  TopicSchema,
} from '@developer-prep/shared'
import type {
  CreateTopicInput,
  Topic,
  TopicListData,
  TopicListQuery,
  UpdateTopicInput,
} from '@developer-prep/shared'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'

export async function listTopics(
  query: TopicListQuery,
): Promise<TopicListData> {
  const search = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  })
  if (query.technologyId) {
    search.set('technologyId', query.technologyId)
  }

  const response = await apiRequest(
    `/topics?${search.toString()}`,
    TopicListDataSchema,
  )
  if (!response) {
    throw new Error('The topic list response was empty.')
  }
  return response.data
}

export async function createTopic(input: CreateTopicInput): Promise<Topic> {
  const parsedInput = CreateTopicInputSchema.parse(input)
  const response = await apiRequest('/topics', TopicSchema, {
    method: 'POST',
    body: JSON.stringify(parsedInput),
  })
  if (!response) {
    throw new Error('The create topic response was empty.')
  }
  return response.data
}

export async function updateTopic(
  id: string,
  input: UpdateTopicInput,
): Promise<Topic> {
  const response = await apiRequest(
    `/topics/${encodeURIComponent(id)}`,
    TopicSchema,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  )
  if (!response) {
    throw new Error('The update topic response was empty.')
  }
  return response.data
}

export async function deleteTopic(id: string): Promise<void> {
  const response = await apiRequest(
    `/topics/${encodeURIComponent(id)}`,
    z.unknown(),
    { method: 'DELETE' },
  )
  if (response) {
    throw new Error('The delete topic response was not empty.')
  }
}
