import mongoose from 'mongoose'
import { MongoObjectIdSchema, type Tag } from '@developer-prep/shared'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConflictError, NotFoundError } from '../../common/app-error.ts'
import type { TagRepository } from './tag.repository.ts'
import { TagService } from './tag.service.ts'

const tagId = MongoObjectIdSchema.parse('665000000000000000000001')
const anotherTagId = MongoObjectIdSchema.parse('665000000000000000000002')
const now = '2026-12-10T00:00:00.000Z'
const tag: Tag = {
  id: tagId,
  name: 'Senior Level',
  normalizedName: 'senior-level',
  createdAt: now,
}

function createRepository(
  overrides: Partial<TagRepository> = {},
): TagRepository {
  return {
    list: vi.fn().mockResolvedValue({ items: [tag], totalItems: 1 }),
    findById: vi.fn().mockResolvedValue(tag),
    existsByNormalizedName: vi.fn().mockResolvedValue(false),
    resolveByNames: vi.fn().mockImplementation((records) =>
      Promise.resolve(
        records.map(
          (
            record: { name: string; normalizedName: string },
            index: number,
          ) => ({
            ...tag,
            id: index === 0 ? tagId : anotherTagId,
            name: record.name,
            normalizedName: record.normalizedName,
          }),
        ),
      ),
    ),
    hasQuestionReferences: vi.fn().mockResolvedValue(false),
    create: vi.fn().mockResolvedValue(tag),
    update: vi.fn().mockResolvedValue(tag),
    delete: vi.fn().mockResolvedValue(true),
    ...overrides,
  }
}

describe('TagService', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('normalizes names before storing and rejects case-insensitive duplicates', async () => {
    const repository = createRepository()
    const service = new TagService(repository)

    await expect(service.create({ name: 'Senior Level' })).resolves.toEqual(tag)
    expect(repository.create).toHaveBeenCalledWith({
      name: 'Senior Level',
      normalizedName: 'senior-level',
    })

    const duplicateRepository = createRepository({
      existsByNormalizedName: vi.fn().mockResolvedValue(true),
    })
    await expect(
      new TagService(duplicateRepository).create({ name: 'SENIOR-level' }),
    ).rejects.toBeInstanceOf(ConflictError)
    expect(duplicateRepository.create).not.toHaveBeenCalled()
  })

  it('supports normalized prefix search and paginated listing', async () => {
    const repository = createRepository()
    const service = new TagService(repository)

    await service.list({
      page: 2,
      pageSize: 5,
      search: ' Production Debugging ',
    })

    expect(repository.list).toHaveBeenCalledWith(5, 5, 'production-debugging')

    await expect(
      service.list({ page: 1, pageSize: 10, search: '!!!' }),
    ).resolves.toMatchObject({
      items: [],
      pagination: { totalItems: 0, totalPages: 0 },
    })
    expect(repository.list).toHaveBeenCalledTimes(1)
  })

  it('resolves tag names to unique normalized IDs and upserts missing names', async () => {
    const repository = createRepository()
    const service = new TagService(repository)

    await expect(
      service.resolveNames(['Senior Level', ' senior-level ', 'Architecture']),
    ).resolves.toEqual([tagId, anotherTagId])
    expect(repository.resolveByNames).toHaveBeenCalledWith([
      { name: 'Senior Level', normalizedName: 'senior-level' },
      { name: 'Architecture', normalizedName: 'architecture' },
    ])
  })

  it('renames tags with a new normalized name and checks uniqueness', async () => {
    const repository = createRepository()
    const service = new TagService(repository)

    await service.update(tagId, { name: 'Performance' })

    expect(repository.existsByNormalizedName).toHaveBeenCalledWith(
      'performance',
      tagId,
    )
    expect(repository.update).toHaveBeenCalledWith(tagId, {
      name: 'Performance',
      normalizedName: 'performance',
    })
  })

  it('blocks deletion while a question uses the tag', async () => {
    const repository = createRepository({
      hasQuestionReferences: vi.fn().mockResolvedValue(true),
    })

    await expect(
      new TagService(repository).delete(tagId),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' })
    expect(repository.delete).not.toHaveBeenCalled()
  })

  it('reports missing tags and maps duplicate-key races to conflicts', async () => {
    const missingRepository = createRepository({
      findById: vi.fn().mockResolvedValue(null),
    })
    await expect(
      new TagService(missingRepository).delete(tagId),
    ).rejects.toBeInstanceOf(NotFoundError)

    const duplicateKeyError = new mongoose.mongo.MongoServerError({
      message: 'duplicate key',
      code: 11000,
    })
    const duplicateRepository = createRepository({
      create: vi.fn().mockRejectedValue(duplicateKeyError),
    })
    await expect(
      new TagService(duplicateRepository).create({ name: 'Senior Level' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' })
  })
})
