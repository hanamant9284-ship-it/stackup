import express from 'express'
import request from 'supertest'
import { MongoObjectIdSchema } from '@developer-prep/shared'
import type { Question, QuestionListItem } from '@developer-prep/shared'
import { describe, expect, it, vi } from 'vitest'
import { NotFoundError } from '../../common/app-error.ts'
import { errorHandler } from '../../middleware/error-handler.ts'
import { notFoundHandler } from '../../middleware/not-found.ts'
import type { QuestionOperations } from './question.service.ts'
import { createQuestionRouter } from './question.routes.ts'

const questionId = '665000000000000000000001'
const technologyId = '665000000000000000000002'
const topicId = '665000000000000000000003'
const tagId = '665000000000000000000004'
const now = '2026-12-10T00:00:00.000Z'

const question: Question = {
  id: MongoObjectIdSchema.parse(questionId),
  title: 'Explain closures',
  technologyId: MongoObjectIdSchema.parse(technologyId),
  topicId: MongoObjectIdSchema.parse(topicId),
  difficulty: 'MEDIUM',
  tagIds: [MongoObjectIdSchema.parse(tagId)],
  answer: {
    content: 'A closure retains lexical scope.',
    format: 'MARKDOWN',
  },
  status: 'ACTIVE',
  isCompleted: false,
  createdAt: now,
  updatedAt: now,
}

const questionListItem: QuestionListItem = {
  id: question.id,
  title: question.title,
  technologyId: question.technologyId,
  topicId: question.topicId,
  difficulty: question.difficulty,
  tagIds: question.tagIds,
  hasAnswer: true,
  status: question.status,
  isCompleted: false,
  createdAt: question.createdAt,
  updatedAt: question.updatedAt,
}

function createTestApp() {
  const service: QuestionOperations = {
    list: vi.fn().mockResolvedValue({
      items: [questionListItem],
      pagination: {
        page: 1,
        limit: 20,
        totalItems: 1,
        totalPages: 1,
      },
    }),
    listPrivate: vi.fn().mockResolvedValue({
      items: [questionListItem],
      pagination: {
        page: 1,
        limit: 20,
        totalItems: 1,
        totalPages: 1,
      },
    }),
    get: vi.fn().mockResolvedValue(question),
    getPrivate: vi.fn().mockResolvedValue(question),
    create: vi.fn().mockResolvedValue(question),
    update: vi.fn().mockResolvedValue(question),
    updateAnswer: vi.fn().mockResolvedValue(question),
    updateCompletion: vi.fn().mockResolvedValue(question),
    updatePrivateCompletion: vi.fn().mockResolvedValue(question),
    archive: vi.fn().mockResolvedValue({ ...question, status: 'ARCHIVED' }),
    markPrivate: vi.fn().mockResolvedValue({ ...question, isPrivate: true }),
    updatePrivate: vi.fn().mockResolvedValue({ ...question, isPrivate: true }),
    updatePrivateAnswer: vi
      .fn()
      .mockResolvedValue({ ...question, isPrivate: true }),
    archivePrivate: vi
      .fn()
      .mockResolvedValue({ ...question, isPrivate: true, status: 'ARCHIVED' }),
    deletePrivate: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  }
  const app = express()
  app.use(express.json())
  app.use('/api/v1/questions', createQuestionRouter(service))
  app.use(notFoundHandler)
  app.use(errorHandler)
  return { app, service }
}

