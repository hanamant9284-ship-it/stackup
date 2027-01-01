import { describe, expect, it } from 'vitest'
import { QuestionModel } from './question.model.ts'

const validQuestion = {
  title: 'What is a closure?',
  technologyId: '665000000000000000000001',
  topicId: '665000000000000000000002',
  difficulty: 'MEDIUM',
}

describe('QuestionModel', () => {
  it('applies defaults, trims the title, and permits an empty answer', async () => {
    const question = new QuestionModel({
      ...validQuestion,
      title: '  What is a closure?  ',
      answer: {
        content: '',
        shortAnswer: 'A function with its lexical environment.',
        mainPoints: 'Function; lexical scope',
        memoryMap: 'Function -> scope -> captured variables',
      },
    })

    await expect(question.validate()).resolves.toBeUndefined()
    expect(question.title).toBe('What is a closure?')
    expect(question.tagIds).toEqual([])
    expect(question.status).toBe('ACTIVE')
    expect(question.isCompleted).toBe(false)
    expect(question.answer?.content).toBe('')
    expect(question.answer?.format).toBe('MARKDOWN')
    expect(question.answer?.shortAnswer).toBe(
      'A function with its lexical environment.',
    )
    expect(question.answer?.mainPoints).toBe('Function; lexical scope')
    expect(question.answer?.memoryMap).toBe(
      'Function -> scope -> captured variables',
    )
  })

  it('requires title, technology, topic, and difficulty', async () => {
    const question = new QuestionModel({})

    await expect(question.validate()).rejects.toMatchObject({
      errors: {
        title: expect.anything(),
        technologyId: expect.anything(),
        topicId: expect.anything(),
        difficulty: expect.anything(),
      },
    })
  })

  it('requires answer content when an answer object is present', async () => {
    const question = new QuestionModel({
      ...validQuestion,
      answer: {},
    })

    await expect(question.validate()).rejects.toMatchObject({
      errors: { 'answer.content': expect.anything() },
    })
  })

  it('enforces the question indexes and enum values', async () => {
    const indexes = QuestionModel.schema.indexes()

    expect(indexes).toContainEqual([{ status: 1, updatedAt: -1 }, {}])
    expect(indexes).toContainEqual([{ technologyId: 1, topicId: 1 }, {}])
    expect(indexes).toContainEqual([{ tagIds: 1 }, {}])

    const invalidQuestion = new QuestionModel({
      ...validQuestion,
      difficulty: 'IMPOSSIBLE',
      status: 'DELETED',
      answer: { content: 'Answer', format: 'HTML' },
    })
    await expect(invalidQuestion.validate()).rejects.toMatchObject({
      errors: {
        difficulty: expect.anything(),
        status: expect.anything(),
        'answer.format': expect.anything(),
      },
    })
  })
})
