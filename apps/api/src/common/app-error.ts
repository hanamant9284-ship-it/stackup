import type { ApiErrorDetail } from './api-response.ts'
import type { ApiErrorCode } from '@developer-prep/shared'

export class AppError extends Error {
  readonly statusCode: number
  readonly code: ApiErrorCode
  readonly details: ApiErrorDetail[] | undefined

  constructor(
    message: string,
    statusCode: number,
    code: ApiErrorCode,
    details?: ApiErrorDetail[],
  ) {
    super(message)
    this.name = new.target.name
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

export class ValidationError extends AppError {
  constructor(details: ApiErrorDetail[]) {
    super('Request validation failed.', 400, 'VALIDATION_ERROR', details)
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'The requested resource was not found.') {
    super(message, 404, 'NOT_FOUND')
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT')
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, code: ApiErrorCode = 'BAD_REQUEST') {
    super(message, 400, code)
  }
}
