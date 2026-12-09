import mongoose, { Schema } from 'mongoose'
import type { InferSchemaType, Model } from 'mongoose'

const topicSchema = new Schema(
  {
    technologyId: {
      type: Schema.Types.ObjectId,
      ref: 'Technology',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
)

topicSchema.index(
  { technologyId: 1, name: 1 },
  {
    unique: true,
    collation: { locale: 'en', strength: 2 },
  },
)
topicSchema.index({ technologyId: 1, slug: 1 }, { unique: true })

type TopicRecord = InferSchemaType<typeof topicSchema>

export const TopicModel: Model<TopicRecord> =
  mongoose.models.Topic ?? mongoose.model<TopicRecord>('Topic', topicSchema)
