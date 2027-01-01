import mongoose, { Schema } from 'mongoose'
import type { InferSchemaType, Model } from 'mongoose'
import {
  AnswerFormatSchema,
  QuestionDifficultySchema,
  QuestionStatusSchema,
} from '@developer-prep/shared'

const questionAnswerSchema = new Schema(
  {
    content: { type: String, default: undefined },
    shortAnswer: { type: String, default: undefined },
    mainPoints: { type: String, default: undefined },
    memoryMap: { type: String, default: undefined },
    format: {
      type: String,
      enum: AnswerFormatSchema.options,
      required: true,
      default: 'MARKDOWN',
    },
  },
  { _id: false },
)

questionAnswerSchema.pre('validate', function () {
  if (this.content === undefined) {
    this.invalidate('content', 'Answer content is required.')
  }
})

const questionSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    technologyId: {
      type: Schema.Types.ObjectId,
      ref: 'Technology',
      required: true,
    },
    topicId: {
      type: Schema.Types.ObjectId,
      ref: 'Topic',
      required: true,
    },
    difficulty: {
      type: String,
      enum: QuestionDifficultySchema.options,
      required: true,
    },
    tagIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Tag' }],
      required: true,
      default: [],
    },
    answer: { type: questionAnswerSchema, default: undefined },
    isCompleted: {
      type: Boolean,
      required: true,
      default: false,
    },
    status: {
      type: String,
      enum: QuestionStatusSchema.options,
      required: true,
      default: 'ACTIVE',
    },
    isPrivate: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  { timestamps: true },
)

questionSchema.index({ status: 1, updatedAt: -1 })
questionSchema.index({ technologyId: 1, topicId: 1 })
questionSchema.index({ tagIds: 1 })

export type QuestionRecord = InferSchemaType<typeof questionSchema>

export const QuestionModel: Model<QuestionRecord> =
  mongoose.models.Question ??
  mongoose.model<QuestionRecord>('Question', questionSchema)
