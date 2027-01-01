import {
  ApiErrorResponseSchema,
  apiSuccessResponseSchema,
} from '@developer-prep/shared'
import type {
  ApiErrorCode,
  ApiErrorDetail,
  ApiSuccessResponse,
} from '@developer-prep/shared'
import type { ZodType } from 'zod'
import { getApiBaseUrl } from './config'

export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorCode | 'HTTP_ERROR' | 'INVALID_RESPONSE'
  readonly details: ApiErrorDetail[] | undefined

  constructor(
    message: string,
    status: number,
    code: ApiErrorCode | 'HTTP_ERROR' | 'INVALID_RESPONSE',
    details?: ApiErrorDetail[],
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export async function apiRequest<T>(
  path: string,
  dataSchema: ZodType<T>,
  init: RequestInit = {},
): Promise<ApiSuccessResponse<T> | undefined> {
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '')
  const normalizedPath = path.replace(/^\/+/, '')
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  headers.set('ngrok-skip-browser-warning', 'true')
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${baseUrl}/${normalizedPath}`, {
    ...init,
    headers,
  })

  if (response.status === 204) {
    if (!response.ok) {
      throw new ApiError('The request failed.', response.status, 'HTTP_ERROR')
    }
    return undefined
  }

  const contentType = response.headers.get('content-type') ?? ''
  const payload: unknown = contentType.includes('application/json')
    ? await response.json()
    : await response.text()

  if (!response.ok) {
    const parsedError = ApiErrorResponseSchema.safeParse(payload)
    if (parsedError.success) {
      throw new ApiError(
        parsedError.data.error.message,
        response.status,
        parsedError.data.error.code,
        parsedError.data.error.details,
      )
    }
    throw new ApiError(
      `The request failed with status ${response.status}.`,
      response.status,
      'HTTP_ERROR',
    )
  }

  if (!contentType.includes('application/json')) {
    throw new ApiError(
      'The server returned a response that was not JSON.',
      response.status,
      'INVALID_RESPONSE',
    )
  }
  const parsedSuccess = apiSuccessResponseSchema(dataSchema).safeParse(payload)
  if (!parsedSuccess.success) {
    throw new ApiError(
      'The server returned a response that did not match the expected contract.',
      response.status,
      'INVALID_RESPONSE',
    )
  }
  return parsedSuccess.data
}
