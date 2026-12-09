import type { RequestHandler } from 'express'
import { ValidationError } from '../common/app-error.ts'
import type { ApiErrorDetail } from '../common/api-response.ts'
import type {
  RequestSchemas,
  ValidatedRequestData,
  ValidationTarget,
} from '../common/request-validation.ts'

const validationTargets: ValidationTarget[] = ['body', 'params', 'query']

export function validateRequest(schemas: RequestSchemas): RequestHandler {
  return (request, response, next) => {
    const validatedRequest: ValidatedRequestData = {}

    for (const target of validationTargets) {
      const schema = schemas[target]
      if (!schema) {
        continue
      }

      const result = schema.safeParse(request[target])
      if (!result.success) {
        const details: ApiErrorDetail[] = result.error.issues.map((issue) => ({
          path: issue.path.map(String).join('.'),
          message: issue.message,
        }))
        next(new ValidationError(details))
        return
      }

      validatedRequest[target] = result.data
    }

    response.locals.validatedRequest = validatedRequest
    next()
  }
}
