import type { Response } from 'express'
import type { ZodType } from 'zod'
import type { z } from 'zod'

export type ValidationTarget = 'body' | 'params' | 'query'
export type RequestSchemas = Partial<Record<ValidationTarget, ZodType>>
export type ValidatedRequestData = Partial<Record<ValidationTarget, unknown>>

export type ParsedRequest<Schemas extends RequestSchemas> = {
  [Target in keyof Schemas]-?: z.output<NonNullable<Schemas[Target]>>
}

export function getValidatedRequest<Schemas extends RequestSchemas>(
  response: Response,
  schemas: Schemas,
): ParsedRequest<Schemas> {
  const validatedRequest = response.locals.validatedRequest
  if (!validatedRequest) {
    throw new Error('Validated request data is missing.')
  }

  for (const target of ['body', 'params', 'query'] as const) {
    if (schemas[target] && !Object.hasOwn(validatedRequest, target)) {
      throw new Error(`Validated request "${target}" data is missing.`)
    }
  }

  return validatedRequest as ParsedRequest<Schemas>
}
