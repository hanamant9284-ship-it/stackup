import { QuestionTopicAssociationSchema } from '@developer-prep/shared'
import type {
  CreateQuestionInput,
  MongoObjectId,
  Question,
  QuestionAnswerInput,
  QuestionListData,
  QuestionListQuery,
  UpdateQuestionInput,
} from '@developer-prep/shared'
import { NotFoundError, ValidationError } from '../../common/app-error.ts'
import { tagService } from '../tags/tag.service.ts'
import type {
  QuestionCreateRecord,
  QuestionRepository,
} from './question.repository.ts'
import { questionRepository } from './question.repository.ts'

export interface QuestionTagResolver {
  resolveNames(names: string[]): Promise<MongoObjectId[]>
}

export interface QuestionOperations {
  list(query: QuestionListQuery): Promise<QuestionListData>
  get(id: MongoObjectId): Promise<Question>
  create(input: CreateQuestionInput): Promise<Question>
  update(id: MongoObjectId, input: UpdateQuestionInput): Promise<Question>
  updateAnswer(id: MongoObjectId, input: QuestionAnswerInput): Promise<Question>
  archive(id: MongoObjectId): Promise<Question>
  delete(id: MongoObjectId): Promise<void>
}

export class QuestionService implements QuestionOperations {
  private readonly repository: QuestionRepository
  private readonly tagResolver: QuestionTagResolver

  constructor(
    repository: QuestionRepository = questionRepository,
    tagResolver: QuestionTagResolver = tagService,
  ) {
    this.repository = repository
    this.tagResolver = tagResolver
  }

  async list(query: QuestionListQuery): Promise<QuestionListData> {
    const skip = (query.page - 1) * query.limit
    const { items, totalItems } = await this.repository.list(query, skip)
    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    }
  }

  async get(id: MongoObjectId): Promise<Question> {
    const question = await this.repository.findById(id)
    if (!question) {
      throw new NotFoundError('Question not found.')
    }
    return question
  }

  async create(input: CreateQuestionInput): Promise<Question> {
    await this.ensureTopicBelongsToTechnology(input.technologyId, input.topicId)
    const tagIds = await this.tagResolver.resolveNames(input.tagNames)
    const record: QuestionCreateRecord = {
      title: input.title,
      technologyId: input.technologyId,
      topicId: input.topicId,
      difficulty: input.difficulty,
      tagIds,
      ...(input.answer === undefined ? {} : { answer: input.answer }),
    }
    return this.repository.create(record)
  }

  async update(
    id: MongoObjectId,
    input: UpdateQuestionInput,
  ): Promise<Question> {
    const existing = await this.repository.findById(id)
    if (!existing) {
      throw new NotFoundError('Question not found.')
    }

    const technologyId = input.technologyId ?? existing.technologyId
    const topicId = input.topicId ?? existing.topicId
    if (input.technologyId !== undefined || input.topicId !== undefined) {
      await this.ensureTopicBelongsToTechnology(technologyId, topicId)
    }

    const record: Parameters<QuestionRepository['update']>[1] = {}
    if (input.title !== undefined) record.title = input.title
    if (input.technologyId !== undefined) {
      record.technologyId = input.technologyId
    }
    if (input.topicId !== undefined) record.topicId = input.topicId
    if (input.difficulty !== undefined) record.difficulty = input.difficulty
    if (input.status !== undefined) record.status = input.status
    if (input.tagNames !== undefined) {
      record.tagIds = await this.tagResolver.resolveNames(input.tagNames)
    }

    const question = await this.repository.update(id, record)
    if (!question) {
      throw new NotFoundError('Question not found.')
    }
    return question
  }

  async updateAnswer(
    id: MongoObjectId,
    input: QuestionAnswerInput,
  ): Promise<Question> {
    const question = await this.repository.updateAnswer(id, input)
    if (!question) {
      throw new NotFoundError('Question not found.')
    }
    return question
  }

  async archive(id: MongoObjectId): Promise<Question> {
    const question = await this.repository.archive(id)
    if (!question) {
      throw new NotFoundError('Question not found.')
    }
    return question
  }

  async delete(id: MongoObjectId): Promise<void> {
    if (!(await this.repository.delete(id))) {
      throw new NotFoundError('Question not found.')
    }
  }

  private async ensureTopicBelongsToTechnology(
    technologyId: MongoObjectId,
    topicId: MongoObjectId,
  ): Promise<void> {
    if (!(await this.repository.technologyExists(technologyId))) {
      throw new NotFoundError('Technology not found.')
    }

    const topicTechnologyId = await this.repository.topicTechnologyId(topicId)
    if (!topicTechnologyId) {
      throw new NotFoundError('Topic not found.')
    }

    const association = QuestionTopicAssociationSchema.safeParse({
      technologyId,
      topicTechnologyId,
    })
    if (!association.success) {
      throw new ValidationError([
        {
          path: 'topicId',
          message: 'Topic must belong to the selected technology.',
        },
      ])
    }
  }
}

export const questionService = new QuestionService()
