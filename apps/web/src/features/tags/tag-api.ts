import {
  CreateTagInputSchema,
  TagListDataSchema,
  TagSchema,
} from '@developer-prep/shared'
import type {
  CreateTagInput,
  Tag,
  TagListData,
  TagListQuery,
  UpdateTagInput,
} from '@developer-prep/shared'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'

export async function listTags(query: TagListQuery): Promise<TagListData> {
  const search = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  })
  if (query.search) {
    search.set('search', query.search)
  }

  const response = await apiRequest(
    `/tags?${search.toString()}`,
    TagListDataSchema,
  )
  if (!response) {
    throw new Error('The tag list response was empty.')
  }
  return response.data
}

export async function createTag(input: CreateTagInput): Promise<Tag> {
  const parsedInput = CreateTagInputSchema.parse(input)
  const response = await apiRequest('/tags', TagSchema, {
    method: 'POST',
    body: JSON.stringify(parsedInput),
  })
  if (!response) {
    throw new Error('The create tag response was empty.')
  }
  return response.data
}

export async function updateTag(
  id: string,
  input: UpdateTagInput,
): Promise<Tag> {
  const response = await apiRequest(
    `/tags/${encodeURIComponent(id)}`,
    TagSchema,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  )
  if (!response) {
    throw new Error('The update tag response was empty.')
  }
  return response.data
}

export async function deleteTag(id: string): Promise<void> {
  const response = await apiRequest(
    `/tags/${encodeURIComponent(id)}`,
    z.unknown(),
    {
      method: 'DELETE',
    },
  )
  if (response) {
    throw new Error('The delete tag response was not empty.')
  }
}
