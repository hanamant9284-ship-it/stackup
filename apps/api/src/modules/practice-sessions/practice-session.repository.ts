import type {
  CreatePracticeSessionInput,
  MongoObjectId,
  PracticeFlashcard,
  PracticeQuestion,
  PracticeConfidence,
  PracticeSession,
  PracticeSessionListItem,
  PracticeSessionQuestion,
  PracticeSessionStatus,
  UpdatePracticeAttemptInput,
} from '@developer-prep/shared'
import {
  MongoObjectIdSchema,
  PracticeQuestionSchema,
  PracticeSessionListItemSchema,
  PracticeSessionSchema,
  serializeDate,
} from '@developer-prep/shared'
import { Types } from 'mongoose'
import { QuestionModel } from '../questions/question.model.ts'
import { TopicModel } from '../topics/topic.model.ts'
import { PracticeSessionModel } from './practice-session.model.ts'

export interface PracticeQuestionFilter {
  topicIds: MongoObjectId[]
  difficulty: CreatePracticeSessionInput['difficulty']
}

export interface PracticeSessionCreateRecord extends CreatePracticeSessionInput {
  questions: PracticeSessionQuestion[]
}

export interface PracticeSessionRepository {
  existingTopicIds(ids: MongoObjectId[]): Promise<MongoObjectId[]>
  countQuestions(filter: PracticeQuestionFilter): Promise<number>
  countFlashcards(filter: PracticeQuestionFilter): Promise<number>
  selectQuestions(
    filter: PracticeQuestionFilter,
    requestedCount: number | null,
  ): Promise<PracticeSessionQuestion[]>
  selectFlashcards(
    filter: PracticeQuestionFilter,
    requestedCount: number | null,
  ): Promise<PracticeFlashcard[]>
  create(input: PracticeSessionCreateRecord): Promise<PracticeSession>
  metricsData(): Promise<PracticeSessionMetricsRecord[]>
  listInProgress(): Promise<PracticeSessionListItem[]>
  findById(id: MongoObjectId): Promise<PracticeSession | null>
  getQuestion(
    sessionId: MongoObjectId,
    questionId: MongoObjectId,
  ): Promise<PracticeQuestion | null>
  revealQuestion(
    sessionId: MongoObjectId,
    questionId: MongoObjectId,
  ): Promise<PracticeSession | null>
  updateAttempt(
    sessionId: MongoObjectId,
    questionId: MongoObjectId,
    input: UpdatePracticeAttemptInput,
  ): Promise<PracticeSession | null>
  updateProgress(
    sessionId: MongoObjectId,
    currentQuestionIndex: number,
  ): Promise<PracticeSession | null>
  complete(id: MongoObjectId): Promise<PracticeSession | null>
}

export interface PracticeSessionMetricsRecord {
  status: PracticeSessionStatus
  createdAt: Date
  questions: Array<{
    status: PracticeSessionQuestion['status']
    confidence?: PracticeConfidence
  }>
}

type QuestionSelectionDocument = {
  _id: { toString(): string }
  title: string
  technologyId: { toString(): string }
  topicId: { toString(): string }
  difficulty: PracticeSessionQuestion['difficulty']
  tagIds: Array<{ toString(): string }>
}

function buildQuestionFilter(filter: PracticeQuestionFilter) {
  const questionFilter: Record<string, unknown> = {
    status: 'ACTIVE',
    isPrivate: { $ne: true },
  }
  if (filter.topicIds.length > 0) {
    questionFilter.topicId = {
      $in: filter.topicIds.map((topicId) => new Types.ObjectId(topicId)),
    }
  }
  if (filter.difficulty !== 'ALL') {
    questionFilter.difficulty = filter.difficulty
  }
  return questionFilter
}

function buildFlashcardFilter(filter: PracticeQuestionFilter) {
  return {
    ...buildQuestionFilter(filter),
    'answer.shortAnswer': /\S/,
  }
}

