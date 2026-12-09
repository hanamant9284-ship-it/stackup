import type {
  CreateTagInput,
  MongoObjectId,
  Tag,
  UpdateTagInput,
} from '@developer-prep/shared'
import {
  MongoObjectIdSchema,
  serializeDate,
  TagSchema,
} from '@developer-prep/shared'
import { isDuplicateKeyError } from '../../common/mongo-errors.ts'
import { hasMongoReference } from '../../common/mongo-reference.ts'
import { TagModel } from './tag.model.ts'

export interface TagRecord {
  name: CreateTagInput['name']
  normalizedName: string
}

export interface TagRepository {
  list(
    skip: number,
    limit: number,
    normalizedPrefix?: string,
  ): Promise<{ items: Tag[]; totalItems: number }>
  findById(id: MongoObjectId): Promise<Tag | null>
  existsByNormalizedName(
    normalizedName: string,
    excludingId?: MongoObjectId,
  ): Promise<boolean>
  resolveByNames(records: TagRecord[]): Promise<Tag[]>
  hasQuestionReferences(id: MongoObjectId): Promise<boolean>
  create(record: TagRecord): Promise<Tag>
  update(
    id: MongoObjectId,
    record: { name: UpdateTagInput['name']; normalizedName: string },
  ): Promise<Tag | null>
  delete(id: MongoObjectId): Promise<boolean>
}

function toTag(document: InstanceType<typeof TagModel>): Tag {
  return TagSchema.parse({
    id: MongoObjectIdSchema.parse(document._id.toString()),
    name: document.name,
    normalizedName: document.normalizedName,
    createdAt: serializeDate(document.createdAt),
  })
}

export const tagRepository: TagRepository = {
  async list(skip, limit, normalizedPrefix) {
    const filter = normalizedPrefix
      ? { normalizedName: { $regex: `^${normalizedPrefix}` } }
      : {}
    const [documents, totalItems] = await Promise.all([
      TagModel.find(filter)
        .sort({ normalizedName: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      TagModel.countDocuments(filter).exec(),
    ])
    return { items: documents.map(toTag), totalItems }
  },

  async findById(id) {
    const document = await TagModel.findById(id).exec()
    return document ? toTag(document) : null
  },

  async existsByNormalizedName(normalizedName, excludingId) {
    const filter = excludingId
      ? { normalizedName, _id: { $ne: excludingId } }
      : { normalizedName }
    return (await TagModel.exists(filter)) !== null
  },

  async resolveByNames(records) {
    return Promise.all(
      records.map(async (record) => {
        try {
          const document = await TagModel.findOneAndUpdate(
            { normalizedName: record.normalizedName },
            { $setOnInsert: record },
            {
              new: true,
              upsert: true,
              runValidators: true,
              setDefaultsOnInsert: true,
            },
          ).exec()
          if (!document) {
            throw new Error('Tag upsert did not return a document.')
          }
          return toTag(document)
        } catch (error) {
          if (!isDuplicateKeyError(error)) {
            throw error
          }
          const document = await TagModel.findOne({
            normalizedName: record.normalizedName,
          }).exec()
          if (!document) {
            throw error
          }
          return toTag(document)
        }
      }),
    )
  },

  hasQuestionReferences(id) {
    return hasMongoReference('questions', 'tagIds', id)
  },

  async create(record) {
    const document = await TagModel.create(record)
    return toTag(document)
  },

  async update(id, record) {
    const document = await TagModel.findByIdAndUpdate(id, record, {
      new: true,
      runValidators: true,
    }).exec()
    return document ? toTag(document) : null
  },

  async delete(id) {
    const document = await TagModel.findByIdAndDelete(id).exec()
    return document !== null
  },
}
