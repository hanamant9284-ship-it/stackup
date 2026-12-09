import mongoose from 'mongoose'
import { describe, expect, it } from 'vitest'
import { PracticeSessionModel } from './practice-session.model.ts'

const questionId = new mongoose.Types.ObjectId()

function practiceQuestion(overrides: Record<string, unknown> = {}) {
  return {
    questionId,
    title: 'Explain closures',
    technologyId: new mongoose.Types.ObjectId(),
    topicId: new mongoose.Types.ObjectId(),
    difficulty: 'MEDIUM',
    tagIds: [],
    status: 'PENDING',
    ...overrides,
  }
}

function practiceSession(questions: ReturnType<typeof practiceQuestion>[]) {
  return new PracticeSessionModel({
    status: 'IN_PROGRESS',
    topicIds: [],
    difficulty: 'ALL',
    questionCount: '5',
    currentQuestionIndex: 0,
    questions,
  })
}

describe('PracticeSession model', () => {
  it('rejects duplicate question IDs and answered attempts without confidence', async () => {
    await expect(
      practiceSession([practiceQuestion(), practiceQuestion()]).validate(),
    ).rejects.toMatchObject({
      errors: { questions: expect.anything() },
    })

    await expect(
      practiceSession([practiceQuestion({ status: 'ANSWERED' })]).validate(),
    ).rejects.toMatchObject({
      errors: { 'questions.0.confidence': expect.anything() },
    })
  })

  it('accepts a confidence-rated answer and a skipped attempt', async () => {
    const document = practiceSession([
      practiceQuestion({
        status: 'ANSWERED',
        confidence: 'L3',
        revealedAt: new Date(),
      }),
      practiceQuestion({
        questionId: new mongoose.Types.ObjectId(),
        status: 'SKIPPED',
      }),
    ])

    await expect(document.validate()).resolves.toBeUndefined()
  })
})
