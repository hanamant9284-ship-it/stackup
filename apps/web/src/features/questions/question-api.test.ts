import { afterEach, describe, expect, it, vi } from 'vitest'
import { MongoObjectIdSchema } from '@developer-prep/shared'
import {
  archiveQuestion,
  createQuestion,
  deleteQuestion,
  getQuestion,
  listQuestions,
  updateQuestion,
  updateQuestionAnswer,
} from './question-api'

const technologyId = MongoObjectIdSchema.parse('665000000000000000000002')
const topicId = MongoObjectIdSchema.parse('665000000000000000000003')
const tagId = MongoObjectIdSchema.parse('665000000000000000000004')
const question = {
  id: '665000000000000000000001',
  title: 'Explain closures',
  technologyId,
  topicId,
  difficulty: 'MEDIUM',
  tagIds: [tagId],
  status: 'ACTIVE',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
  answer: { content: 'A closure retains lexical scope.', format: 'MARKDOWN' },
}

const questionListItem = {
  id: '665000000000000000000001',
  title: 'Explain closures',
  technologyId,
  topicId,
  difficulty: 'MEDIUM',
  tagIds: [tagId],
  hasAnswer: true,
  status: 'ACTIVE',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('question API client', () => {
  it('sends URL filters and validates answer-safe list responses', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [questionListItem],
            pagination: {
              page: 2,
              limit: 5,
              totalItems: 8,
              totalPages: 2,
            },
          },
        }),
        { headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      listQuestions({
        page: 2,
        limit: 5,
        sortBy: 'createdAt',
        sortOrder: 'asc',
        technologyId,
        topicId,
        difficulty: 'MEDIUM',
        tagIds: [tagId],
        answerStatus: 'ANSWERED',
        search: 'closure',
        includeArchived: false,
      }),
    ).resolves.toMatchObject({
      items: [{ id: questionListItem.id, hasAnswer: true }],
      pagination: { page: 2, limit: 5 },
    })
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `/api/v1/questions?page=2&limit=5&sortBy=createdAt&sortOrder=asc&technologyId=${technologyId}&topicId=${topicId}&difficulty=MEDIUM&tagIds=${tagId}&answerStatus=ANSWERED&search=closure`,
    )
  })

  it('rejects list responses that expose answer content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              items: [{ ...questionListItem, answer: { content: 'secret' } }],
              pagination: {
                page: 1,
                limit: 20,
                totalItems: 1,
                totalPages: 1,
              },
            },
          }),
          { headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )

    await expect(
      listQuestions({
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        tagIds: [],
        includeArchived: false,
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_RESPONSE',
    })
  })

  it('can include archived questions for duplicate lookups', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [],
            pagination: {
              page: 1,
              limit: 100,
              totalItems: 0,
              totalPages: 0,
            },
          },
        }),
        { headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await listQuestions({
      page: 1,
      limit: 100,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      tagIds: [],
      includeArchived: true,
    })

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      '/api/v1/questions?page=1&limit=100&sortBy=createdAt&sortOrder=desc&includeArchived=true',
    )
  })

  it('uses the Question CRUD, answer, and archive endpoints', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: question }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: question }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: question }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: question }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: question }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getQuestion(question.id)).resolves.toMatchObject({
      answer: { content: question.answer.content },
    })
    await expect(
      createQuestion({
        title: question.title,
        technologyId,
        topicId,
        difficulty: 'MEDIUM',
        tagNames: ['Internals'],
      }),
    ).resolves.toMatchObject({ title: question.title })
    await expect(
      updateQuestion(question.id, { title: 'Updated closure prompt' }),
    ).resolves.toMatchObject({ title: question.title })
    await expect(
      updateQuestionAnswer(question.id, {
        content: '',
        format: 'MARKDOWN',
      }),
    ).resolves.toMatchObject({
      answer: { content: question.answer.content },
    })
    await expect(archiveQuestion(question.id)).resolves.toMatchObject({
      status: 'ACTIVE',
    })
    await expect(deleteQuestion(question.id)).resolves.toBeUndefined()

    expect(
      fetchMock.mock.calls.map(([url, init]) => [url, init?.method]),
    ).toEqual([
      [`/api/v1/questions/${question.id}`, undefined],
      ['/api/v1/questions', 'POST'],
      [`/api/v1/questions/${question.id}`, 'PATCH'],
      [`/api/v1/questions/${question.id}/answer`, 'PATCH'],
      [`/api/v1/questions/${question.id}/archive`, 'PATCH'],
      [`/api/v1/questions/${question.id}`, 'DELETE'],
    ])
    expect(fetchMock.mock.calls[3]?.[1]).toMatchObject({
      body: JSON.stringify({ content: '', format: 'MARKDOWN' }),
    })
  })
})
