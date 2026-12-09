import mongoose from 'mongoose'
import {
  CreateTechnologyInputSchema,
  MongoObjectIdSchema,
  UpdateTechnologyInputSchema,
} from '@developer-prep/shared'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConflictError, NotFoundError } from '../../common/app-error.ts'
import type { Technology } from '@developer-prep/shared'
import type { TechnologyRepository } from './technology.repository.ts'
import { TechnologyService } from './technology.service.ts'

const technologyId = MongoObjectIdSchema.parse('665000000000000000000001')
const now = '2026-12-09T12:00:00.000Z'

const technology: Technology = {
  id: technologyId,
  name: 'TypeScript',
  slug: 'typescript',
  isActive: true,
  createdAt: now,
  updatedAt: now,
}

function createRepository(
  overrides: Partial<TechnologyRepository> = {},
): TechnologyRepository {
  return {
    list: vi.fn().mockResolvedValue({ items: [technology], totalItems: 21 }),
    existsByName: vi.fn().mockResolvedValue(false),
    existsBySlug: vi.fn().mockResolvedValue(false),
    hasTopicReferences: vi.fn().mockResolvedValue(false),
    create: vi.fn().mockResolvedValue(technology),
    update: vi.fn().mockResolvedValue(technology),
    delete: vi.fn().mockResolvedValue(true),
    ...overrides,
  }
}

describe('TechnologyService', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('creates a normalized slug and returns consistent pagination metadata', async () => {
    const repository = createRepository()
    const service = new TechnologyService(repository)

    await expect(
      service.create(
        CreateTechnologyInputSchema.parse({
          name: ' TypeScript ',
          description: ' Typed JavaScript ',
        }),
      ),
    ).resolves.toEqual(technology)
    expect(repository.create).toHaveBeenCalledWith({
      name: 'TypeScript',
      slug: 'typescript',
      description: 'Typed JavaScript',
    })

    await expect(service.list({ page: 2, pageSize: 10 })).resolves.toEqual({
      items: [technology],
      pagination: {
        page: 2,
        pageSize: 10,
        totalItems: 21,
        totalPages: 3,
      },
    })
    expect(repository.list).toHaveBeenCalledWith(10, 10)
  })

  it('rejects duplicate names and slugs before writing', async () => {
    const duplicateNameRepository = createRepository({
      existsByName: vi.fn().mockResolvedValue(true),
    })
    const duplicateNameService = new TechnologyService(duplicateNameRepository)

    await expect(
      duplicateNameService.create({ name: 'TypeScript' }),
    ).rejects.toBeInstanceOf(ConflictError)
    expect(duplicateNameRepository.create).not.toHaveBeenCalled()

    const duplicateSlugRepository = createRepository({
      existsBySlug: vi.fn().mockResolvedValue(true),
    })
    const duplicateSlugService = new TechnologyService(duplicateSlugRepository)

    await expect(
      duplicateSlugService.create({ name: 'TypeScript' }),
    ).rejects.toBeInstanceOf(ConflictError)
    expect(duplicateSlugRepository.create).not.toHaveBeenCalled()
  })

  it('maps concurrent duplicate-key writes to a conflict response', async () => {
    const duplicateKeyError = new mongoose.mongo.MongoServerError({
      message: 'duplicate key',
      code: 11000,
    })
    const service = new TechnologyService(
      createRepository({
        create: vi.fn().mockRejectedValue(duplicateKeyError),
      }),
    )

    await expect(service.create({ name: 'TypeScript' })).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    })
  })

  it('updates activity and regenerates slug when the name changes', async () => {
    const repository = createRepository()
    const service = new TechnologyService(repository)

    await service.update(
      technologyId,
      UpdateTechnologyInputSchema.parse({
        name: 'Node.js',
        isActive: false,
      }),
    )

    expect(repository.existsByName).toHaveBeenCalledWith(
      'Node.js',
      technologyId,
    )
    expect(repository.existsBySlug).toHaveBeenCalledWith(
      'node-js',
      technologyId,
    )
    expect(repository.update).toHaveBeenCalledWith(technologyId, {
      name: 'Node.js',
      slug: 'node-js',
      isActive: false,
    })
  })

  it('reports a missing technology when deleting', async () => {
    const service = new TechnologyService(
      createRepository({ delete: vi.fn().mockResolvedValue(false) }),
    )

    await expect(service.delete(technologyId)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })

  it('prevents deleting a technology that has topics', async () => {
    const repository = createRepository({
      hasTopicReferences: vi.fn().mockResolvedValue(true),
    })
    const service = new TechnologyService(repository)

    await expect(service.delete(technologyId)).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    })
    expect(repository.delete).not.toHaveBeenCalled()
  })
})
