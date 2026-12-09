import type { RequestHandler } from 'express'
import { NotFoundError } from '../common/app-error.ts'

export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new NotFoundError('Route not found.'))
}
