import express from 'express'
import request from 'supertest'
import {
  MongoObjectIdSchema,
  PracticeSessionSchema,
} from '@developer-prep/shared'
import type { PracticeQuestion } from '@developer-prep/shared'
import { describe, expect, it, vi } from 'vitest'
import { errorHandler } from '../../middleware/error-handler.ts'
import { notFoundHandler } from '../../middleware/not-found.ts'
import type { PracticeSessionOperations } from './practice-session.service.ts'
import { createPracticeSessionRouter } from './practice-session.routes.ts'

const sessionId = MongoObjectIdSchema.parse('665000000000000000000001')
const questionId = MongoObjectIdSchema.parse('665000000000000000000002')
const technologyId = MongoObjectIdSchema.parse('665000000000000000000003')
const topicId = MongoObjectIdSchema.parse('665000000000000000000004')
const timestamp = '2026-12-10T00:00:00.000Z'
const questionSnapshot = {
  questionId,
  title: 'Explain closures',
  technologyId,
  topicId,
  difficulty: 'MEDIUM' as const,
  tagIds: [],
  status: 'PENDING' as const,
}
const session = PracticeSessionSchema.parse({
  id: sessionId,
  status: 'IN_PROGRESS',
  topicIds: [topicId],
  difficulty: 'ALL',
  questionCount: '5',
  currentQuestionIndex: 0,
  questions: [questionSnapshot],
  createdAt: timestamp,
  updatedAt: timestamp,
})
const hiddenPracticeQuestion: PracticeQuestion = questionSnapshot
const practiceQuestion: PracticeQuestion = {
  ...hiddenPracticeQuestion,
  answer: {
    content: 'A closure retains lexical scope.',
    format: 'MARKDOWN',
    shortAnswer: 'A function with its captured scope.',
    mainPoints: 'Function; captured variables',
    memoryMap: 'Function -> scope -> captured bindings',
  },
}
const flashcards = [{ questionId, title: 'Explain closures' }]
const metrics = {
  totalSessions: 1,
  completedSessions: 1,
  inProgressSessions: 0,
  totalQuestions: 2,
  answeredQuestions: 1,
  skippedQuestions: 1,
  pendingQuestions: 0,
  confidenceDistribution: { L1: 1, L2: 0, L3: 0, L4: 0 },
  recentActivity: [
    { date: '2026-12-09', sessionsStarted: 0 },
    { date: '2026-12-10', sessionsStarted: 0 },
    { date: '2026-12-11', sessionsStarted: 0 },
    { date: '2026-12-12', sessionsStarted: 0 },
    { date: '2026-12-13', sessionsStarted: 0 },
    { date: '2026-12-14', sessionsStarted: 0 },
    { date: '2026-12-15', sessionsStarted: 1 },
  ],
}

function createTestApp() {
  const service: PracticeSessionOperations = {
    listInProgress: vi.fn().mockResolvedValue([]),
    metrics: vi.fn().mockResolvedValue(metrics),
    countEligibleQuestions: vi.fn().mockResolvedValue({ count: 8 }),
    countEligibleFlashcards: vi.fn().mockResolvedValue({ count: 3 }),
    selectFlashcards: vi.fn().mockResolvedValue(flashcards),
    create: vi.fn().mockResolvedValue(session),
    get: vi.fn().mockResolvedValue(session),
    getQuestion: vi.fn().mockResolvedValue(hiddenPracticeQuestion),
    revealQuestion: vi.fn().mockResolvedValue(practiceQuestion),
    updateAttempt: vi.fn().mockResolvedValue(session),
    updateProgress: vi.fn().mockResolvedValue(session),
    complete: vi.fn().mockResolvedValue({
      sessionId,
      totalQuestions: 1,
      answeredQuestions: 0,
      skippedQuestions: 0,
      pendingQuestions: 1,
      answersRevealed: 0,
      confidenceDistribution: { L1: 0, L2: 0, L3: 0, L4: 0 },
      questions: [questionSnapshot],
      questionsToReview: [],
    }),
    summary: vi.fn().mockResolvedValue({
      sessionId,
      totalQuestions: 1,
      answeredQuestions: 0,
      skippedQuestions: 0,
      pendingQuestions: 1,
      answersRevealed: 0,
      confidenceDistribution: { L1: 0, L2: 0, L3: 0, L4: 0 },
      questions: [questionSnapshot],
      questionsToReview: [],
    }),
  }
  const app = express()
  app.use(express.json())
  app.use('/api/v1/practice-sessions', createPracticeSessionRouter(service))
  app.use(notFoundHandler)
  app.use(errorHandler)
  return { app, service }
}

