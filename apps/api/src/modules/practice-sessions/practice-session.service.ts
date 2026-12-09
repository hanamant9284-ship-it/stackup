import type {
  CreatePracticeSessionInput,
  PracticeEligibleQuestionCountQuery,
  MongoObjectId,
  PracticeQuestion,
  PracticeSession,
  PracticeSessionListItem,
  PracticeSessionSummary,
  UpdatePracticeAttemptInput,
} from '@developer-prep/shared'
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../common/app-error.ts'
import type {
  PracticeSessionCreateRecord,
  PracticeSessionRepository,
} from './practice-session.repository.ts'
import { practiceSessionRepository } from './practice-session.repository.ts'

export interface PracticeSessionOperations {
  listInProgress(): Promise<PracticeSessionListItem[]>
  countEligibleQuestions(
    input: PracticeEligibleQuestionCountQuery,
  ): Promise<{ count: number }>
  create(input: CreatePracticeSessionInput): Promise<PracticeSession>
  get(id: MongoObjectId): Promise<PracticeSession>
  getQuestion(
    id: MongoObjectId,
    questionId: MongoObjectId,
  ): Promise<PracticeQuestion>
  revealQuestion(
    id: MongoObjectId,
    questionId: MongoObjectId,
  ): Promise<PracticeQuestion>
  updateAttempt(
    id: MongoObjectId,
    questionId: MongoObjectId,
    input: UpdatePracticeAttemptInput,
  ): Promise<PracticeSession>
  updateProgress(
    id: MongoObjectId,
    currentQuestionIndex: number,
  ): Promise<PracticeSession>
  complete(id: MongoObjectId): Promise<PracticeSessionSummary>
  summary(id: MongoObjectId): Promise<PracticeSessionSummary>
}

function requestedCount(count: CreatePracticeSessionInput['questionCount']) {
  return count === 'ALL' ? null : Number(count)
}

function buildSummary(session: PracticeSession): PracticeSessionSummary {
  const confidenceDistribution = { L1: 0, L2: 0, L3: 0, L4: 0 }
  for (const question of session.questions) {
    if (question.confidence) {
      confidenceDistribution[question.confidence] += 1
    }
  }
  const answeredQuestions = session.questions.filter(
    (question) => question.status === 'ANSWERED',
  ).length
  const skippedQuestions = session.questions.filter(
    (question) => question.status === 'SKIPPED',
  ).length
  return {
    sessionId: session.id,
    totalQuestions: session.questions.length,
    answeredQuestions,
    skippedQuestions,
    pendingQuestions: session.questions.filter(
      (question) => question.status === 'PENDING',
    ).length,
    answersRevealed: session.questions.filter(
      (question) => question.revealedAt !== undefined,
    ).length,
    confidenceDistribution,
    questions: session.questions,
    questionsToReview: session.questions.filter(
      (question) =>
        question.status === 'ANSWERED' &&
        (question.confidence === 'L1' || question.confidence === 'L2'),
    ),
  }
}

export class PracticeSessionService implements PracticeSessionOperations {
  private readonly repository: PracticeSessionRepository

  constructor(
    repository: PracticeSessionRepository = practiceSessionRepository,
  ) {
    this.repository = repository
  }

  listInProgress(): Promise<PracticeSessionListItem[]> {
    return this.repository.listInProgress()
  }

  async countEligibleQuestions(
    input: PracticeEligibleQuestionCountQuery,
  ): Promise<{ count: number }> {
    await this.validateTopics(input.topicIds)
    const count = await this.repository.countQuestions({
      topicIds: input.topicIds,
      difficulty: input.difficulty,
    })
    return { count }
  }

  async create(input: CreatePracticeSessionInput): Promise<PracticeSession> {
    await this.validateTopics(input.topicIds)

    const count = requestedCount(input.questionCount)
    const selection = await this.repository.selectQuestions(
      { topicIds: input.topicIds, difficulty: input.difficulty },
      count,
    )
    if (selection.total === 0) {
      throw new BadRequestError('No active questions match these filters.')
    }
    if (count !== null && selection.total < count) {
      throw new ValidationError([
        {
          path: 'questionCount',
          message: `Only ${selection.total} matching active questions are available.`,
        },
      ])
    }
    const expectedCount = count ?? selection.total
    if (selection.questions.length !== expectedCount) {
      throw new ConflictError(
        'The matching question set changed while creating the session. Please try again.',
      )
    }
    const questionIds = selection.questions.map(
      (question) => question.questionId,
    )
    if (new Set(questionIds).size !== questionIds.length) {
      throw new ConflictError(
        'Question selection returned duplicates. Please try again.',
      )
    }

    const record: PracticeSessionCreateRecord = {
      ...input,
      questions: selection.questions,
    }
    return this.repository.create(record)
  }

