import {
  CreateTagInputSchema,
  CreateTechnologyInputSchema,
  CreateTopicInputSchema,
  TagListDataSchema,
  TagSchema,
  TechnologyListDataSchema,
  TechnologySchema,
  TopicListDataSchema,
  TopicSchema,
  UpdateTagInputSchema,
  UpdateTechnologyInputSchema,
  UpdateTopicInputSchema,
} from '@developer-prep/shared'
import type {
  CreateTagInput,
  CreateTechnologyInput,
  CreateTopicInput,
  Tag,
  TagListData,
  Technology,
  TechnologyListData,
  Topic,
  TopicListData,
  UpdateTagInput,
  UpdateTechnologyInput,
  UpdateTopicInput,
} from '@developer-prep/shared'
import { z } from 'zod'
import { apiRequest } from './client'

export async function listTechnologies(
  page = 1,
  pageSize = 100,
): Promise<TechnologyListData> {
  const response = await apiRequest(
    `/technologies?page=${page}&pageSize=${pageSize}`,
    TechnologyListDataSchema,
  )
  if (!response) throw new Error('The technology list response was empty.')
  return response.data
}

export async function createTechnology(
  input: CreateTechnologyInput,
): Promise<Technology> {
  const response = await apiRequest(
    '/technologies',
    TechnologySchema,
    { method: 'POST', body: JSON.stringify(CreateTechnologyInputSchema.parse(input)) },
  )
  if (!response) throw new Error('The create technology response was empty.')
  return response.data
}

export async function updateTechnology(
  id: string,
  input: UpdateTechnologyInput,
): Promise<Technology> {
  const response = await apiRequest(
    `/technologies/${encodeURIComponent(id)}`,
    TechnologySchema,
    { method: 'PATCH', body: JSON.stringify(UpdateTechnologyInputSchema.parse(input)) },
  )
  if (!response) throw new Error('The update technology response was empty.')
  return response.data
}

export async function deleteTechnology(id: string): Promise<void> {
  await apiRequest(`/technologies/${encodeURIComponent(id)}`, z.unknown(), {
    method: 'DELETE',
  })
}

export async function listTopics(
  page = 1,
  pageSize = 100,
  technologyId?: string,
): Promise<TopicListData> {
  const search = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  if (technologyId) search.set('technologyId', technologyId)
  const response = await apiRequest(`/topics?${search}`, TopicListDataSchema)
  if (!response) throw new Error('The topic list response was empty.')
  return response.data
}

export async function createTopic(input: CreateTopicInput): Promise<Topic> {
  const response = await apiRequest('/topics', TopicSchema, {
    method: 'POST',
    body: JSON.stringify(CreateTopicInputSchema.parse(input)),
  })
  if (!response) throw new Error('The create topic response was empty.')
  return response.data
}

export async function updateTopic(
  id: string,
  input: UpdateTopicInput,
): Promise<Topic> {
  const response = await apiRequest(
    `/topics/${encodeURIComponent(id)}`,
    TopicSchema,
    { method: 'PATCH', body: JSON.stringify(UpdateTopicInputSchema.parse(input)) },
  )
  if (!response) throw new Error('The update topic response was empty.')
  return response.data
}

export async function deleteTopic(id: string): Promise<void> {
  await apiRequest(`/topics/${encodeURIComponent(id)}`, z.unknown(), {
    method: 'DELETE',
  })
}

export async function listTags(page = 1, pageSize = 100): Promise<TagListData> {
  const response = await apiRequest(
    `/tags?page=${page}&pageSize=${pageSize}`,
    TagListDataSchema,
  )
  if (!response) throw new Error('The tag list response was empty.')
  return response.data
}

export async function createTag(input: CreateTagInput): Promise<Tag> {
  const response = await apiRequest('/tags', TagSchema, {
    method: 'POST',
    body: JSON.stringify(CreateTagInputSchema.parse(input)),
  })
  if (!response) throw new Error('The create tag response was empty.')
  return response.data
}

export async function updateTag(id: string, input: UpdateTagInput): Promise<Tag> {
  const response = await apiRequest(
    `/tags/${encodeURIComponent(id)}`,
    TagSchema,
    { method: 'PATCH', body: JSON.stringify(UpdateTagInputSchema.parse(input)) },
  )
  if (!response) throw new Error('The update tag response was empty.')
  return response.data
}

export async function deleteTag(id: string): Promise<void> {
  await apiRequest(`/tags/${encodeURIComponent(id)}`, z.unknown(), {
    method: 'DELETE',
  })
}
