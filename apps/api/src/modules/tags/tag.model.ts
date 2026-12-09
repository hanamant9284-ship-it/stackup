import mongoose, { Schema } from 'mongoose'
import type { InferSchemaType, Model } from 'mongoose'

const tagSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
)

tagSchema.index({ normalizedName: 1 }, { unique: true })

type TagRecord = InferSchemaType<typeof tagSchema>

export const TagModel: Model<TagRecord> =
  mongoose.models.Tag ?? mongoose.model<TagRecord>('Tag', tagSchema)
