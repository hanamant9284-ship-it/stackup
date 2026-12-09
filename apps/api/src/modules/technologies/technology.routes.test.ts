import express from 'express'
import request from 'supertest'
import { MongoObjectIdSchema, type Technology } from '@developer-prep/shared'
import { describe, expect, it, vi } from 'vitest'
import { errorHandler } from '../../middleware/error-handler.ts'
import { notFoundHandler } from '../../middleware/not-found.ts'
import type { TechnologyOperations } from './technology.service.ts'
import { createTechnologyRouter } from './technology.routes.ts'

const technologyId = '665000000000000000000001'
const now = '2026-12-09T12:00:00.000Z'

const technology: Technology = {
  id: MongoObjectIdSchema.parse(technologyId),
  name: 'TypeScript',
  slug: 'typescript',
  isActive: true,
  createdAt: now,
  updatedAt: now,
}

function createTestApp() {
  const service: TechnologyOperations = {
    list: vi.fn().mockResolvedValue({
      items: [technology],
      pagination: {
        page: 1,
        pageSize: 20,
        totalItems: 1,
        totalPages: 1,
      },
    }),
    create: vi.fn().mockResolvedValue(technology),
    update: vi.fn().mockResolvedValue(technology),
    delete: vi.fn().mockResolvedValue(undefined),
  }
  const app = express()
  app.use(express.json())
  app.use('/api/v1/technologies', createTechnologyRouter(service))
  app.use(notFoundHandler)
  app.use(errorHandler)
  return { app, service }
}

describe('technology routes', () => {
  it('lists technologies using parsed pagination parameters', async () => {
    const { app, service } = createTestApp()
    const response = await request(app).get(
      '/api/v1/technologies?page=2&pageSize=5',
    )

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      success: true,
      data: { items: [{ id: technologyId, slug: 'typescript' }] },
    })
    expect(service.list).toHaveBeenCalledWith({ page: 2, pageSize: 5 })
  })

  it('creates a technology and returns the standard 201 envelope', async () => {
    const { app, service } = createTestApp()
    const response = await request(app)
      .post('/api/v1/technologies')
      .send({ name: ' TypeScript ' })

    expect(response.status).toBe(201)
    expect(response.body).toEqual({ success: true, data: technology })
    expect(service.create).toHaveBeenCalledWith({ name: 'TypeScript' })
  })

  it('validates request bodies and pagination before calling the service', async () => {
    const { app, service } = createTestApp()
    const invalidBody = await request(app)
      .post('/api/v1/technologies')
      .send({ name: ' ', slug: 'client-controlled' })
    const invalidPagination = await request(app).get(
      '/api/v1/technologies?pageSize=101',
    )
    const unexpectedQuery = await request(app).get(
      '/api/v1/technologies?sort=name',
    )

    expect(invalidBody.status).toBe(400)
    expect(invalidBody.body.error.code).toBe('VALIDATION_ERROR')
    expect(invalidPagination.status).toBe(400)
    expect(unexpectedQuery.status).toBe(400)
    expect(service.create).not.toHaveBeenCalled()
    expect(service.list).not.toHaveBeenCalled()
  })

  it('validates IDs and update fields before updating', async () => {
    const { app, service } = createTestApp()
    const invalidId = await request(app)
      .patch('/api/v1/technologies/not-an-object-id')
      .send({ isActive: false })
    const emptyUpdate = await request(app)
      .patch(`/api/v1/technologies/${technologyId}`)
      .send({})

    expect(invalidId.status).toBe(400)
    expect(emptyUpdate.status).toBe(400)
    expect(service.update).not.toHaveBeenCalled()
  })

  it('updates technology fields and returns the common success envelope', async () => {
    const { app, service } = createTestApp()
    const response = await request(app)
      .patch(`/api/v1/technologies/${technologyId}`)
      .send({ isActive: false })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ success: true, data: technology })
    expect(service.update).toHaveBeenCalledWith(
      MongoObjectIdSchema.parse(technologyId),
      { isActive: false },
    )
  })

  it('deletes a technology with a 204 response', async () => {
    const { app, service } = createTestApp()
    const response = await request(app).delete(
      `/api/v1/technologies/${technologyId}`,
    )

    expect(response.status).toBe(204)
    expect(response.text).toBe('')
    expect(service.delete).toHaveBeenCalledWith(
      MongoObjectIdSchema.parse(technologyId),
    )
  })
})
