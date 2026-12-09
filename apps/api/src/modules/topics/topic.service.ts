import { ConflictError, NotFoundError } from '../../common/app-error.ts'
import { isDuplicateKeyError } from '../../common/mongo-errors.ts'
import { topicRepository } from './topic.repository.ts'
import type {
  TopicCreateRecord,
  TopicRepository,
  TopicUpdateRecord,
} from './topic.repository.ts'
import type {
  CreateTopicInput,
  MongoObjectId,
  Topic,
  TopicListData,
  TopicListQuery,
  UpdateTopicInput,
} from '@developer-prep/shared'
import { slugifyName } from '@developer-prep/shared'

export interface TopicOperations {
  list(query: TopicListQuery): Promise<TopicListData>
  create(input: CreateTopicInput): Promise<Topic>
  update(id: MongoObjectId, input: UpdateTopicInput): Promise<Topic>
  delete(id: MongoObjectId): Promise<void>
}

export class TopicService implements TopicOperations {
  private readonly repository: TopicRepository

  constructor(repository: TopicRepository = topicRepository) {
    this.repository = repository
  }

  async list(query: TopicListQuery): Promise<TopicListData> {
    if (
      query.technologyId &&
      !(await this.repository.technologyExists(query.technologyId))
    ) {
      throw new NotFoundError('Technology not found.')
    }

    const skip = (query.page - 1) * query.pageSize
    const { items, totalItems } = await this.repository.list(
      skip,
      query.pageSize,
      query.technologyId,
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

  async create(input: CreateTopicInput): Promise<Topic> {
    await this.ensureTechnologyExists(input.technologyId)
    const slug = slugifyName(input.name)
    await this.ensureUnique(input.technologyId, input.name, slug)

    const record: TopicCreateRecord = {
      technologyId: input.technologyId,
      name: input.name,
      slug,
      ...(input.description === undefined
        ? {}
        : { description: input.description }),
    }
    return this.mapDuplicateKeyError(() => this.repository.create(record))
  }

  async update(id: MongoObjectId, input: UpdateTopicInput): Promise<Topic> {
    const existing = await this.repository.findById(id)
    if (!existing) {
      throw new NotFoundError('Topic not found.')
    }

    const technologyId = input.technologyId ?? existing.technologyId
    const name = input.name ?? existing.name
    await this.ensureTechnologyExists(technologyId)

    const record: TopicUpdateRecord = {}
    if (input.technologyId !== undefined) {
      record.technologyId = input.technologyId
    }
    if (input.name !== undefined) {
      record.name = input.name
    }
    if (input.description !== undefined) {
      record.description = input.description
    }
    if (input.isActive !== undefined) {
      record.isActive = input.isActive
    }
    if (input.name !== undefined || input.technologyId !== undefined) {
      const slug = slugifyName(name)
      await this.ensureUnique(technologyId, name, slug, id)
      record.slug = slug
    }

    const topic = await this.mapDuplicateKeyError(() =>
      this.repository.update(id, record),
    )
    if (!topic) {
      throw new NotFoundError('Topic not found.')
    }
    return topic
  }

  async delete(id: MongoObjectId): Promise<void> {
    const topic = await this.repository.findById(id)
    if (!topic) {
      throw new NotFoundError('Topic not found.')
    }
    if (await this.repository.hasQuestionReferences(id)) {
      throw new ConflictError(
        'Cannot delete a topic that is referenced by questions. Deactivate it instead.',
      )
    }
    if (!(await this.repository.delete(id))) {
      throw new NotFoundError('Topic not found.')
    }
  }

  private async ensureTechnologyExists(id: MongoObjectId): Promise<void> {
    if (!(await this.repository.technologyExists(id))) {
      throw new NotFoundError('Technology not found.')
    }
  }

  private async ensureUnique(
    technologyId: MongoObjectId,
    name: string,
    slug: string,
    excludingId?: MongoObjectId,
  ): Promise<void> {
    const [nameExists, slugExists] = await Promise.all([
      this.repository.existsByName(technologyId, name, excludingId),
      this.repository.existsBySlug(technologyId, slug, excludingId),
    ])
    if (nameExists) {
      throw new ConflictError(
        'A topic with this name already exists for the technology.',
      )
    }
    if (slugExists) {
      throw new ConflictError(
        'A topic with this slug already exists for the technology.',
      )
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
          'A topic with the same name or slug already exists for the technology.',
        )
      }
      throw error
    }
  }
}

export const topicService = new TopicService()
