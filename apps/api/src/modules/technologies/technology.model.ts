import mongoose, { Schema } from 'mongoose'
import type { InferSchemaType, Model } from 'mongoose'

const technologySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
)

technologySchema.index(
  { name: 1 },
  {
    unique: true,
    collation: { locale: 'en', strength: 2 },
  },
)
technologySchema.index({ slug: 1 }, { unique: true })

type TechnologyRecord = InferSchemaType<typeof technologySchema>

export const TechnologyModel: Model<TechnologyRecord> =
  mongoose.models.Technology ??
  mongoose.model<TechnologyRecord>('Technology', technologySchema)
