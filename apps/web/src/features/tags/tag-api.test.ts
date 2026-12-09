import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTag, deleteTag, listTags, updateTag } from './tag-api'

const tag = {
  id: '665000000000000000000001',
  name: 'Senior Level',
  normalizedName: 'senior-level',
  createdAt: '2026-12-10T00:00:00.000Z',
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('tag API client', () => {
  it('lists tags with a search query and shared response validation', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [tag],
            pagination: {
              page: 1,
              pageSize: 10,
              totalItems: 1,
              totalPages: 1,
            },
          },
        }),
        { headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      listTags({ page: 1, pageSize: 10, search: 'senior' }),
    ).resolves.toMatchObject({ items: [tag] })
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      '/api/v1/tags?page=1&pageSize=10&search=senior',
    )
  })

  it('creates, renames, and deletes tags', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: tag }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: tag }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(createTag({ name: ' Senior Level ' })).resolves.toEqual(tag)
    await expect(updateTag(tag.id, { name: 'Performance' })).resolves.toEqual(
      tag,
    )
    await expect(deleteTag(tag.id)).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ name: 'Senior Level' }),
    })
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ name: 'Performance' }),
    })
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: 'DELETE' })
  })
})
