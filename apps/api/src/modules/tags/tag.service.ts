import { ConflictError, NotFoundError } from '../../common/app-error.ts'
import { isDuplicateKeyError } from '../../common/mongo-errors.ts'
import { normalizeTagName } from '@developer-prep/shared'
import type {
  CreateTagInput,
  MongoObjectId,
  Tag,
  TagListData,
  TagListQuery,
  UpdateTagInput,
} from '@developer-prep/shared'
import { tagRepository } from './tag.repository.ts'
import type { TagRepository, TagRecord } from './tag.repository.ts'

export interface TagOperations {
  list(query: TagListQuery): Promise<TagListData>
  create(input: CreateTagInput): Promise<Tag>
  resolveNames(names: string[]): Promise<MongoObjectId[]>
  update(id: MongoObjectId, input: UpdateTagInput): Promise<Tag>
  delete(id: MongoObjectId): Promise<void>
}

export class TagService implements TagOperations {
  private readonly repository: TagRepository

  constructor(repository: TagRepository = tagRepository) {
    this.repository = repository
  }

  async list(query: TagListQuery): Promise<TagListData> {
    const skip = (query.page - 1) * query.pageSize
    const normalizedPrefix = query.search
      ? normalizeTagName(query.search)
      : undefined
    if (query.search !== undefined && !normalizedPrefix) {
      return {
        items: [],
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          totalItems: 0,
          totalPages: 0,
        },
      }
    }
    const { items, totalItems } = await this.repository.list(
      skip,
      query.pageSize,
      normalizedPrefix,
    )
    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / query.pageSize),
      },
    }
  }

  async create(input: CreateTagInput): Promise<Tag> {
    const name = input.name.trim()
    const normalizedName = normalizeTagName(name)
    await this.ensureUnique(normalizedName)
    const record: TagRecord = { name, normalizedName }
    return this.mapDuplicateKeyError(() => this.repository.create(record))
  }

  async resolveNames(names: string[]): Promise<MongoObjectId[]> {
    const recordsByNormalizedName = new Map<string, TagRecord>()
    for (const rawName of names) {
      const name = rawName.trim()
      const normalizedName = normalizeTagName(name)
      if (!recordsByNormalizedName.has(normalizedName)) {
        recordsByNormalizedName.set(normalizedName, { name, normalizedName })
      }
    }

    const tags = await this.repository.resolveByNames([
      ...recordsByNormalizedName.values(),
    ])
    return tags.map((tag) => tag.id)
  }

  async update(id: MongoObjectId, input: UpdateTagInput): Promise<Tag> {
    const existing = await this.repository.findById(id)
    if (!existing) {
      throw new NotFoundError('Tag not found.')
    }

    const name = input.name.trim()
    const normalizedName = normalizeTagName(name)
    await this.ensureUnique(normalizedName, id)
    const tag = await this.mapDuplicateKeyError(() =>
      this.repository.update(id, { name, normalizedName }),
    )
    if (!tag) {
      throw new NotFoundError('Tag not found.')
    }
    return tag
  }

  async delete(id: MongoObjectId): Promise<void> {
    if (!(await this.repository.findById(id))) {
      throw new NotFoundError('Tag not found.')
    }
    if (await this.repository.hasQuestionReferences(id)) {
      throw new ConflictError('Cannot delete a tag that is used by questions.')
    }
    if (!(await this.repository.delete(id))) {
      throw new NotFoundError('Tag not found.')
    }
  }

  private async ensureUnique(
    normalizedName: string,
    excludingId?: MongoObjectId,
  ): Promise<void> {
    if (
      await this.repository.existsByNormalizedName(normalizedName, excludingId)
    ) {
      throw new ConflictError('A tag with this normalized name already exists.')
    }
  }

  private async mapDuplicateKeyError<T>(
    operation: () => Promise<T>,
  ): Promise<T> {
    try {
      return await operation()
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          'A tag with this normalized name already exists.',
        )
      }
      throw error
    }
  }
}

export const tagService = new TagService()
