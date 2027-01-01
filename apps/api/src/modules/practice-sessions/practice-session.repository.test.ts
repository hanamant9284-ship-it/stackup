import { MongoObjectIdSchema } from '@developer-prep/shared'
import { Types } from 'mongoose'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QuestionModel } from '../questions/question.model.ts'
import { PracticeSessionModel } from './practice-session.model.ts'
import { practiceSessionRepository } from './practice-session.repository.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('practiceSessionRepository', () => {
  it('counts only active questions with nonblank short answers', async () => {
    const topicId = MongoObjectIdSchema.parse('665000000000000000000002')
    const query = QuestionModel.countDocuments({})
    vi.spyOn(query, 'exec').mockResolvedValue(4)
    const countDocuments = vi
      .spyOn(QuestionModel, 'countDocuments')
      .mockReturnValue(query)

    await expect(
      practiceSessionRepository.countFlashcards({
        topicIds: [topicId],
        difficulty: 'HARD',
      }),
    ).resolves.toBe(4)

    expect(countDocuments).toHaveBeenCalledWith({
      status: 'ACTIVE',
      isPrivate: { $ne: true },
      topicId: { $in: [new Types.ObjectId(topicId)] },
      difficulty: 'HARD',
      'answer.shortAnswer': /\S/,
    })
  })

  it('loads only the session and attempt fields needed for metrics', async () => {
    const query = PracticeSessionModel.find({})
    const select = vi.spyOn(query, 'select')
    const lean = vi.spyOn(query, 'lean')
    const exec = vi.spyOn(query, 'exec').mockResolvedValue([])
    const find = vi.spyOn(PracticeSessionModel, 'find').mockReturnValue(query)

    await expect(practiceSessionRepository.metricsData()).resolves.toEqual([])

    expect(find).toHaveBeenCalledWith({})
    expect(select).toHaveBeenCalledWith(
      'status createdAt questions.status questions.confidence',
    )
    expect(lean).toHaveBeenCalledOnce()
    expect(exec).toHaveBeenCalledOnce()
  })

  it('samples matching questions in one aggregation without a separate count query', async () => {
    const questionId = MongoObjectIdSchema.parse('665000000000000000000001')
    const topicId = MongoObjectIdSchema.parse('665000000000000000000002')
    const technologyId = MongoObjectIdSchema.parse('665000000000000000000003')
    const aggregateQuery = QuestionModel.aggregate([])
    const exec = vi.spyOn(aggregateQuery, 'exec').mockResolvedValue([
      {
        _id: new Types.ObjectId(questionId),
        title: 'Explain closures',
        technologyId: new Types.ObjectId(technologyId),
        topicId: new Types.ObjectId(topicId),
        difficulty: 'HARD',
        tagIds: [],
      },
    ])
    const aggregate = vi
      .spyOn(QuestionModel, 'aggregate')
      .mockReturnValue(aggregateQuery)
    const countDocuments = vi.spyOn(QuestionModel, 'countDocuments')

    await expect(
      practiceSessionRepository.selectQuestions(
        { topicIds: [topicId], difficulty: 'HARD' },
        5,
      ),
    ).resolves.toEqual([
      {
        questionId,
        title: 'Explain closures',
        technologyId,
        topicId,
        difficulty: 'HARD',
        tagIds: [],
        status: 'PENDING',
      },
    ])

    expect(aggregate).toHaveBeenCalledWith([
      {
        $match: {
          status: 'ACTIVE',
          isPrivate: { $ne: true },
          topicId: { $in: [new Types.ObjectId(topicId)] },
          difficulty: 'HARD',
        },
      },
      { $sample: { size: 5 } },
      {
        $project: {
          title: 1,
          technologyId: 1,
          topicId: 1,
          difficulty: 1,
          tagIds: 1,
        },
      },
    ])
    expect(exec).toHaveBeenCalledOnce()
    expect(countDocuments).not.toHaveBeenCalled()
  })

  it('randomizes all matching questions without a separate count query', async () => {
    const aggregateQuery = QuestionModel.aggregate([])
    vi.spyOn(aggregateQuery, 'exec').mockResolvedValue([])
    const aggregate = vi
      .spyOn(QuestionModel, 'aggregate')
      .mockReturnValue(aggregateQuery)
    const countDocuments = vi.spyOn(QuestionModel, 'countDocuments')

    await expect(
      practiceSessionRepository.selectQuestions(
        { topicIds: [], difficulty: 'ALL' },
        null,
      ),
    ).resolves.toEqual([])

    expect(aggregate).toHaveBeenCalledWith([
      { $match: { status: 'ACTIVE', isPrivate: { $ne: true } } },
      { $set: { selectionOrder: { $rand: {} } } },
      { $sort: { selectionOrder: 1 } },
      {
        $project: {
          title: 1,
          technologyId: 1,
          topicId: 1,
          difficulty: 1,
          tagIds: 1,
        },
      },
    ])
    expect(countDocuments).not.toHaveBeenCalled()
  })

  it('selects flashcards with short answers without returning the answers in the deck', async () => {
    const questionId = MongoObjectIdSchema.parse('665000000000000000000001')
    const aggregateQuery = QuestionModel.aggregate([])
    const exec = vi.spyOn(aggregateQuery, 'exec').mockResolvedValue([
      {
        _id: new Types.ObjectId(questionId),
        title: 'Explain closures',
      },
    ])
    const aggregate = vi
      .spyOn(QuestionModel, 'aggregate')
      .mockReturnValue(aggregateQuery)

    await expect(
      practiceSessionRepository.selectFlashcards(
        { topicIds: [], difficulty: 'ALL' },
        5,
      ),
    ).resolves.toEqual([{ questionId, title: 'Explain closures' }])

    expect(aggregate).toHaveBeenCalledWith([
      {
        $match: {
          status: 'ACTIVE',
          isPrivate: { $ne: true },
          'answer.shortAnswer': /\S/,
        },
      },
      { $sample: { size: 5 } },
      { $project: { title: 1 } },
    ])
    expect(exec).toHaveBeenCalledOnce()
  })
})
