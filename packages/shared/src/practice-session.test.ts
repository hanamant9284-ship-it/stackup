import { describe, expect, it } from 'vitest'
import {
  CreatePracticeSessionInputSchema,
  PracticeEligibleQuestionCountQuerySchema,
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
})
