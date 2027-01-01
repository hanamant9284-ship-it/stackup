import {
  CreateQuestionInputSchema,
  MongoObjectIdSchema,
  QuestionListQuerySchema,
  QuestionTopicAssociationSchema,
  QuestionAnswerInputSchema,
  UpdateQuestionInputSchema,
} from '@developer-prep/shared'
import type { Question, QuestionListItem } from '@developer-prep/shared'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotFoundError, ValidationError } from '../../common/app-error.ts'
import type { QuestionRepository } from './question.repository.ts'
import { QuestionService } from './question.service.ts'
import type { QuestionTagResolver } from './question.service.ts'

const technologyId = MongoObjectIdSchema.parse('665000000000000000000001')
const topicId = MongoObjectIdSchema.parse('665000000000000000000002')
const questionId = MongoObjectIdSchema.parse('665000000000000000000003')
const tagId = MongoObjectIdSchema.parse('665000000000000000000004')
const anotherTagId = MongoObjectIdSchema.parse('665000000000000000000005')
const now = '2026-12-10T00:00:00.000Z'

const question: Question = {
  id: questionId,
  title: 'Explain closures',
  technologyId,
  topicId,
  difficulty: 'MEDIUM',
  tagIds: [tagId],
  answer: { content: 'A closure retains lexical scope.', format: 'MARKDOWN' },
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
  createdAt: now,
  updatedAt: now,
}

function createRepository(
  overrides: Partial<QuestionRepository> = {},
): QuestionRepository {
  return {
    list: vi.fn().mockResolvedValue({
      items: [questionListItem],
      totalItems: 21,
    }),
    listPrivate: vi.fn().mockResolvedValue({
      items: [questionListItem],
      totalItems: 21,
    }),
    findById: vi.fn().mockResolvedValue(question),
    findPrivateById: vi.fn().mockResolvedValue(question),
    technologyExists: vi.fn().mockResolvedValue(true),
    topicTechnologyId: vi.fn().mockResolvedValue(technologyId),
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
    deletePrivate: vi.fn().mockResolvedValue(true),
    delete: vi.fn().mockResolvedValue(true),
    ...overrides,
  }
}

function createTagResolver(
  overrides: Partial<QuestionTagResolver> = {},
): QuestionTagResolver {
  return {
    resolveNames: vi.fn().mockResolvedValue([tagId, anotherTagId]),
    ...overrides,
  }
}

