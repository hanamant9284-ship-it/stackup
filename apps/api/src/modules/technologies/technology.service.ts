import { ConflictError, NotFoundError } from '../../common/app-error.ts'
import { isDuplicateKeyError } from '../../common/mongo-errors.ts'
import type {
  CreateTechnologyInput,
  MongoObjectId,
  PaginationRequest,
  Technology,
  TechnologyListData,
  UpdateTechnologyInput,
} from '@developer-prep/shared'
import { slugifyName } from '@developer-prep/shared'
import { technologyRepository } from './technology.repository.ts'
import type {
  TechnologyCreateRecord,
  TechnologyRepository,
  TechnologyUpdateRecord,
} from './technology.repository.ts'

export interface TechnologyOperations {
  list(pagination: PaginationRequest): Promise<TechnologyListData>
  create(input: CreateTechnologyInput): Promise<Technology>
  update(id: MongoObjectId, input: UpdateTechnologyInput): Promise<Technology>
  delete(id: MongoObjectId): Promise<void>
}

export class TechnologyService implements TechnologyOperations {
  private readonly repository: TechnologyRepository

  constructor(repository: TechnologyRepository = technologyRepository) {
    this.repository = repository
  }

  async list(pagination: PaginationRequest): Promise<TechnologyListData> {
    const skip = (pagination.page - 1) * pagination.pageSize
    const { items, totalItems } = await this.repository.list(
      skip,
      pagination.pageSize,
    )
    return {
      items,
      pagination: {
        ...pagination,
        totalItems,
        totalPages: Math.ceil(totalItems / pagination.pageSize),
      },
    }
  }

  async create(input: CreateTechnologyInput): Promise<Technology> {
    const slug = slugifyName(input.name)
    await this.ensureUnique(input.name, slug)

    const record: TechnologyCreateRecord = {
      name: input.name,
      slug,
      ...(input.description === undefined
        ? {}
        : { description: input.description }),
    }
    return this.mapDuplicateKeyError(() => this.repository.create(record))
  }

  async update(
    id: MongoObjectId,
    input: UpdateTechnologyInput,
  ): Promise<Technology> {
    const record: TechnologyUpdateRecord = {}

    if (input.name !== undefined) {
      const slug = slugifyName(input.name)
      await this.ensureUnique(input.name, slug, id)
      record.name = input.name
      record.slug = slug
    }
    if (input.description !== undefined) {
      record.description = input.description
    }
    if (input.isActive !== undefined) {
      record.isActive = input.isActive
    }

    const technology = await this.mapDuplicateKeyError(() =>
      this.repository.update(id, record),
    )
    if (!technology) {
      throw new NotFoundError('Technology not found.')
    }
    return technology
  }

  async delete(id: MongoObjectId): Promise<void> {
    if (await this.repository.hasTopicReferences(id)) {
      throw new ConflictError(
        'Cannot delete a technology that has topics. Delete or move its topics first.',
      )
    }
    if (!(await this.repository.delete(id))) {
      throw new NotFoundError('Technology not found.')
    }
  }

  private async ensureUnique(
    name: string,
    slug: string,
    excludingId?: MongoObjectId,
  ): Promise<void> {
    const [nameExists, slugExists] = await Promise.all([
      this.repository.existsByName(name, excludingId),
      this.repository.existsBySlug(slug, excludingId),
    ])
    if (nameExists) {
      throw new ConflictError('A technology with this name already exists.')
    }
    if (slugExists) {
      throw new ConflictError('A technology with this slug already exists.')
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
          'A technology with the same name or slug already exists.',
        )
      }
      throw error
    }
  }
}

export const technologyService = new TechnologyService()
