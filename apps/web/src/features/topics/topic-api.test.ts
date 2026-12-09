import { MongoObjectIdSchema } from '@developer-prep/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTopic, deleteTopic, listTopics, updateTopic } from './topic-api'

const technologyId = MongoObjectIdSchema.parse('665000000000000000000001')
const topic = {
  id: '665000000000000000000002',
  technologyId,
  name: 'Closures',
  slug: 'closures',
  isActive: true,
  createdAt: '2026-12-09T12:00:00.000Z',
  updatedAt: '2026-12-09T12:00:00.000Z',
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('topic API client', () => {
  it('loads paginated topics with a technology filter', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [topic],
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
      listTopics({ page: 2, pageSize: 5, technologyId }),
    ).resolves.toMatchObject({
      items: [{ id: topic.id, technologyId }],
      pagination: { page: 2, pageSize: 5 },
    })
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `/api/v1/topics?page=2&pageSize=5&technologyId=${technologyId}`,
    )
  })

  it('creates a topic with validated JSON input', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: topic }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      createTopic({ technologyId, name: ' Closures ' }),
    ).resolves.toMatchObject({ name: 'Closures', technologyId })
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ technologyId, name: 'Closures' }),
    })
  })

  it('updates and deletes a topic by its ID', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: topic }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      updateTopic(topic.id, { isActive: false }),
    ).resolves.toMatchObject({ id: topic.id })
    await expect(deleteTopic(topic.id)).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`/api/v1/topics/${topic.id}`)
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ method: 'DELETE' })
  })
})
