import { afterEach, describe, expect, it, vi } from 'vitest'
import { MongoObjectIdSchema } from '@developer-prep/shared'
import {
  countEligiblePracticeQuestions,
  createPracticeSession,
  getPracticeSession,
  revealPracticeAnswer,
} from './practice-api'

const sessionId = MongoObjectIdSchema.parse('665000000000000000000001')
const questionId = MongoObjectIdSchema.parse('665000000000000000000002')
const technologyId = MongoObjectIdSchema.parse('665000000000000000000003')
const topicId = MongoObjectIdSchema.parse('665000000000000000000004')
const timestamp = '2026-12-10T00:00:00.000Z'
const session = {
  id: sessionId,
  status: 'IN_PROGRESS',
  topicIds: [topicId],
  difficulty: 'MEDIUM',
  questionCount: '5',
  currentQuestionIndex: 0,
  questions: [
    {
      questionId,
      title: 'Explain closures',
      technologyId,
      topicId,
      difficulty: 'MEDIUM',
      tagIds: [],
      status: 'PENDING',
    },
  ],
  createdAt: timestamp,
  updatedAt: timestamp,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('practice API client', () => {
  it('sends validated filters and session create requests', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ count: 6 }))
      .mockResolvedValueOnce(jsonResponse(session, 201))
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      countEligiblePracticeQuestions({
        topicIds: [topicId],
        difficulty: 'MEDIUM',
      }),
    ).resolves.toBe(6)
    await expect(
      createPracticeSession({
        topicIds: [topicId],
        difficulty: 'MEDIUM',
        questionCount: '5',
      }),
    ).resolves.toMatchObject({ id: sessionId })

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `/api/v1/practice-sessions/eligible-count?topicIds=${topicId}&difficulty=MEDIUM`,
    )
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/practice-sessions')
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({
        topicIds: [topicId],
        difficulty: 'MEDIUM',
        questionCount: '5',
      }),
    })
  })

  it('resumes saved state and reveals an answer through the dedicated endpoint', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(
        jsonResponse({
          ...session.questions[0],
          revealedAt: timestamp,
          answer: { content: 'A closure retains lexical scope.', format: 'MARKDOWN' },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    await expect(getPracticeSession(sessionId)).resolves.toMatchObject({
      currentQuestionIndex: 0,
    })
    await expect(
      revealPracticeAnswer(sessionId, questionId),
    ).resolves.toMatchObject({
      answer: { content: 'A closure retains lexical scope.' },
    })
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      `/api/v1/practice-sessions/${sessionId}/questions/${questionId}/reveal`,
    )
  })
})