describe('question routes', () => {
  it('validates filters, returns pagination, and omits answer content in lists', async () => {
    const { app, service } = createTestApp()
    vi.mocked(service.list).mockResolvedValue({
      items: [questionListItem],
      pagination: {
        page: 2,
        limit: 5,
        totalItems: 21,
        totalPages: 5,
      },
    })
    const response = await request(app).get(
      `/api/v1/questions?technologyId=${technologyId}&topicId=${topicId}&difficulty=HARD&tagIds=${tagId}&answerStatus=ANSWERED&search=Closures&sortBy=title&sortOrder=asc&page=2&limit=5`,
    )

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      success: true,
      data: {
        items: [{ id: questionId, hasAnswer: true }],
        pagination: {
          page: 2,
          limit: 5,
          totalItems: 21,
          totalPages: 5,
        },
      },
    })
    expect(response.body.data.items[0]).not.toHaveProperty('answer')
    expect(service.list).toHaveBeenCalledWith(
      expect.objectContaining({
        technologyId: MongoObjectIdSchema.parse(technologyId),
        topicId: MongoObjectIdSchema.parse(topicId),
        difficulty: 'HARD',
        tagIds: [MongoObjectIdSchema.parse(tagId)],
        answerStatus: 'ANSWERED',
        search: 'Closures',
        sortBy: 'title',
        sortOrder: 'asc',
        page: 2,
        limit: 5,
      }),
    )
  })

  it('returns details and creates questions with consistent envelopes', async () => {
    const { app, service } = createTestApp()
    const detail = await request(app).get(`/api/v1/questions/${questionId}`)
    const created = await request(app)
      .post('/api/v1/questions')
      .send({
        title: 'New question',
        technologyId,
        topicId,
        difficulty: 'EASY',
        tagNames: ['Architecture'],
        answer: { content: '' },
      })

    expect(detail.status).toBe(200)
    expect(detail.body.data.answer.content).toBe(
      'A closure retains lexical scope.',
    )
    expect(created.status).toBe(201)
    expect(created.body).toEqual({ success: true, data: question })
    expect(service.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tagNames: ['Architecture'],
        answer: { content: '', format: 'MARKDOWN' },
      }),
    )
  })

  it('requires the private password for private list and marking', async () => {
    const { app, service } = createTestApp()

    const privateList = await request(app).get('/api/v1/questions/private')
    const markPrivate = await request(app).patch(
      `/api/v1/questions/${questionId}/private`,
    )

    expect(privateList.status).toBe(401)
    expect(privateList.body.error.code).toBe('UNAUTHORIZED')
    expect(markPrivate.status).toBe(401)
    expect(markPrivate.body.error.code).toBe('UNAUTHORIZED')
    expect(service.listPrivate).not.toHaveBeenCalled()
    expect(service.markPrivate).not.toHaveBeenCalled()
  })

  it('rejects invalid filters, parameters, and bodies before service calls', async () => {
    const { app, service } = createTestApp()
    const invalidFilter = await request(app).get(
      '/api/v1/questions?answerStatus=UNKNOWN',
    )
    const invalidId = await request(app).get('/api/v1/questions/not-an-id')
    const invalidCreate = await request(app)
      .post('/api/v1/questions')
      .send({ title: 'Missing references' })
    const emptyUpdate = await request(app)
      .patch(`/api/v1/questions/${questionId}`)
      .send({})
    const invalidAnswer = await request(app)
      .patch(`/api/v1/questions/${questionId}/answer`)
      .send({})
    const invalidArchiveBody = await request(app)
      .patch(`/api/v1/questions/${questionId}/archive`)
      .send({ status: 'ARCHIVED' })

    expect(invalidFilter.status).toBe(400)
    expect(invalidId.status).toBe(400)
    expect(invalidCreate.status).toBe(400)
    expect(emptyUpdate.status).toBe(400)
    expect(invalidAnswer.status).toBe(400)
    expect(invalidArchiveBody.status).toBe(400)
    expect(invalidCreate.body.error.code).toBe('VALIDATION_ERROR')
    expect(service.create).not.toHaveBeenCalled()
    expect(service.update).not.toHaveBeenCalled()
    expect(service.updateAnswer).not.toHaveBeenCalled()
    expect(service.archive).not.toHaveBeenCalled()
  })

  it('updates, answers, archives, and deletes with appropriate statuses', async () => {
    const { app, service } = createTestApp()
    const updated = await request(app)
      .patch(`/api/v1/questions/${questionId}`)
      .send({ status: 'ACTIVE' })
    const answer = await request(app)
      .patch(`/api/v1/questions/${questionId}/answer`)
      .send({ content: '', format: 'PLAIN_TEXT' })
    const completed = await request(app)
      .patch(`/api/v1/questions/${questionId}/completion`)
      .send({ isCompleted: true })
    const archived = await request(app).patch(
      `/api/v1/questions/${questionId}/archive`,
    )
    const deleted = await request(app).delete(`/api/v1/questions/${questionId}`)

    expect(updated.status).toBe(200)
    expect(answer.status).toBe(200)
    expect(completed.status).toBe(200)
    expect(service.updateCompletion).toHaveBeenCalledWith(
      MongoObjectIdSchema.parse(questionId),
      { isCompleted: true },
    )
    expect(archived.status).toBe(200)
    expect(service.archive).toHaveBeenCalledWith(
      MongoObjectIdSchema.parse(questionId),
    )
    expect(deleted.status).toBe(204)
    expect(deleted.text).toBe('')
  })

  it('maps missing question errors to 404', async () => {
    const { app, service } = createTestApp()
    vi.mocked(service.get).mockRejectedValue(
      new NotFoundError('Question not found.'),
    )

    const response = await request(app).get(`/api/v1/questions/${questionId}`)

    expect(response.status).toBe(404)
    expect(response.body).toMatchObject({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Question not found.' },
    })
  })
})
