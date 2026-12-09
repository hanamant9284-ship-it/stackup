import {
  CreateTechnologyInputSchema,
  TechnologyListDataSchema,
  TechnologySchema,
} from '@developer-prep/shared'
import type {
  CreateTechnologyInput,
  PaginationRequest,
  Technology,
  TechnologyListData,
  UpdateTechnologyInput,
} from '@developer-prep/shared'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'

export async function listTechnologies(
  pagination: PaginationRequest,
): Promise<TechnologyListData> {
  const search = new URLSearchParams({
    page: String(pagination.page),
    pageSize: String(pagination.pageSize),
  })
  const response = await apiRequest(
    `/technologies?${search.toString()}`,
    TechnologyListDataSchema,
  )
  if (!response) {
    throw new Error('The technology list response was empty.')
  }
  return response.data
}

export async function createTechnology(
  input: CreateTechnologyInput,
): Promise<Technology> {
  const parsedInput = CreateTechnologyInputSchema.parse(input)
  const response = await apiRequest('/technologies', TechnologySchema, {
    method: 'POST',
    body: JSON.stringify(parsedInput),
  })
  if (!response) {
    throw new Error('The create technology response was empty.')
  }
  return response.data
}

export async function updateTechnology(
  id: string,
  input: UpdateTechnologyInput,
): Promise<Technology> {
  const response = await apiRequest(
    `/technologies/${encodeURIComponent(id)}`,
    TechnologySchema,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  )
  if (!response) {
    throw new Error('The update technology response was empty.')
  }
  return response.data
}

export async function deleteTechnology(id: string): Promise<void> {
  const response = await apiRequest(
    `/technologies/${encodeURIComponent(id)}`,
    z.unknown(),
    {
      method: 'DELETE',
    },
  )
  if (response) {
    throw new Error('The delete technology response was not empty.')
  }
}
