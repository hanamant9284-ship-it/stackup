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
  listPrivate(
    query: QuestionListQuery,
    skip: number,
  ): Promise<{ items: QuestionListItem[]; totalItems: number }>
  findById(id: MongoObjectId): Promise<Question | null>
  findPrivateById(id: MongoObjectId): Promise<Question | null>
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
  updateCompletion(
    id: MongoObjectId,
    isCompleted: boolean,
  ): Promise<Question | null>
  updatePrivateCompletion(
    id: MongoObjectId,
    isCompleted: boolean,
  ): Promise<Question | null>
  archive(id: MongoObjectId): Promise<Question | null>
  markPrivate(id: MongoObjectId): Promise<Question | null>
  updatePrivate(
    id: MongoObjectId,
    record: QuestionUpdateRecord,
  ): Promise<Question | null>
  updatePrivateAnswer(
    id: MongoObjectId,
    answer: QuestionAnswer,
  ): Promise<Question | null>
  archivePrivate(id: MongoObjectId): Promise<Question | null>
  deletePrivate(id: MongoObjectId): Promise<boolean>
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
            ...(typeof document.answer.shortAnswer === 'string'
              ? { shortAnswer: document.answer.shortAnswer }
              : {}),
            ...(typeof document.answer.mainPoints === 'string'
              ? { mainPoints: document.answer.mainPoints }
              : {}),
            ...(typeof document.answer.memoryMap === 'string'
              ? { memoryMap: document.answer.memoryMap }
              : {}),
          },
        }
      : {}),
    status: document.status,
    isCompleted: document.isCompleted,
    isPrivate: document.isPrivate,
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
    isCompleted: document.isCompleted,
    isPrivate: document.isPrivate,
    createdAt: serializeDate(document.createdAt),
    updatedAt: serializeDate(document.updatedAt),
  })
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

interface QuestionFilter {
  status?: 'ACTIVE'
  isPrivate?: boolean | { $ne: true }
  technologyId?: MongoObjectId
  topicId?: MongoObjectId
  difficulty?: QuestionDifficulty
  tagIds?: { $in: MongoObjectId[] }
  answer?: { $exists: boolean }
  isCompleted?: boolean | { $ne: boolean }
  title?: { $regex: string; $options: 'i' }
}

function buildFilter(query: QuestionListQuery): QuestionFilter {
  const filter: QuestionFilter = {}
  filter.isPrivate = { $ne: true }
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
  if (query.completionStatus) {
    filter.isCompleted =
      query.completionStatus === 'COMPLETED'
        ? true
        : { $ne: true }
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

  async listPrivate(query, skip) {
    const filter = buildFilter(query)
    filter.isPrivate = true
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
    return document && !document.isPrivate ? toQuestion(document) : null
  },

  async findPrivateById(id) {
    const document = await QuestionModel.findById(id).exec()
    return document?.isPrivate ? toQuestion(document) : null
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
    const { answer, ...question } = record
    const document = await QuestionModel.create({
      ...question,
      ...(answer
        ? {
            answer: {
              content: answer.content,
              format: answer.format,
              ...(answer.shortAnswer === undefined
                ? {}
                : { shortAnswer: answer.shortAnswer }),
              ...(answer.mainPoints === undefined
                ? {}
                : { mainPoints: answer.mainPoints }),
              ...(answer.memoryMap === undefined
                ? {}
                : { memoryMap: answer.memoryMap }),
            },
          }
        : {}),
    })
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
  async updateCompletion(id, isCompleted) {
    const document = await QuestionModel.findByIdAndUpdate(
      id,
      { isCompleted },
      { new: true, runValidators: true },
    ).exec()
    return document ? toQuestion(document) : null
  },
  async updatePrivateCompletion(id, isCompleted) {
    const document = await QuestionModel.findOneAndUpdate(
      { _id: id, isPrivate: true },
      { isCompleted },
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

  async markPrivate(id) {
    const document = await QuestionModel.findByIdAndUpdate(
      id,
      { isPrivate: true },
      { new: true, runValidators: true },
    ).exec()
    return document ? toQuestion(document) : null
  },

  async updatePrivate(id, record) {
    const document = await QuestionModel.findOneAndUpdate(
      { _id: id, isPrivate: true },
      record,
      { new: true, runValidators: true },
    ).exec()
    return document ? toQuestion(document) : null
  },

  async updatePrivateAnswer(id, answer) {
    const document = await QuestionModel.findOneAndUpdate(
      { _id: id, isPrivate: true },
      { answer },
      { new: true, runValidators: true },
    ).exec()
    return document ? toQuestion(document) : null
  },

  async archivePrivate(id) {
    const document = await QuestionModel.findOneAndUpdate(
      { _id: id, isPrivate: true },
      { status: 'ARCHIVED' },
      { new: true, runValidators: true },
    ).exec()
    return document ? toQuestion(document) : null
  },

  async deletePrivate(id) {
    return (
      (await QuestionModel.findOneAndDelete({
        _id: id,
        isPrivate: true,
      }).exec()) !== null
    )
  },

  async delete(id) {
    return (await QuestionModel.findByIdAndDelete(id).exec()) !== null
  },
}
