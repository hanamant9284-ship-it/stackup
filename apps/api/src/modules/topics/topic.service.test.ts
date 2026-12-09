import mongoose from 'mongoose'
import {
  CreateTopicInputSchema,
  MongoObjectIdSchema,
  UpdateTopicInputSchema,
} from '@developer-prep/shared'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConflictError, NotFoundError } from '../../common/app-error.ts'
import type { Topic } from '@developer-prep/shared'
import type { TopicRepository } from './topic.repository.ts'
import { TopicService } from './topic.service.ts'

const technologyId = MongoObjectIdSchema.parse('665000000000000000000001')
const anotherTechnologyId = MongoObjectIdSchema.parse(
  '665000000000000000000003',
)
const topicId = MongoObjectIdSchema.parse('665000000000000000000002')
const now = '2026-12-09T12:00:00.000Z'

const topic: Topic = {
  id: topicId,
  technologyId,
  name: 'Event Loop',
  slug: 'event-loop',
  isActive: true,
  createdAt: now,
  updatedAt: now,
}

function createRepository(
  overrides: Partial<TopicRepository> = {},
): TopicRepository {
  return {
    list: vi.fn().mockResolvedValue({ items: [topic], totalItems: 21 }),
    findById: vi.fn().mockResolvedValue(topic),
    technologyExists: vi.fn().mockResolvedValue(true),
    existsByName: vi.fn().mockResolvedValue(false),
    existsBySlug: vi.fn().mockResolvedValue(false),
    hasQuestionReferences: vi.fn().mockResolvedValue(false),
    create: vi.fn().mockResolvedValue(topic),
    update: vi.fn().mockResolvedValue(topic),
    delete: vi.fn().mockResolvedValue(true),
    ...overrides,
  }
}

describe('TopicService', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('lists topics with pagination and an optional technology filter', async () => {
    const repository = createRepository()
    const service = new TopicService(repository)

    await expect(
      service.list({ page: 2, pageSize: 10, technologyId }),
    ).resolves.toEqual({
      items: [topic],
      pagination: {
        page: 2,
        pageSize: 10,
        totalItems: 21,
        totalPages: 3,
      },
    })
    expect(repository.technologyExists).toHaveBeenCalledWith(technologyId)
    expect(repository.list).toHaveBeenCalledWith(10, 10, technologyId)
  })

  it('rejects a missing technology filter and a missing parent on create', async () => {
    const missingTechnologyRepository = createRepository({
      technologyExists: vi.fn().mockResolvedValue(false),
    })
    const service = new TopicService(missingTechnologyRepository)

    await expect(
      service.list({ page: 1, pageSize: 20, technologyId }),
    ).rejects.toBeInstanceOf(NotFoundError)
    await expect(
      service.create({ technologyId, name: 'Closures' }),
    ).rejects.toBeInstanceOf(NotFoundError)
    expect(missingTechnologyRepository.create).not.toHaveBeenCalled()
  })

  it('creates a normalized slug and enforces scoped uniqueness', async () => {
    const repository = createRepository()
    const service = new TopicService(repository)

    await expect(
      service.create(
        CreateTopicInputSchema.parse({
          technologyId,
          name: ' Event Loop ',
          description: ' JavaScript task queues ',
        }),
      ),
    ).resolves.toEqual(topic)
    expect(repository.create).toHaveBeenCalledWith({
      technologyId,
      name: 'Event Loop',
      slug: 'event-loop',
      description: 'JavaScript task queues',
    })

    const duplicateRepository = createRepository({
      existsByName: vi.fn().mockResolvedValue(true),
    })
    await expect(
      new TopicService(duplicateRepository).create({
        technologyId,
        name: 'Event Loop',
      }),
    ).rejects.toBeInstanceOf(ConflictError)
    expect(duplicateRepository.create).not.toHaveBeenCalled()
  })

  it('updates topic ownership and regenerates the slug', async () => {
    const repository = createRepository()
    const service = new TopicService(repository)

    await service.update(
      topicId,
      UpdateTopicInputSchema.parse({
        technologyId: anotherTechnologyId,
        name: 'Async Iteration',
        isActive: false,
      }),
    )

    expect(repository.technologyExists).toHaveBeenCalledWith(
      anotherTechnologyId,
    )
    expect(repository.existsByName).toHaveBeenCalledWith(
      anotherTechnologyId,
      'Async Iteration',
      topicId,
    )
    expect(repository.existsBySlug).toHaveBeenCalledWith(
      anotherTechnologyId,
      'async-iteration',
      topicId,
    )
    expect(repository.update).toHaveBeenCalledWith(topicId, {
      technologyId: anotherTechnologyId,
      name: 'Async Iteration',
      slug: 'async-iteration',
      isActive: false,
    })
  })

  it('blocks deletion while questions reference a topic but allows deactivation', async () => {
    const repository = createRepository({
      hasQuestionReferences: vi.fn().mockResolvedValue(true),
    })
    const service = new TopicService(repository)

    await expect(service.delete(topicId)).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    })
    expect(repository.delete).not.toHaveBeenCalled()

    await expect(service.update(topicId, { isActive: false })).resolves.toEqual(
      topic,
    )
    expect(repository.update).toHaveBeenCalledWith(topicId, {
      isActive: false,
    })
  })

  it('reports missing topics and maps duplicate-key races to conflicts', async () => {
    const missingRepository = createRepository({
      findById: vi.fn().mockResolvedValue(null),
    })
    await expect(
      new TopicService(missingRepository).delete(topicId),
    ).rejects.toBeInstanceOf(NotFoundError)

    const duplicateKeyError = new mongoose.mongo.MongoServerError({
      message: 'duplicate key',
      code: 11000,
    })
    const duplicateRepository = createRepository({
      create: vi.fn().mockRejectedValue(duplicateKeyError),
    })
    await expect(
      new TopicService(duplicateRepository).create({
        technologyId,
        name: 'Event Loop',
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' })
  })
})
