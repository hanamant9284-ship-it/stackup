import type {
  CreateQuestionInput,
  MongoObjectId,
  Question,
  QuestionAnswer,
  QuestionDifficulty,
  QuestionListItem,
  QuestionListQuery,
  UpdateQuestionInput,
} from '@developer-prep/shared'
import {
  MongoObjectIdSchema,
  QuestionListItemSchema,
  QuestionSchema,
  serializeDate,
} from '@developer-prep/shared'
import { TechnologyModel } from '../technologies/technology.model.ts'
import { TopicModel } from '../topics/topic.model.ts'
import { QuestionModel } from './question.model.ts'

export type QuestionCreateRecord = Omit<
  CreateQuestionInput,
  'tagNames' | 'answer'
> & {
  answer?: QuestionAnswer
  tagIds: MongoObjectId[]
}

export type QuestionUpdateRecord = Omit<
  UpdateQuestionInput,
  'tagNames' | 'status'
> & {
  tagIds?: MongoObjectId[]
  status?: 'ACTIVE'
}

export interface QuestionRepository {
  list(
    query: QuestionListQuery,
    skip: number,
  ): Promise<{ items: QuestionListItem[]; totalItems: number }>
  findById(id: MongoObjectId): Promise<Question | null>
  technologyExists(id: MongoObjectId): Promise<boolean>
  topicTechnologyId(id: MongoObjectId): Promise<MongoObjectId | null>
  create(record: QuestionCreateRecord): Promise<Question>
  update(
    id: MongoObjectId,
    record: QuestionUpdateRecord,
  ): Promise<Question | null>
  updateAnswer(
    id: MongoObjectId,
    answer: QuestionAnswer,
  ): Promise<Question | null>
  archive(id: MongoObjectId): Promise<Question | null>
  delete(id: MongoObjectId): Promise<boolean>
}

function toQuestion(document: InstanceType<typeof QuestionModel>): Question {
  return QuestionSchema.parse({
    id: MongoObjectIdSchema.parse(document._id.toString()),
    title: document.title,
    technologyId: MongoObjectIdSchema.parse(document.technologyId.toString()),
    topicId: MongoObjectIdSchema.parse(document.topicId.toString()),
    difficulty: document.difficulty,
    tagIds: document.tagIds.map((id) =>
      MongoObjectIdSchema.parse(id.toString()),
    ),
    ...(document.answer
      ? {
          answer: {
            content: document.answer.content,
            format: document.answer.format,
          },
        }
      : {}),
    status: document.status,
    createdAt: serializeDate(document.createdAt),
    updatedAt: serializeDate(document.updatedAt),
  })
}

function toQuestionListItem(
  document: InstanceType<typeof QuestionModel>,
): QuestionListItem {
  return QuestionListItemSchema.parse({
    id: MongoObjectIdSchema.parse(document._id.toString()),
    title: document.title,
    technologyId: MongoObjectIdSchema.parse(document.technologyId.toString()),
    topicId: MongoObjectIdSchema.parse(document.topicId.toString()),
    difficulty: document.difficulty,
    tagIds: document.tagIds.map((id) =>
      MongoObjectIdSchema.parse(id.toString()),
    ),
    hasAnswer: document.answer !== undefined,
    status: document.status,
    createdAt: serializeDate(document.createdAt),
    updatedAt: serializeDate(document.updatedAt),
  })
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

interface QuestionFilter {
  status?: 'ACTIVE'
  technologyId?: MongoObjectId
  topicId?: MongoObjectId
  difficulty?: QuestionDifficulty
  tagIds?: { $in: MongoObjectId[] }
  answer?: { $exists: boolean }
  title?: { $regex: string; $options: 'i' }
}

function buildFilter(query: QuestionListQuery): QuestionFilter {
  const filter: QuestionFilter = {}
  if (!query.includeArchived) {
    filter.status = 'ACTIVE'
  }
  if (query.technologyId) {
    filter.technologyId = query.technologyId
  }
  if (query.topicId) {
    filter.topicId = query.topicId
  }
  if (query.difficulty) {
    filter.difficulty = query.difficulty
  }
  if (query.tagIds.length > 0) {
    filter.tagIds = { $in: query.tagIds }
  }
  if (query.answerStatus) {
    filter.answer = { $exists: query.answerStatus === 'ANSWERED' }
  }
  if (query.search) {
    filter.title = { $regex: escapeRegex(query.search), $options: 'i' }
  }
  return filter
}

export const questionRepository: QuestionRepository = {
  async list(query, skip) {
    const filter = buildFilter(query)
    const sortOrder = query.sortOrder === 'asc' ? (1 as const) : (-1 as const)
    const sort = { [query.sortBy]: sortOrder, _id: 1 as const }
    const [documents, totalItems] = await Promise.all([
      QuestionModel.find(filter)
        .select('-answer.content')
        .sort(sort)
        .skip(skip)
        .limit(query.limit)
        .exec(),
      QuestionModel.countDocuments(filter).exec(),
    ])
    return { items: documents.map(toQuestionListItem), totalItems }
  },

  async findById(id) {
    const document = await QuestionModel.findById(id).exec()
    return document ? toQuestion(document) : null
  },

  async technologyExists(id) {
    return (await TechnologyModel.exists({ _id: id })) !== null
  },

  async topicTechnologyId(id) {
    const topic = await TopicModel.findById(id).select('technologyId').exec()
    return topic
      ? MongoObjectIdSchema.parse(topic.technologyId.toString())
      : null
  },

  async create(record) {
    const document = await QuestionModel.create(record)
    return toQuestion(document)
  },

  async update(id, record) {
    const document = await QuestionModel.findByIdAndUpdate(id, record, {
      new: true,
      runValidators: true,
    }).exec()
    return document ? toQuestion(document) : null
  },

  async updateAnswer(id, answer) {
    const document = await QuestionModel.findByIdAndUpdate(
      id,
      { answer },
      { new: true, runValidators: true },
    ).exec()
    return document ? toQuestion(document) : null
  },

  async archive(id) {
    const document = await QuestionModel.findByIdAndUpdate(
      id,
      { status: 'ARCHIVED' },
      { new: true, runValidators: true },
    ).exec()
    return document ? toQuestion(document) : null
  },

  async delete(id) {
    return (await QuestionModel.findByIdAndDelete(id).exec()) !== null
  },
}
