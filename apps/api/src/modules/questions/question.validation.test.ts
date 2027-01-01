import {
  CreateQuestionInputSchema,
  MongoObjectIdSchema,
  QuestionListItemSchema,
} from '@developer-prep/shared'
import { describe, expect, it } from 'vitest'
import {
  createQuestionRequestSchemas,
  validateQuestionTopicAssociation,
} from './question.validation.ts'

const technologyId = '665000000000000000000001'
const topicId = '665000000000000000000002'

describe('question validation', () => {
  it('validates creation defaults and accepts an empty answer', () => {
    const input = {
      title: '  Explain closures  ',
      technologyId,
      topicId,
      difficulty: 'EASY',
      answer: { content: '' },
    }

    expect(createQuestionRequestSchemas.body).toBe(CreateQuestionInputSchema)
    expect(createQuestionRequestSchemas.body.parse(input)).toEqual({
      ...input,
      title: 'Explain closures',
      tagNames: [],
      answer: { content: '', format: 'MARKDOWN' },
    })
  })

  it('accepts multiple tag references and the plain-text answer format', () => {
    const parsed = CreateQuestionInputSchema.parse({
      title: 'Explain closures',
      technologyId,
      topicId,
      difficulty: 'HARD',
      tagNames: ['Senior Level', 'Performance'],
      answer: {
        content: 'A closure retains lexical scope.',
        format: 'PLAIN_TEXT',
        shortAnswer: 'A function plus the scope it captured.',
        mainPoints: 'Function; captured variables',
        memoryMap: 'Function -> lexical scope -> captured bindings',
      },
    })

    expect(parsed.tagNames).toHaveLength(2)
    expect(parsed.answer).toEqual({
      content: 'A closure retains lexical scope.',
      format: 'PLAIN_TEXT',
      shortAnswer: 'A function plus the scope it captured.',
      mainPoints: 'Function; captured variables',
      memoryMap: 'Function -> lexical scope -> captured bindings',
    })
  })

  it('rejects answer content in list items', () => {
    expect(
      QuestionListItemSchema.safeParse({
        id: '665000000000000000000003',
        title: 'Explain closures',
        technologyId,
        topicId,
        difficulty: 'MEDIUM',
        tagIds: [],
        hasAnswer: true,
        status: 'ACTIVE',
        createdAt: '2026-12-10T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
        answer: { content: 'Must not be returned.', format: 'MARKDOWN' },
      }).success,
    ).toBe(false)
  })

  it('rejects missing required fields, malformed references, and unsupported fields', () => {
    expect(CreateQuestionInputSchema.safeParse({}).success).toBe(false)
    expect(
      CreateQuestionInputSchema.safeParse({
        title: '   ',
        technologyId,
        topicId,
        difficulty: 'MEDIUM',
      }).success,
    ).toBe(false)
    expect(
      CreateQuestionInputSchema.safeParse({
        title: 'Closures',
        technologyId: 'invalid',
        topicId,
        difficulty: 'MEDIUM',
      }).success,
    ).toBe(false)
    expect(
      CreateQuestionInputSchema.safeParse({
        title: 'Closures',
        technologyId,
        topicId,
        difficulty: 'MEDIUM',
        status: 'ARCHIVED',
        extra: true,
      }).success,
    ).toBe(false)
  })

  it('validates that the selected topic belongs to the selected technology', () => {
    const validate = (
      selectedTechnologyId: string,
      topicTechnologyId: string,
    ) =>
      validateQuestionTopicAssociation.safeParse({
        technologyId: selectedTechnologyId,
        topicTechnologyId,
      })

    expect(validate(technologyId, technologyId).success).toBe(true)
    expect(
      validate(
        technologyId,
        MongoObjectIdSchema.parse('665000000000000000000003'),
      ).success,
    ).toBe(false)
  })
})