describe('practice session routes', () => {
  it('returns practice progress metrics', async () => {
    const { app, service } = createTestApp()
    const response = await request(app).get('/api/v1/practice-sessions/metrics')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ success: true, data: metrics })
    expect(service.metrics).toHaveBeenCalledOnce()
  })

  it('creates a session with validated defaults and lists resumable sessions', async () => {
    const { app, service } = createTestApp()
    const created = await request(app)
      .post('/api/v1/practice-sessions')
      .send({})
    const listed = await request(app).get('/api/v1/practice-sessions')
    const count = await request(app).get(
      `/api/v1/practice-sessions/eligible-count?topicIds=${topicId}&difficulty=MEDIUM`,
    )
    const flashcardCount = await request(app).get(
      `/api/v1/practice-sessions/flashcards/count?topicIds=${topicId}&difficulty=MEDIUM`,
    )
    const deck = await request(app).get(
      `/api/v1/practice-sessions/flashcards?topicIds=${topicId}&difficulty=MEDIUM&questionCount=5`,
    )

    expect(created.status).toBe(201)
    expect(created.body).toEqual({ success: true, data: session })
    expect(service.create).toHaveBeenCalledWith({
      topicIds: [],
      difficulty: 'ALL',
      questionCount: '10',
    })
    expect(listed.status).toBe(200)
    expect(count.status).toBe(200)
    expect(count.body.data.count).toBe(8)
    expect(flashcardCount.status).toBe(200)
    expect(flashcardCount.body.data.count).toBe(3)
    expect(deck.status).toBe(200)
    expect(deck.body.data).toEqual(flashcards)
    expect(service.countEligibleQuestions).toHaveBeenCalledWith({
      topicIds: [topicId],
      difficulty: 'MEDIUM',
    })
    expect(service.countEligibleFlashcards).toHaveBeenCalledWith({
      topicIds: [topicId],
      difficulty: 'MEDIUM',
    })
    expect(service.selectFlashcards).toHaveBeenCalledWith({
      topicIds: [topicId],
      difficulty: 'MEDIUM',
      questionCount: '5',
    })
  })

  it('keeps answers hidden until reveal and validates attempt/progress requests', async () => {
    const { app, service } = createTestApp()
    const hidden = await request(app).get(
      `/api/v1/practice-sessions/${sessionId}/questions/${questionId}`,
    )
    const revealed = await request(app).post(
      `/api/v1/practice-sessions/${sessionId}/questions/${questionId}/reveal`,
    )
    const answered = await request(app)
      .patch(`/api/v1/practice-sessions/${sessionId}/questions/${questionId}`)
      .send({ confidence: 'L3' })
    const progress = await request(app)
      .patch(`/api/v1/practice-sessions/${sessionId}/progress`)
      .send({ currentQuestionIndex: 0 })
    const invalid = await request(app)
      .patch(`/api/v1/practice-sessions/${sessionId}/questions/${questionId}`)
      .send({ confidence: 'UNKNOWN' })

    expect(hidden.status).toBe(200)
    expect(hidden.body.data).not.toHaveProperty('answer')
    expect(revealed.status).toBe(200)
    expect(revealed.body.data.answer.content).toContain('closure')
    expect(revealed.body.data.answer).toMatchObject({
      shortAnswer: 'A function with its captured scope.',
      mainPoints: 'Function; captured variables',
      memoryMap: 'Function -> scope -> captured bindings',
    })
    expect(answered.status).toBe(200)
    expect(progress.status).toBe(200)
    expect(invalid.status).toBe(400)
    expect(service.updateAttempt).toHaveBeenCalledWith(sessionId, questionId, {
      confidence: 'L3',
    })
  })

  it('completes sessions and rejects malformed IDs and unknown payload fields', async () => {
    const { app, service } = createTestApp()
    const completed = await request(app).post(
      `/api/v1/practice-sessions/${sessionId}/complete`,
    )
    const malformedId = await request(app).get(
      '/api/v1/practice-sessions/not-an-id',
    )
    const unexpectedField = await request(app)
      .post('/api/v1/practice-sessions')
      .send({ topicIds: [], unknown: true })
    const invalidFlashcardFilter = await request(app).get(
      '/api/v1/practice-sessions/flashcards?questionCount=unlimited',
    )

    expect(completed.status).toBe(200)
    expect(completed.body.data.totalQuestions).toBe(1)
    expect(malformedId.status).toBe(400)
    expect(unexpectedField.status).toBe(400)
    expect(invalidFlashcardFilter.status).toBe(400)
    expect(service.create).not.toHaveBeenCalled()
  })
})
