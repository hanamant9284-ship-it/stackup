import { MongoObjectIdSchema } from '@developer-prep/shared'
import type {
  PracticeQuestion,
  PracticeSession,
  PracticeSessionListItem,
  PracticeSessionQuestion,
} from '@developer-prep/shared'
import { CreatePracticeSessionInputSchema } from '@developer-prep/shared'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConflictError, ValidationError } from '../../common/app-error.ts'
import type { PracticeSessionRepository } from './practice-session.repository.ts'
import { PracticeSessionService } from './practice-session.service.ts'

const sessionId = MongoObjectIdSchema.parse('665000000000000000000001')
const topicId = MongoObjectIdSchema.parse('665000000000000000000002')
const technologyId = MongoObjectIdSchema.parse('665000000000000000000003')
const questionIds = [
  MongoObjectIdSchema.parse('665000000000000000000004'),
  MongoObjectIdSchema.parse('665000000000000000000005'),
  MongoObjectIdSchema.parse('665000000000000000000006'),
  MongoObjectIdSchema.parse('665000000000000000000007'),
  MongoObjectIdSchema.parse('665000000000000000000008'),
]
const timestamp = '2026-12-10T00:00:00.000Z'

const sessionQuestions: PracticeSessionQuestion[] = questionIds.map(
  (questionId, index) => ({
    questionId,
    title: `Question ${index + 1}`,
    technologyId,
    topicId,
    difficulty: 'MEDIUM',
    tagIds: [],
    status: 'PENDING',
  }),
)
function questionIdAt(index: number) {
  const questionId = questionIds[index]
  if (!questionId) throw new Error(`Missing question ID at index ${index}.`)
  return questionId
}

function questionAt(index: number) {
  const question = sessionQuestions[index]
  if (!question) throw new Error(`Missing question at index ${index}.`)
  return question
}

const session: PracticeSession = {
  id: sessionId,
  status: 'IN_PROGRESS',
  topicIds: [topicId],
  difficulty: 'ALL',
  questionCount: '5',
  currentQuestionIndex: 0,
  questions: sessionQuestions,
  createdAt: timestamp,
  updatedAt: timestamp,
}

function createRepository(
  overrides: Partial<PracticeSessionRepository> = {},
): PracticeSessionRepository {
  return {
    existingTopicIds: vi.fn().mockImplementation((ids) => ids),
    countQuestions: vi.fn().mockResolvedValue(5),
    selectQuestions: vi.fn().mockResolvedValue({
      total: 5,
      questions: sessionQuestions,
    }),
    create: vi.fn().mockResolvedValue(session),
    listInProgress: vi
      .fn()
      .mockResolvedValue([] satisfies PracticeSessionListItem[]),
    findById: vi.fn().mockResolvedValue(session),
    getQuestion: vi.fn().mockResolvedValue({
      ...questionAt(0),
    } satisfies PracticeQuestion),
    revealQuestion: vi.fn().mockResolvedValue(session),
    updateAttempt: vi.fn().mockResolvedValue(session),
    updateProgress: vi.fn().mockResolvedValue(session),
    complete: vi.fn().mockResolvedValue({ ...session, status: 'COMPLETED' }),
    ...overrides,
  }
}

