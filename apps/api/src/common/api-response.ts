import type { Response } from 'express'
import type {
  ApiErrorCode,
  ApiErrorDetail,
  ApiErrorResponse,
  ApiSuccessResponse,
} from '@developer-prep/shared'

export type {
  ApiErrorCode,
  ApiErrorDetail,
  ApiErrorResponse,
  ApiSuccessResponse,
} from '@developer-prep/shared'

export function successResponse<T>(data: T): ApiSuccessResponse<T> {
  return { success: true, data }
}

export function errorResponse(
  code: ApiErrorCode,
  message: string,
  details?: ApiErrorDetail[],
): ApiErrorResponse {
  return {
    success: false,
    error: details ? { code, message, details } : { code, message },
  }
}

export function sendSuccess<T>(
  response: Response,
  data: T,
  statusCode = 200,
): Response {
  return response.status(statusCode).json(successResponse(data))
}
