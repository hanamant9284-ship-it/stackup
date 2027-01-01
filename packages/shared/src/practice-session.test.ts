import { describe, expect, it } from 'vitest'
import {
  CreatePracticeSessionInputSchema,
  PracticeEligibleQuestionCountQuerySchema,
  PracticeFlashcardDeckQuerySchema,
  PracticeFlashcardDeckSchema,
  PracticeMetricsSchema,
  PracticeSessionSchema,
} from './practice-session.ts'

const sessionId = '665000000000000000000001'
const questionId = '665000000000000000000002'
const technologyId = '665000000000000000000003'
const topicId = '665000000000000000000004'
const anotherTopicId = '665000000000000000000005'
const timestamp = '2026-12-10T00:00:00.000Z'

function createSession(questions: unknown[]) {
  return PracticeSessionSchema.safeParse({
    id: sessionId,
    status: 'IN_PROGRESS',
    topicIds: [topicId],
    difficulty: 'ALL',
    questionCount: '5',
    currentQuestionIndex: 0,
    questions,
    createdAt: timestamp,
    updatedAt: timestamp,
  })
}

const question = {
  questionId,
  title: 'Explain closures',
  technologyId,
  topicId,
  difficulty: 'MEDIUM',
  tagIds: [],
  status: 'PENDING',
}

describe('practice session contracts', () => {
  it('defaults the setup and accepts comma-separated unique topic filters', () => {
    expect(CreatePracticeSessionInputSchema.parse({})).toEqual({
      topicIds: [],
      difficulty: 'ALL',
      questionCount: '10',
    })
    expect(
      PracticeEligibleQuestionCountQuerySchema.parse({
        topicIds: `${topicId},${anotherTopicId}`,
        difficulty: 'HARD',
      }),
    ).toEqual({
      topicIds: [topicId, anotherTopicId],
      difficulty: 'HARD',
    })
    expect(
      CreatePracticeSessionInputSchema.safeParse({
        topicIds: [topicId, topicId],
      }).success,
    ).toBe(false)
  })

  it('validates flashcard deck filters and excludes answer content from cards', () => {
    expect(
      PracticeFlashcardDeckQuerySchema.parse({
        topicIds: topicId,
        difficulty: 'MEDIUM',
        questionCount: '5',
      }),
    ).toEqual({
      topicIds: [topicId],
      difficulty: 'MEDIUM',
      questionCount: '5',
    })
    expect(
      PracticeFlashcardDeckSchema.safeParse([
        { questionId, title: 'Explain closures' },
      ]).success,
    ).toBe(true)
    expect(
      PracticeFlashcardDeckSchema.safeParse([
        {
          questionId,
          title: 'Explain closures',
          answer: { shortAnswer: 'A function with its captured scope.' },
        },
      ]).success,
    ).toBe(false)
  })

  it('rejects duplicate question snapshots and inconsistent confidence status', () => {
    expect(createSession([question, question]).success).toBe(false)
    expect(createSession([{ ...question, status: 'ANSWERED' }]).success).toBe(
      false,
    )
    expect(
      createSession([{ ...question, status: 'ANSWERED', confidence: 'L3' }])
        .success,
    ).toBe(true)
  })

  it('validates aggregate metrics and seven recent activity days', () => {
    const metrics = {
      totalSessions: 1,
      completedSessions: 1,
      inProgressSessions: 0,
      totalQuestions: 2,
      answeredQuestions: 1,
      skippedQuestions: 0,
      pendingQuestions: 1,
      confidenceDistribution: { L1: 0, L2: 1, L3: 0, L4: 0 },
      recentActivity: Array.from({ length: 7 }, (_, index) => ({
        date: `2026-12-${String(index + 9).padStart(2, '0')}`,
        sessionsStarted: index === 6 ? 1 : 0,
      })),
    }

    expect(PracticeMetricsSchema.parse(metrics)).toEqual(metrics)
    expect(
      PracticeMetricsSchema.safeParse({
        ...metrics,
        recentActivity: metrics.recentActivity.slice(1),
      }).success,
    ).toBe(false)
  })
})
