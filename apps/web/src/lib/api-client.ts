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

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL
const apiBaseUrl = (configuredApiBaseUrl || '/api/v1').replace(/\/+$/, '')

type ApiClientErrorCode = ApiErrorCode | 'HTTP_ERROR' | 'INVALID_RESPONSE'

export class ApiError extends Error {
  readonly status: number
  readonly code: ApiClientErrorCode
  readonly details: ApiErrorDetail[] | undefined

  constructor(
    message: string,
    status: number,
    code: ApiClientErrorCode,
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
  const normalizedPath = path.replace(/^\/+/, '')
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')

  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${apiBaseUrl}/${normalizedPath}`, {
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