  async get(id: MongoObjectId): Promise<PracticeSession> {
    return this.requireSession(id)
  }

  async getQuestion(
    id: MongoObjectId,
    questionId: MongoObjectId,
  ): Promise<PracticeQuestion> {
    const session = await this.requireSession(id)
    this.requireSessionQuestion(session, questionId)
    const question = await this.repository.getQuestion(id, questionId)
    if (!question) throw new NotFoundError('Practice question not found.')
    return question
  }

  async revealQuestion(
    id: MongoObjectId,
    questionId: MongoObjectId,
  ): Promise<PracticeQuestion> {
    const session = await this.requireInProgressSession(id)
    this.requireSessionQuestion(session, questionId)
    const updated = await this.repository.revealQuestion(id, questionId)
    if (!updated) {
      throw new ConflictError('This practice session is no longer in progress.')
    }
    return this.getQuestion(id, questionId)
  }

  async updateAttempt(
    id: MongoObjectId,
    questionId: MongoObjectId,
    input: UpdatePracticeAttemptInput,
  ): Promise<PracticeSession> {
    const session = await this.requireInProgressSession(id)
    this.requireSessionQuestion(session, questionId)
    const updated = await this.repository.updateAttempt(id, questionId, input)
    if (!updated) {
      throw new ConflictError('This practice session is no longer in progress.')
    }
    return updated
  }

  async updateProgress(
    id: MongoObjectId,
    currentQuestionIndex: number,
  ): Promise<PracticeSession> {
    const session = await this.requireInProgressSession(id)
    if (currentQuestionIndex >= session.questions.length) {
      throw new ValidationError([
        {
          path: 'currentQuestionIndex',
          message: 'The current question index is outside this session.',
        },
      ])
    }
    const updated = await this.repository.updateProgress(
      id,
      currentQuestionIndex,
    )
    if (!updated) {
      throw new ConflictError('This practice session is no longer in progress.')
    }
    return updated
  }

  async complete(id: MongoObjectId): Promise<PracticeSessionSummary> {
    const session = await this.requireSession(id)
    if (session.status === 'COMPLETED') return buildSummary(session)
    const completed = await this.repository.complete(id)
    if (!completed) {
      const current = await this.requireSession(id)
      if (current.status === 'COMPLETED') return buildSummary(current)
      throw new ConflictError('This practice session could not be completed.')
    }
    return buildSummary(completed)
  }

  async summary(id: MongoObjectId): Promise<PracticeSessionSummary> {
    const session = await this.requireSession(id)
    if (session.status !== 'COMPLETED') {
      throw new ConflictError('The practice session is not complete yet.')
    }
    return buildSummary(session)
  }

  private async requireSession(id: MongoObjectId): Promise<PracticeSession> {
    const session = await this.repository.findById(id)
    if (!session) throw new NotFoundError('Practice session not found.')
    return session
  }

  private async validateTopics(topicIds: MongoObjectId[]): Promise<void> {
    const existingTopicIds = await this.repository.existingTopicIds(topicIds)
    if (existingTopicIds.length !== topicIds.length) {
      throw new ValidationError([
        {
          path: 'topicIds',
          message: 'One or more selected topics do not exist.',
        },
      ])
    }
  }

  private async requireInProgressSession(
    id: MongoObjectId,
  ): Promise<PracticeSession> {
    const session = await this.requireSession(id)
    if (session.status !== 'IN_PROGRESS') {
      throw new ConflictError('This practice session is already complete.')
    }
    return session
  }

  private requireSessionQuestion(
    session: PracticeSession,
    questionId: MongoObjectId,
  ): void {
    if (
      !session.questions.some((question) => question.questionId === questionId)
    ) {
      throw new NotFoundError('Practice question not found.')
    }
  }
}

export const practiceSessionService = new PracticeSessionService()