describe('PracticeSessionService', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('creates a randomized one-time question selection and persists its order', async () => {
    const repository = createRepository()
    const service = new PracticeSessionService(repository)
    const input = CreatePracticeSessionInputSchema.parse({
      topicIds: [topicId],
      difficulty: 'HARD',
      questionCount: '5',
    })

    await expect(service.create(input)).resolves.toEqual(session)
    expect(repository.selectQuestions).toHaveBeenCalledWith(
      { topicIds: [topicId], difficulty: 'HARD' },
      5,
    )
    expect(repository.create).toHaveBeenCalledWith({
      ...input,
      questions: sessionQuestions,
    })
  })

  it('counts only eligible filters for practice setup', async () => {
    const repository = createRepository()
    const service = new PracticeSessionService(repository)
    await expect(
      service.countEligibleQuestions({
        topicIds: [topicId],
        difficulty: 'HARD',
      }),
    ).resolves.toEqual({ count: 5 })
    expect(repository.countQuestions).toHaveBeenCalledWith({
      topicIds: [topicId],
      difficulty: 'HARD',
    })
  })

  it('rejects invalid topics, insufficient matches, and empty matches', async () => {
    const input = CreatePracticeSessionInputSchema.parse({
      topicIds: [topicId],
      questionCount: '5',
    })
    const unknownTopicRepository = createRepository({
      existingTopicIds: vi.fn().mockResolvedValue([]),
    })
    await expect(
      new PracticeSessionService(unknownTopicRepository).create(input),
    ).rejects.toBeInstanceOf(ValidationError)
    expect(unknownTopicRepository.selectQuestions).not.toHaveBeenCalled()

    const insufficientRepository = createRepository({
      selectQuestions: vi.fn().mockResolvedValue({
        total: 4,
        questions: sessionQuestions.slice(0, 4),
      }),
    })
    await expect(
      new PracticeSessionService(insufficientRepository).create(input),
    ).rejects.toMatchObject({
      details: [
        {
          path: 'questionCount',
          message: 'Only 4 matching active questions are available.',
        },
      ],
    })
    expect(insufficientRepository.create).not.toHaveBeenCalled()

    const emptyRepository = createRepository({
      selectQuestions: vi.fn().mockResolvedValue({ total: 0, questions: [] }),
    })
    await expect(
      new PracticeSessionService(emptyRepository).create(input),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: 'No active questions match these filters.',
    })
  })

  it('reveals an answer only through the explicit reveal operation', async () => {
    const repository = createRepository({
      getQuestion: vi
        .fn()
        .mockResolvedValueOnce({ ...sessionQuestions[0] })
        .mockResolvedValueOnce({
          ...sessionQuestions[0],
          answer: { content: 'Answer', format: 'MARKDOWN' },
        }),
    })
    const service = new PracticeSessionService(repository)
    const question = await service.getQuestion(sessionId, questionIdAt(0))

    expect(question).not.toHaveProperty('answer')
    const revealed = await service.revealQuestion(sessionId, questionIdAt(0))
    expect(repository.revealQuestion).toHaveBeenCalledWith(
      sessionId,
      questionIdAt(0),
    )
    expect(revealed.answer).toEqual({
      content: 'Answer',
      format: 'MARKDOWN',
    })
  })

  it('persists confidence and progress, rejecting out-of-range navigation', async () => {
    const repository = createRepository()
    const service = new PracticeSessionService(repository)

    await service.updateAttempt(sessionId, questionIdAt(0), {
      confidence: 'L2',
    })
    expect(repository.updateAttempt).toHaveBeenCalledWith(
      sessionId,
      questionIdAt(0),
      { confidence: 'L2' },
    )
    await service.updateProgress(sessionId, 4)
    expect(repository.updateProgress).toHaveBeenCalledWith(sessionId, 4)
    await expect(service.updateProgress(sessionId, 5)).rejects.toBeInstanceOf(
      ValidationError,
    )
  })

  it('completes once and summarizes answered, skipped, pending, reveals, and revision items', async () => {
    const completedSession: PracticeSession = {
      ...session,
      status: 'COMPLETED',
      questions: [
        {
          ...questionAt(0),
          status: 'ANSWERED',
          confidence: 'L1',
          revealedAt: timestamp,
        },
        { ...questionAt(1), status: 'ANSWERED', confidence: 'L3' },
        { ...questionAt(2), status: 'SKIPPED' },
        questionAt(3),
        questionAt(4),
      ],
    }
    const repository = createRepository({
      complete: vi.fn().mockResolvedValue(completedSession),
    })
    const service = new PracticeSessionService(repository)
    const summary = await service.complete(sessionId)

    expect(summary).toMatchObject({
      totalQuestions: 5,
      answeredQuestions: 2,
      skippedQuestions: 1,
      pendingQuestions: 2,
      answersRevealed: 1,
      confidenceDistribution: { L1: 1, L2: 0, L3: 1, L4: 0 },
      questionsToReview: [
        expect.objectContaining({ status: 'ANSWERED', confidence: 'L1' }),
      ],
    })
    expect(repository.complete).toHaveBeenCalledWith(sessionId)

    const alreadyCompletedRepository = createRepository({
      findById: vi.fn().mockResolvedValue(completedSession),
    })
    const alreadyCompletedService = new PracticeSessionService(
      alreadyCompletedRepository,
    )
    await alreadyCompletedService.complete(sessionId)
    expect(alreadyCompletedRepository.complete).not.toHaveBeenCalled()

    const noLongerActive = createRepository({
      findById: vi.fn().mockResolvedValue(completedSession),
    })
    await expect(
      new PracticeSessionService(noLongerActive).updateProgress(sessionId, 0),
    ).rejects.toBeInstanceOf(ConflictError)
  })
})
