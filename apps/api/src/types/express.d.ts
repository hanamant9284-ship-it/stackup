import type { ValidatedRequestData } from '../common/request-validation.js'

declare global {
  namespace Express {
    interface Locals {
      validatedRequest?: ValidatedRequestData
    }
  }
}

export {}
