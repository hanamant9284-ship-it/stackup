import express from 'express'
import request from 'supertest'
import { MongoObjectIdSchema, type Tag } from '@developer-prep/shared'
import { describe, expect, it, vi } from 'vitest'
import { ConflictError } from '../../common/app-error.ts'
import { errorHandler } from '../../middleware/error-handler.ts'
import { notFoundHandler } from '../../middleware/not-found.ts'
import type { TagOperations } from './tag.service.ts'
import { createTagRouter } from './tag.routes.ts'

const tagId = '665000000000000000000001'
const now = '2026-12-10T00:00:00.000Z'
const tag: Tag = {
  id: MongoObjectIdSchema.parse(tagId),
  name: 'Performance',
  normalizedName: 'performance',
  createdAt: now,
}

function createTestApp() {
  const service: TagOperations = {
    list: vi.fn().mockResolvedValue({
      items: [tag],
      pagination: {
        page: 1,
        pageSize: 20,
        totalItems: 1,
        totalPages: 1,
      },
    }),
    create: vi.fn().mockResolvedValue(tag),
    resolveNames: vi.fn().mockResolvedValue([MongoObjectIdSchema.parse(tagId)]),
    update: vi.fn().mockResolvedValue(tag),
    delete: vi.fn().mockResolvedValue(undefined),
  }
  const app = express()
  app.use(express.json())
  app.use('/api/v1/tags', createTagRouter(service))
  app.use(notFoundHandler)
  app.use(errorHandler)
  return { app, service }
}

describe('tag routes', () => {
  it('lists tags with pagination and search', async () => {
    const { app, service } = createTestApp()
    const response = await request(app).get(
      '/api/v1/tags?page=2&pageSize=5&search=Performance',
    )

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      success: true,
      data: { items: [{ id: tagId, normalizedName: 'performance' }] },
    })
    expect(service.list).toHaveBeenCalledWith({
      page: 2,
      pageSize: 5,
      search: 'Performance',
    })
  })

  it('creates a normalized tag and renames it', async () => {
    const { app, service } = createTestApp()
    const created = await request(app)
      .post('/api/v1/tags')
      .send({ name: ' Performance ' })
    const renamed = await request(app)
      .patch(`/api/v1/tags/${tagId}`)
      .send({ name: 'Architecture' })

    expect(created.status).toBe(201)
    expect(created.body).toEqual({ success: true, data: tag })
    expect(service.create).toHaveBeenCalledWith({ name: 'Performance' })
    expect(renamed.status).toBe(200)
    expect(service.update).toHaveBeenCalledWith(
      MongoObjectIdSchema.parse(tagId),
      { name: 'Architecture' },
    )
  })

  it('rejects invalid tag data and unknown query parameters', async () => {
    const { app, service } = createTestApp()
    const invalidName = await request(app)
      .post('/api/v1/tags')
      .send({ name: '!!!' })
    const invalidQuery = await request(app).get('/api/v1/tags?unexpected=x')
    const invalidUpdate = await request(app)
      .patch(`/api/v1/tags/${tagId}`)
      .send({ name: 'Valid', extra: true })

    expect(invalidName.status).toBe(400)
    expect(invalidQuery.status).toBe(400)
    expect(invalidUpdate.status).toBe(400)
    expect(service.create).not.toHaveBeenCalled()
    expect(service.list).not.toHaveBeenCalled()
    expect(service.update).not.toHaveBeenCalled()
  })

  it('deletes unused tags and returns conflict for referenced tags', async () => {
    const { app, service } = createTestApp()
    const deleted = await request(app).delete(`/api/v1/tags/${tagId}`)
    expect(deleted.status).toBe(204)

    vi.mocked(service.delete).mockRejectedValue(
      new ConflictError('Cannot delete a tag that is used by questions.'),
    )
    const protectedDelete = await request(app).delete(`/api/v1/tags/${tagId}`)
    expect(protectedDelete.status).toBe(409)
    expect(protectedDelete.body.error.code).toBe('CONFLICT')
  })
})