describe('QuestionService', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('passes validated server-side filters and builds limit pagination metadata', async () => {
    const repository = createRepository()
    const service = new QuestionService(repository)
    const query = QuestionListQuerySchema.parse({
      technologyId,
      topicId,
      difficulty: 'HARD',
      tagIds: `${tagId},${anotherTagId}`,
      answerStatus: 'ANSWERED',
      search: 'Closure',
      sortBy: 'title',
      sortOrder: 'asc',
      page: '2',
      limit: '5',
    })

    await expect(service.list(query)).resolves.toEqual({
      items: [questionListItem],
      pagination: {
        page: 2,
        limit: 5,
        totalItems: 21,
        totalPages: 5,
      },
    })
    expect(repository.list).toHaveBeenCalledWith(query, 5)
  })

  it('validates topic ownership before resolving names and creating a question', async () => {
    const repository = createRepository()
    const tagResolver = createTagResolver()
    const service = new QuestionService(repository, tagResolver)
    const input = CreateQuestionInputSchema.parse({
      title: ' Explain closures ',
      technologyId,
      topicId,
      difficulty: 'MEDIUM',
      tagNames: ['Senior Level', 'Performance'],
      answer: { content: '' },
    })

    await expect(service.create(input)).resolves.toEqual(question)
    expect(repository.technologyExists).toHaveBeenCalledWith(technologyId)
    expect(repository.topicTechnologyId).toHaveBeenCalledWith(topicId)
    expect(tagResolver.resolveNames).toHaveBeenCalledWith([
      'Senior Level',
      'Performance',
    ])
    expect(repository.create).toHaveBeenCalledWith({
      title: 'Explain closures',
      technologyId,
      topicId,
      difficulty: 'MEDIUM',
      tagIds: [tagId, anotherTagId],
      answer: { content: '', format: 'MARKDOWN' },
    })
  })

  it('rejects missing references and a topic owned by a different technology', async () => {
    const missingTechnologyRepository = createRepository({
      technologyExists: vi.fn().mockResolvedValue(false),
    })
    const service = new QuestionService(missingTechnologyRepository)
    const input = CreateQuestionInputSchema.parse({
      title: 'Closures',
      technologyId,
      topicId,
      difficulty: 'EASY',
    })

    await expect(service.create(input)).rejects.toBeInstanceOf(NotFoundError)
    expect(missingTechnologyRepository.create).not.toHaveBeenCalled()

    const missingTopicRepository = createRepository({
      topicTechnologyId: vi.fn().mockResolvedValue(null),
    })
    await expect(
      new QuestionService(missingTopicRepository).create(input),
    ).rejects.toMatchObject({
      statusCode: 404,
      message: 'Topic not found.',
    })

    const mismatchedTopicRepository = createRepository({
      topicTechnologyId: vi
        .fn()
        .mockResolvedValue(
          MongoObjectIdSchema.parse('665000000000000000000006'),
        ),
    })
    const mismatchedService = new QuestionService(mismatchedTopicRepository)
    await expect(mismatchedService.create(input)).rejects.toBeInstanceOf(
      ValidationError,
    )
    expect(
      QuestionTopicAssociationSchema.safeParse({
        technologyId,
        topicTechnologyId: MongoObjectIdSchema.parse(
          '665000000000000000000006',
        ),
      }).success,
    ).toBe(false)
  })

  it('updates references, tags, and answer while preserving omitted fields', async () => {
    const repository = createRepository()
    const tagResolver = createTagResolver()
    const service = new QuestionService(repository, tagResolver)

    await service.update(
      questionId,
      UpdateQuestionInputSchema.parse({
        title: 'Updated closure question',
        tagNames: ['Architecture'],
        status: 'ACTIVE',
      }),
    )
    expect(repository.update).toHaveBeenCalledWith(questionId, {
      title: 'Updated closure question',
      status: 'ACTIVE',
      tagIds: [tagId, anotherTagId],
    })
    expect(repository.technologyExists).not.toHaveBeenCalled()

    await service.updateAnswer(
      questionId,
      QuestionAnswerInputSchema.parse({
        content: '',
        shortAnswer: 'A function with its lexical environment.',
        mainPoints: 'Function; captured variables',
        memoryMap: 'Function -> scope -> captured bindings',
      }),
    )
    expect(repository.updateAnswer).toHaveBeenCalledWith(questionId, {
      content: '',
      format: 'MARKDOWN',
      shortAnswer: 'A function with its lexical environment.',
      mainPoints: 'Function; captured variables',
      memoryMap: 'Function -> scope -> captured bindings',
    })
  })

  it('archives and deletes questions and reports missing records', async () => {
    const repository = createRepository()
    const service = new QuestionService(repository)

    await expect(service.archive(questionId)).resolves.toMatchObject({
      status: 'ARCHIVED',
    })
    await expect(service.delete(questionId)).resolves.toBeUndefined()
    expect(repository.archive).toHaveBeenCalledWith(questionId)
    expect(repository.delete).toHaveBeenCalledWith(questionId)

    const missingRepository = createRepository({
      findById: vi.fn().mockResolvedValue(null),
      archive: vi.fn().mockResolvedValue(null),
      delete: vi.fn().mockResolvedValue(false),
    })
    const missingService = new QuestionService(missingRepository)
    await expect(missingService.get(questionId)).rejects.toBeInstanceOf(
      NotFoundError,
    )
    await expect(
      missingService.update(questionId, { title: 'New title' }),
    ).rejects.toBeInstanceOf(NotFoundError)
    await expect(missingService.archive(questionId)).rejects.toBeInstanceOf(
      NotFoundError,
    )
    await expect(missingService.delete(questionId)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })
})
