import type {
  CreateTechnologyInput,
  MongoObjectId,
  Technology,
  UpdateTechnologyInput,
} from '@developer-prep/shared'
import {
  MongoObjectIdSchema,
  TechnologySchema,
  serializeDate,
} from '@developer-prep/shared'
import { hasMongoReference } from '../../common/mongo-reference.ts'
import { TechnologyModel } from './technology.model.ts'

export interface TechnologyCreateRecord {
  name: CreateTechnologyInput['name']
  slug: string
  description?: string
}

export interface TechnologyUpdateRecord {
  name?: UpdateTechnologyInput['name']
  slug?: string
  description?: string
  isActive?: boolean
}

export interface TechnologyRepository {
  list(
    skip: number,
    limit: number,
  ): Promise<{ items: Technology[]; totalItems: number }>
  existsByName(name: string, excludingId?: MongoObjectId): Promise<boolean>
  existsBySlug(slug: string, excludingId?: MongoObjectId): Promise<boolean>
  hasTopicReferences(id: MongoObjectId): Promise<boolean>
  create(record: TechnologyCreateRecord): Promise<Technology>
  update(
    id: MongoObjectId,
    record: TechnologyUpdateRecord,
  ): Promise<Technology | null>
  delete(id: MongoObjectId): Promise<boolean>
}

const nameCollation = { locale: 'en', strength: 2 } as const

function toTechnology(
  document: InstanceType<typeof TechnologyModel>,
): Technology {
  return TechnologySchema.parse({
    id: MongoObjectIdSchema.parse(document._id.toString()),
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

export const technologyRepository: TechnologyRepository = {
  async list(skip, limit) {
    const [documents, totalItems] = await Promise.all([
      TechnologyModel.find()
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      TechnologyModel.countDocuments().exec(),
    ])
    return { items: documents.map(toTechnology), totalItems }
  },

  async existsByName(name, excludingId) {
    const filter = excludingId ? { name, _id: { $ne: excludingId } } : { name }
    const document = await TechnologyModel.findOne(filter)
      .collation(nameCollation)
      .select('_id')
      .exec()
    return document !== null
  },

  async existsBySlug(slug, excludingId) {
    const filter = excludingId ? { slug, _id: { $ne: excludingId } } : { slug }
    const document = await TechnologyModel.findOne(filter).select('_id').exec()
    return document !== null
  },

  hasTopicReferences(id) {
    return hasMongoReference('topics', 'technologyId', id)
  },

  async create(record) {
    const document = await TechnologyModel.create(record)
    return toTechnology(document)
  },

  async update(id, record) {
    const document = await TechnologyModel.findByIdAndUpdate(id, record, {
      new: true,
      runValidators: true,
    }).exec()
    return document ? toTechnology(document) : null
  },

  async delete(id) {
    const document = await TechnologyModel.findByIdAndDelete(id).exec()
    return document !== null
  },
}
