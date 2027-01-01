import express from 'express'
import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppError } from './common/app-error.ts'
import { sendSuccess } from './common/api-response.ts'
import { createApp } from './app.ts'
import { errorHandler } from './middleware/error-handler.ts'
import { validateRequest } from './middleware/validate-request.ts'
import { z } from 'zod'

const appOptions = {
  corsOrigin: 'http://localhost:5173',
  nodeEnvironment: 'test' as const,
}

describe('GET /api/v1/health', () => {
  it('returns the standard success envelope', async () => {
    const response = await request(createApp(appOptions)).get('/api/v1/health')

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      success: true,
      data: { status: 'ok' },
    })
    expect(response.body.data.uptimeSeconds).toEqual(expect.any(Number))
  })
})

describe('CORS', () => {
  it('allows configured browser origins', async () => {
    const app = createApp({
      corsOrigin:
        'http://localhost:8081,http://localhost:5173',
      nodeEnvironment: 'test',
    })

    const mobileWebResponse = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:8081')
    expect(mobileWebResponse.headers['access-control-allow-origin']).toBe(
      'http://localhost:8081',
    )

    const webResponse = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173')
    expect(webResponse.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    )
  })

  it('does not allow an origin outside the configured list', async () => {
    const response = await request(
      createApp({
        corsOrigin:
          'http://localhost:8081,http://localhost:5173',
        nodeEnvironment: 'test',
      }),
    )
      .get('/api/v1/health')
      .set('Origin', 'https://example.com')

    expect(response.headers['access-control-allow-origin']).toBeUndefined()
  })
})

describe('error handling', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns the standard not-found error envelope', async () => {
    const response = await request(createApp(appOptions)).get('/api/v1/missing')

    expect(response.status).toBe(404)
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.',
      },
    })
  })

  describe('request validation', () => {
    function createValidationApp() {
      const app = express()
      app.use(express.json())
      app.post(
        '/validated',
        validateRequest({
          body: z.object({ name: z.string().trim().min(1) }),
        }),
        (_request, response) => {
          sendSuccess(response, response.locals.validatedRequest?.body)
        },
      )
      app.use(errorHandler)
      return app
    }

    it('stores the parsed request data for downstream handlers', async () => {
      const response = await request(createValidationApp())
        .post('/validated')
        .send({ name: '  TypeScript  ' })

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        success: true,
        data: { name: 'TypeScript' },
      })
    })

    it('returns field details for invalid input', async () => {
      const response = await request(createValidationApp())
        .post('/validated')
        .send({ name: '  ' })

      expect(response.status).toBe(400)
      expect(response.body).toMatchObject({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed.',
          details: [{ path: 'name' }],
        },
      })
    })
  })

  it('maps malformed JSON to a safe client error', async () => {
    const response = await request(createApp(appOptions))
      .post('/api/v1/missing')
      .set('Content-Type', 'application/json')
      .send('{"unfinished":')

    expect(response.status).toBe(400)
    expect(response.body.error).toEqual({
      code: 'INVALID_JSON',
      message: 'Request body contains malformed JSON.',
    })
  })

  it('does not expose unexpected error details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = express()
    app.get('/failure', (_request, _response, next) => {
      next(new Error('database connection string should stay private'))
    })
    app.use(errorHandler)

    const response = await request(app).get('/failure')

    expect(response.status).toBe(500)
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      },
    })
    expect(JSON.stringify(response.body)).not.toContain('connection string')
  })

  it('preserves expected application error status and code', async () => {
    const app = express()
    app.get('/conflict', (_request, _response, next) => {
      next(new AppError('Already exists.', 409, 'CONFLICT'))
    })
    app.use(errorHandler)

    const response = await request(app).get('/conflict')

    expect(response.status).toBe(409)
    expect(response.body.error).toEqual({
      code: 'CONFLICT',
      message: 'Already exists.',
    })
  })
})
