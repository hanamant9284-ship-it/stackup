import type { ErrorRequestHandler } from 'express'
import { AppError, BadRequestError } from '../common/app-error.ts'
import { errorResponse } from '../common/api-response.ts'

function isMalformedJsonError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === 'entity.parse.failed'
  )
}

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error)
    return
  }

  if (isMalformedJsonError(error)) {
    const badRequest = new BadRequestError(
      'Request body contains malformed JSON.',
      'INVALID_JSON',
    )
    response
      .status(badRequest.statusCode)
      .json(errorResponse(badRequest.code, badRequest.message))
    return
  }

  if (error instanceof AppError) {
    response
      .status(error.statusCode)
      .json(errorResponse(error.code, error.message, error.details))
    return
  }

  console.error('Unhandled API error.', {
    method: request.method,
    path: request.path,
    error,
  })
  response
    .status(500)
    .json(errorResponse('INTERNAL_ERROR', 'An unexpected error occurred.'))
}
