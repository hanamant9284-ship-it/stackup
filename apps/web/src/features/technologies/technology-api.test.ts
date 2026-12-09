import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createTechnology,
  deleteTechnology,
  listTechnologies,
  updateTechnology,
} from './technology-api'

const technology = {
  id: '665000000000000000000001',
  name: 'TypeScript',
  slug: 'typescript',
  isActive: true,
  createdAt: '2026-12-09T12:00:00.000Z',
  updatedAt: '2026-12-09T12:00:00.000Z',
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('technology API client', () => {
  it('loads the paginated list using the shared response schema', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [technology],
            pagination: {
              page: 2,
              pageSize: 5,
              totalItems: 6,
              totalPages: 2,
            },
          },
        }),
        { headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      listTechnologies({ page: 2, pageSize: 5 }),
    ).resolves.toMatchObject({
      items: [{ slug: 'typescript' }],
      pagination: { page: 2, pageSize: 5 },
    })
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      '/api/v1/technologies?page=2&pageSize=5',
    )
  })

  it('creates technologies with validated JSON input', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: technology }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      createTechnology({ name: ' TypeScript ' }),
    ).resolves.toMatchObject({ name: 'TypeScript', slug: 'typescript' })
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ name: 'TypeScript' }),
    })
  })

  it('updates and deletes a technology by its ID', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: technology }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      updateTechnology(technology.id, { isActive: false }),
    ).resolves.toMatchObject({ id: technology.id })
    await expect(deleteTechnology(technology.id)).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `/api/v1/technologies/${technology.id}`,
    )
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ method: 'DELETE' })
  })
})
