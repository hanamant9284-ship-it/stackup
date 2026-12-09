import express from 'express'
import request from 'supertest'
import { MongoObjectIdSchema, type Topic } from '@developer-prep/shared'
import { describe, expect, it, vi } from 'vitest'
import { ConflictError } from '../../common/app-error.ts'
import { errorHandler } from '../../middleware/error-handler.ts'
import { notFoundHandler } from '../../middleware/not-found.ts'
import type { TopicOperations } from './topic.service.ts'
import { createTopicRouter } from './topic.routes.ts'

const technologyId = '665000000000000000000001'
const topicId = '665000000000000000000002'
const now = '2026-12-09T12:00:00.000Z'

const topic: Topic = {
  id: MongoObjectIdSchema.parse(topicId),
  technologyId: MongoObjectIdSchema.parse(technologyId),
  name: 'Closures',
  slug: 'closures',
  isActive: true,
  createdAt: now,
  updatedAt: now,
}

function createTestApp() {
  const service: TopicOperations = {
    list: vi.fn().mockResolvedValue({
      items: [topic],
      pagination: {
        page: 1,
        pageSize: 20,
        totalItems: 1,
        totalPages: 1,
      },
    }),
    create: vi.fn().mockResolvedValue(topic),
    update: vi.fn().mockResolvedValue(topic),
    delete: vi.fn().mockResolvedValue(undefined),
  }
  const app = express()
  app.use(express.json())
  app.use('/api/v1/topics', createTopicRouter(service))
  app.use(notFoundHandler)
  app.use(errorHandler)
  return { app, service }
}

describe('topic routes', () => {
  it('lists topics with pagination and an optional technology filter', async () => {
    const { app, service } = createTestApp()
    const response = await request(app).get(
      `/api/v1/topics?page=2&pageSize=5&technologyId=${technologyId}`,
    )

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      success: true,
      data: { items: [{ id: topicId, technologyId }] },
    })
    expect(service.list).toHaveBeenCalledWith({
      page: 2,
      pageSize: 5,
      technologyId,
    })
  })

  it('creates a topic and returns the standard 201 envelope', async () => {
    const { app, service } = createTestApp()
    const response = await request(app)
      .post('/api/v1/topics')
      .send({ technologyId, name: ' Closures ' })

    expect(response.status).toBe(201)
    expect(response.body).toEqual({ success: true, data: topic })
    expect(service.create).toHaveBeenCalledWith({
      technologyId,
      name: 'Closures',
    })
  })

  it('rejects invalid IDs, unknown query/body fields, and empty updates', async () => {
    const { app, service } = createTestApp()
    const invalidId = await request(app).get(
      '/api/v1/topics?technologyId=not-an-id',
    )
    const unknownQuery = await request(app).get(
      '/api/v1/topics?unexpected=value',
    )
    const unknownBody = await request(app)
      .post('/api/v1/topics')
      .send({ technologyId, name: 'Closures', slug: 'caller-set' })
    const emptyUpdate = await request(app)
      .patch(`/api/v1/topics/${topicId}`)
      .send({})

    expect(invalidId.status).toBe(400)
    expect(unknownQuery.status).toBe(400)
    expect(unknownBody.status).toBe(400)
    expect(emptyUpdate.status).toBe(400)
    expect(service.list).not.toHaveBeenCalled()
    expect(service.create).not.toHaveBeenCalled()
    expect(service.update).not.toHaveBeenCalled()
  })

  it('updates and deletes topics using common API responses', async () => {
    const { app, service } = createTestApp()
    const updated = await request(app)
      .patch(`/api/v1/topics/${topicId}`)
      .send({ isActive: false })
    const deleted = await request(app).delete(`/api/v1/topics/${topicId}`)

    expect(updated.status).toBe(200)
    expect(updated.body).toEqual({ success: true, data: topic })
    expect(service.update).toHaveBeenCalledWith(
      MongoObjectIdSchema.parse(topicId),
      { isActive: false },
    )
    expect(deleted.status).toBe(204)
    expect(deleted.text).toBe('')
    expect(service.delete).toHaveBeenCalledWith(
      MongoObjectIdSchema.parse(topicId),
    )
  })

  it('returns a conflict envelope when a question references the topic', async () => {
    const { app, service } = createTestApp()
    vi.mocked(service.delete).mockRejectedValue(
      new ConflictError('Cannot delete a referenced topic.'),
    )

    const response = await request(app).delete(`/api/v1/topics/${topicId}`)

    expect(response.status).toBe(409)
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'Cannot delete a referenced topic.',
      },
    })
  })
})