function toSession(
  document: InstanceType<typeof PracticeSessionModel>,
): PracticeSession {
  return PracticeSessionSchema.parse({
    id: MongoObjectIdSchema.parse(document._id.toString()),
    status: document.status,
    topicIds: document.topicIds.map((id) =>
      MongoObjectIdSchema.parse(id.toString()),
    ),
    difficulty: document.difficulty,
    questionCount: document.questionCount,
    currentQuestionIndex: document.currentQuestionIndex,
    questions: document.questions.map((question) => ({
      questionId: MongoObjectIdSchema.parse(question.questionId.toString()),
      title: question.title,
      technologyId: MongoObjectIdSchema.parse(question.technologyId.toString()),
      topicId: MongoObjectIdSchema.parse(question.topicId.toString()),
      difficulty: question.difficulty,
      tagIds: question.tagIds.map((id) =>
        MongoObjectIdSchema.parse(id.toString()),
      ),
      status: question.status,
      ...(question.confidence == null
        ? {}
        : { confidence: question.confidence }),
      ...(question.revealedAt == null
        ? {}
        : { revealedAt: serializeDate(question.revealedAt) }),
    })),
    createdAt: serializeDate(document.createdAt),
    updatedAt: serializeDate(document.updatedAt),
    ...(document.completedAt != null
      ? { completedAt: serializeDate(document.completedAt) }
      : {}),
  })
}

type FlashcardSelectionDocument = {
  _id: { toString(): string }
  title: string
}

