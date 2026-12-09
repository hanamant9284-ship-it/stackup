import { QuestionListQuerySchema } from '@developer-prep/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QuestionModel } from './question.model.ts'
import { questionRepository } from './question.repository.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('questionRepository', () => {
  it('applies active-only filters, stable sorting, pagination, and answer projection', async () => {
    const query = QuestionListQuerySchema.parse({
      technologyId: '665000000000000000000001',
      topicId: '665000000000000000000002',
      difficulty: 'HARD',
      tagIds: '665000000000000000000003,665000000000000000000004',
      answerStatus: 'ANSWERED',
      search: 'Closures.*',
      sortBy: 'title',
      sortOrder: 'asc',
      page: 3,
      limit: 5,
    })
    const findQuery = QuestionModel.find({})
    const countQuery = QuestionModel.countDocuments({})
    const select = vi.spyOn(findQuery, 'select')
    const sort = vi.spyOn(findQuery, 'sort')
    const skip = vi.spyOn(findQuery, 'skip')
    const limit = vi.spyOn(findQuery, 'limit')
    vi.spyOn(findQuery, 'exec').mockResolvedValue([])
    vi.spyOn(countQuery, 'exec').mockResolvedValue(0)
    const find = vi.spyOn(QuestionModel, 'find').mockReturnValue(findQuery)
    const countDocuments = vi
      .spyOn(QuestionModel, 'countDocuments')
      .mockReturnValue(countQuery)

    await expect(questionRepository.list(query, 10)).resolves.toEqual({
      items: [],
      totalItems: 0,
    })
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'ACTIVE',
        technologyId: query.technologyId,
        topicId: query.topicId,
        difficulty: 'HARD',
        tagIds: { $in: query.tagIds },
        answer: { $exists: true },
        title: { $regex: 'Closures\\.\\*', $options: 'i' },
      }),
    )
    expect(countDocuments).toHaveBeenCalledWith(find.mock.calls[0]?.[0])
    expect(select).toHaveBeenCalledWith('-answer.content')
    expect(sort).toHaveBeenCalledWith({ title: 1, _id: 1 })
    expect(skip).toHaveBeenCalledWith(10)
    expect(limit).toHaveBeenCalledWith(5)
  })

  it('can include archived questions for library-wide duplicate checking', async () => {
    const query = QuestionListQuerySchema.parse({
      includeArchived: true,
    })
    const findQuery = QuestionModel.find({})
    const countQuery = QuestionModel.countDocuments({})
    vi.spyOn(findQuery, 'exec').mockResolvedValue([])
    vi.spyOn(countQuery, 'exec').mockResolvedValue(0)
    const find = vi.spyOn(QuestionModel, 'find').mockReturnValue(findQuery)
    vi.spyOn(QuestionModel, 'countDocuments').mockReturnValue(countQuery)

    await questionRepository.list(query, 0)

    expect(find).toHaveBeenCalledOnce()
    expect(find.mock.calls[0]?.[0]).not.toHaveProperty('status')
  })
})
