import type {
  CreateTopicInput,
  MongoObjectId,
  Topic,
  UpdateTopicInput,
} from '@developer-prep/shared'
import {
  MongoObjectIdSchema,
  serializeDate,
  TopicSchema,
} from '@developer-prep/shared'
import { hasMongoReference } from '../../common/mongo-reference.ts'
import { TechnologyModel } from '../technologies/technology.model.ts'
import { TopicModel } from './topic.model.ts'

export interface TopicCreateRecord {
  technologyId: MongoObjectId
  name: CreateTopicInput['name']
  slug: string
  description?: string
}

export interface TopicUpdateRecord {
  technologyId?: MongoObjectId
  name?: UpdateTopicInput['name']
  slug?: string
  description?: string
  isActive?: boolean
}

export interface TopicRepository {
  list(
    skip: number,
    limit: number,
    technologyId?: MongoObjectId,
  ): Promise<{ items: Topic[]; totalItems: number }>
  findById(id: MongoObjectId): Promise<Topic | null>
  technologyExists(id: MongoObjectId): Promise<boolean>
  existsByName(
    technologyId: MongoObjectId,
    name: string,
    excludingId?: MongoObjectId,
  ): Promise<boolean>
  existsBySlug(
    technologyId: MongoObjectId,
    slug: string,
    excludingId?: MongoObjectId,
  ): Promise<boolean>
  hasQuestionReferences(id: MongoObjectId): Promise<boolean>
  create(record: TopicCreateRecord): Promise<Topic>
  update(id: MongoObjectId, record: TopicUpdateRecord): Promise<Topic | null>
  delete(id: MongoObjectId): Promise<boolean>
}

const nameCollation = { locale: 'en', strength: 2 } as const

function toTopic(document: InstanceType<typeof TopicModel>): Topic {
  return TopicSchema.parse({
    id: MongoObjectIdSchema.parse(document._id.toString()),
    technologyId: MongoObjectIdSchema.parse(document.technologyId.toString()),
    name: document.name,
    slug: document.slug,
    ...(document.description === undefined
      ? {}
      : { description: document.description }),
    isActive: document.isActive,
    createdAt: serializeDate(document.createdAt),
    updatedAt: serializeDate(document.updatedAt),
  })
}

export const topicRepository: TopicRepository = {
  async list(skip, limit, technologyId) {
    const filter = technologyId ? { technologyId } : {}
    const [documents, totalItems] = await Promise.all([
      TopicModel.find(filter)
        .sort({ technologyId: 1, name: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      TopicModel.countDocuments(filter).exec(),
    ])
    return { items: documents.map(toTopic), totalItems }
  },

  async findById(id) {
    const document = await TopicModel.findById(id).exec()
    return document ? toTopic(document) : null
  },

  async technologyExists(id) {
    return (await TechnologyModel.exists({ _id: id })) !== null
  },

  async existsByName(technologyId, name, excludingId) {
    const filter = excludingId
      ? { technologyId, name, _id: { $ne: excludingId } }
      : { technologyId, name }
    const document = await TopicModel.findOne(filter)
      .collation(nameCollation)
      .select('_id')
      .exec()
    return document !== null
  },

  async existsBySlug(technologyId, slug, excludingId) {
    const filter = excludingId
      ? { technologyId, slug, _id: { $ne: excludingId } }
      : { technologyId, slug }
    const document = await TopicModel.findOne(filter).select('_id').exec()
    return document !== null
  },

  hasQuestionReferences(id) {
    return hasMongoReference('questions', 'topicId', id)
  },

  async create(record) {
    const document = await TopicModel.create(record)
    return toTopic(document)
  },

  async update(id, record) {
    const document = await TopicModel.findByIdAndUpdate(id, record, {
      new: true,
      runValidators: true,
    }).exec()
    return document ? toTopic(document) : null
  },

  async delete(id) {
    const document = await TopicModel.findByIdAndDelete(id).exec()
    return document !== null
  },
}
