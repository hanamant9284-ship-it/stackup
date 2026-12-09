import mongoose, { Schema } from 'mongoose'
import type { InferSchemaType, Model } from 'mongoose'
import {
  PracticeAttemptStatusSchema,
  PracticeConfidenceSchema,
  PracticeDifficultySchema,
  PracticeQuestionCountSchema,
  PracticeSessionStatusSchema,
} from '@developer-prep/shared'
import { QuestionDifficultySchema } from '@developer-prep/shared'

const practiceQuestionSchema = new Schema(
  {
    questionId: {
      type: Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    title: { type: String, required: true },
    technologyId: {
      type: Schema.Types.ObjectId,
      ref: 'Technology',
      required: true,
    },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true },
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
    status: {
      type: String,
      enum: PracticeAttemptStatusSchema.options,
      required: true,
      default: 'PENDING',
    },
    confidence: {
      type: String,
      enum: PracticeConfidenceSchema.options,
      required: false,
    },
    revealedAt: { type: Date, required: false },
  },
  { _id: false },
)

practiceQuestionSchema.pre('validate', function () {
  if (this.status === 'ANSWERED' && this.confidence == null) {
    this.invalidate(
      'confidence',
      'Answered practice questions require a confidence rating.',
    )
  }
  if (this.status !== 'ANSWERED' && this.confidence != null) {
    this.invalidate(
      'confidence',
      'Only answered practice questions can have confidence.',
    )
  }
})

const practiceSessionSchema = new Schema(
  {
    status: {
      type: String,
      enum: PracticeSessionStatusSchema.options,
      required: true,
      default: 'IN_PROGRESS',
    },
    topicIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Topic' }],
      required: true,
      default: [],
    },
    difficulty: {
      type: String,
      enum: PracticeDifficultySchema.options,
      required: true,
      default: 'ALL',
    },
    questionCount: {
      type: String,
      enum: PracticeQuestionCountSchema.options,
      required: true,
      default: '10',
    },
    currentQuestionIndex: { type: Number, required: true, min: 0, default: 0 },
    questions: {
      type: [practiceQuestionSchema],
      required: true,
      validate: {
        validator: (questions: Array<{ questionId: { toString(): string } }>) =>
          questions.length > 0 &&
          new Set(questions.map(({ questionId }) => questionId.toString()))
            .size === questions.length,
        message: 'A practice session must contain unique question references.',
      },
    },
    completedAt: { type: Date, required: false },
  },
  { timestamps: true },
)

practiceSessionSchema.index({ status: 1, updatedAt: -1 })

export type PracticeSessionRecord = InferSchemaType<
  typeof practiceSessionSchema
>

export const PracticeSessionModel: Model<PracticeSessionRecord> =
  mongoose.models.PracticeSession ??
  mongoose.model<PracticeSessionRecord>(
    'PracticeSession',
    practiceSessionSchema,
  )
