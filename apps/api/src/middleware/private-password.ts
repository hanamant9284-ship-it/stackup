import { scryptSync, timingSafeEqual } from 'node:crypto'
import type { RequestHandler } from 'express'
import { env } from '../config/env.ts'

function verifyPrivatePassword(
  password: string,
  passwordHash: string,
): boolean {
  const [saltHex, keyHex] = passwordHash.split(':', 2)
  if (!saltHex || !keyHex) {
    return false
  }

  try {
    const salt = Buffer.from(saltHex, 'hex')
    const expected = Buffer.from(keyHex, 'hex')
    const actual = scryptSync(password, salt, expected.length)
    return (
      actual.length === expected.length && timingSafeEqual(actual, expected)
    )
  } catch {
    return false
  }
}

export function requirePrivatePassword(
  passwordHash: string | undefined = env.PRIVATE_PASSWORD_HASH,
): RequestHandler {
  return (request, response, next) => {
    const password = request.header('x-private-password')
    if (
      !password ||
      !passwordHash ||
      !verifyPrivatePassword(password, passwordHash)
    ) {
      response.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Private password is required.',
        },
      })
      return
    }
    next()
  }
}
