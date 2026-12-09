import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { ApiError, apiRequest } from './api-client'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('apiRequest', () => {
  it('requests JSON from the configured API path', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: { id: 'question-1' },
        }),
        {
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      apiRequest('/questions', z.object({ id: z.string() })),
    ).resolves.toEqual({
      success: true,
      data: { id: 'question-1' },
    })
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/questions')
  })

  it('returns undefined for a successful no-content response', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      apiRequest('/questions/question-1', z.unknown(), { method: 'DELETE' }),
    ).resolves.toBeUndefined()
  })

  it('throws an ApiError with the structured server error', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request validation failed.',
            details: [{ path: 'prompt', message: 'Required' }],
          },
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const error = await apiRequest('/questions', z.unknown()).catch(
      (value: unknown) => value,
    )

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'VALIDATION_ERROR',
      details: [{ path: 'prompt', message: 'Required' }],
    })
  })

  it('rejects a successful response that does not match the shared envelope', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ id: 'question-1' }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      apiRequest('/questions', z.object({ id: z.string() })),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_RESPONSE',
    })
  })
})