export const practiceSessionRepository: PracticeSessionRepository = {
  async existingTopicIds(ids) {
    if (ids.length === 0) return []
    const topics = await TopicModel.find({ _id: { $in: ids } })
      .select('_id')
      .exec()
    return topics.map((topic) =>
      MongoObjectIdSchema.parse(topic._id.toString()),
    )
  },

  async countQuestions(filter) {
    return QuestionModel.countDocuments(buildQuestionFilter(filter)).exec()
  },

  async countFlashcards(filter) {
    return QuestionModel.countDocuments(buildFlashcardFilter(filter)).exec()
  },

  async selectQuestions(filter, requestedCount) {
    const questionFilter = buildQuestionFilter(filter)
    const selectionStages =
      requestedCount === null
        ? [
            { $set: { selectionOrder: { $rand: {} } } },
            { $sort: { selectionOrder: 1 as const } },
          ]
        : [{ $sample: { size: requestedCount } }]
    const selected = await QuestionModel.aggregate<QuestionSelectionDocument>([
      { $match: questionFilter },
      ...selectionStages,
      {
        $project: {
          title: 1,
          technologyId: 1,
          topicId: 1,
          difficulty: 1,
          tagIds: 1,
        },
      },
    ]).exec()

    return selected.map((question) => ({
      questionId: MongoObjectIdSchema.parse(question._id.toString()),
      title: question.title,
      technologyId: MongoObjectIdSchema.parse(question.technologyId.toString()),
      topicId: MongoObjectIdSchema.parse(question.topicId.toString()),
      difficulty: question.difficulty,
      tagIds: question.tagIds.map((id) =>
        MongoObjectIdSchema.parse(id.toString()),
      ),
      status: 'PENDING',
    }))
  },

  async selectFlashcards(filter, requestedCount) {
    const selectionStages =
      requestedCount === null
        ? [
            { $set: { selectionOrder: { $rand: {} } } },
            { $sort: { selectionOrder: 1 as const } },
          ]
        : [{ $sample: { size: requestedCount } }]
    const selected = await QuestionModel.aggregate<FlashcardSelectionDocument>([
      { $match: buildFlashcardFilter(filter) },
      ...selectionStages,
      { $project: { title: 1 } },
    ]).exec()

    return selected.map((question) => ({
      questionId: MongoObjectIdSchema.parse(question._id.toString()),
      title: question.title,
    }))
  },

  async create(input) {
    return toSession(
      await PracticeSessionModel.create({
        ...input,
        currentQuestionIndex: 0,
        status: 'IN_PROGRESS',
      }),
    )
  },

  async metricsData() {
    const sessions = await PracticeSessionModel.find({})
      .select('status createdAt questions.status questions.confidence')
      .lean()
      .exec()
    return sessions.map((session) => ({
      status: session.status,
      createdAt: session.createdAt,
      questions: session.questions.map((question) => ({
        status: question.status,
        ...(question.confidence == null
          ? {}
          : { confidence: question.confidence }),
      })),
    }))
  },

  async listInProgress() {
    const documents = await PracticeSessionModel.find({ status: 'IN_PROGRESS' })
      .sort({ updatedAt: -1 })
      .exec()
    return documents.map((document) =>
      PracticeSessionListItemSchema.parse({
        id: MongoObjectIdSchema.parse(document._id.toString()),
        status: document.status,
        currentQuestionIndex: document.currentQuestionIndex,
        totalQuestions: document.questions.length,
        createdAt: serializeDate(document.createdAt),
        updatedAt: serializeDate(document.updatedAt),
      }),
    )
  },

  async findById(id) {
    const document = await PracticeSessionModel.findById(id).exec()
    return document ? toSession(document) : null
  },

  async getQuestion(sessionId, questionId) {
    const session = await PracticeSessionModel.findOne({
      _id: sessionId,
      'questions.questionId': questionId,
    }).exec()
    if (!session) return null

    const stored = session.questions.find(
      (question) => question.questionId.toString() === questionId,
    )
    if (!stored) return null

    const questionDocument = await QuestionModel.findOne({
      _id: questionId,
      status: 'ACTIVE',
      isPrivate: { $ne: true },
    })
      .select(
        stored.revealedAt == null
          ? 'title technologyId topicId difficulty tagIds'
          : 'title technologyId topicId difficulty tagIds answer',
      )
      .exec()
    const question: PracticeQuestion = {
      questionId: MongoObjectIdSchema.parse(stored.questionId.toString()),
      title: questionDocument?.title ?? stored.title,
      technologyId: MongoObjectIdSchema.parse(
        questionDocument?.technologyId.toString() ??
          stored.technologyId.toString(),
      ),
      topicId: MongoObjectIdSchema.parse(
        questionDocument?.topicId.toString() ?? stored.topicId.toString(),
      ),
      difficulty: questionDocument?.difficulty ?? stored.difficulty,
      tagIds: (questionDocument?.tagIds ?? stored.tagIds).map((id) =>
        MongoObjectIdSchema.parse(id.toString()),
      ),
      status: stored.status,
      ...(stored.confidence == null ? {} : { confidence: stored.confidence }),
      ...(stored.revealedAt == null
        ? {}
        : { revealedAt: serializeDate(stored.revealedAt) }),
    }
    if (
      stored.revealedAt != null &&
      questionDocument?.answer &&
      questionDocument.answer.content != null
    ) {
      question.answer = {
        content: questionDocument.answer.content,
        format: questionDocument.answer.format,
        ...(typeof questionDocument.answer.shortAnswer === 'string'
          ? { shortAnswer: questionDocument.answer.shortAnswer }
          : {}),
        ...(typeof questionDocument.answer.mainPoints === 'string'
          ? { mainPoints: questionDocument.answer.mainPoints }
          : {}),
        ...(typeof questionDocument.answer.memoryMap === 'string'
          ? { memoryMap: questionDocument.answer.memoryMap }
          : {}),
      }
    }
    return PracticeQuestionSchema.parse(question)
  },

  async revealQuestion(sessionId, questionId) {
    const document = await PracticeSessionModel.findOneAndUpdate(
      {
        _id: sessionId,
        status: 'IN_PROGRESS',
        'questions.questionId': questionId,
      },
      { $set: { 'questions.$.revealedAt': new Date() } },
      { new: true, runValidators: true },
    ).exec()
    return document ? toSession(document) : null
  },

  async updateAttempt(sessionId, questionId, input) {
    const update =
      'confidence' in input
        ? {
            $set: {
              'questions.$.status': 'ANSWERED',
              'questions.$.confidence': input.confidence,
            },
          }
        : {
            $set: { 'questions.$.status': 'SKIPPED' },
            $unset: { 'questions.$.confidence': 1 },
          }
    const document = await PracticeSessionModel.findOneAndUpdate(
      {
        _id: sessionId,
        status: 'IN_PROGRESS',
        'questions.questionId': questionId,
      },
      update,
      { new: true, runValidators: true },
    ).exec()
    return document ? toSession(document) : null
  },

  async updateProgress(sessionId, currentQuestionIndex) {
    const document = await PracticeSessionModel.findOneAndUpdate(
      { _id: sessionId, status: 'IN_PROGRESS' },
      { $set: { currentQuestionIndex } },
      { new: true, runValidators: true },
    ).exec()
    return document ? toSession(document) : null
  },

  async complete(id) {
    const document = await PracticeSessionModel.findOneAndUpdate(
      { _id: id, status: 'IN_PROGRESS' },
      { $set: { status: 'COMPLETED', completedAt: new Date() } },
      { new: true, runValidators: true },
    ).exec()
    return document ? toSession(document) : null
  },
}
