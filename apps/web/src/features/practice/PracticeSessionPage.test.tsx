// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PracticeSessionPage } from './PracticeSessionPage'

const api = vi.hoisted(() => ({
  completePracticeSession: vi.fn(),
  getPracticeQuestion: vi.fn(),
  getPracticeSession: vi.fn(),
  revealPracticeAnswer: vi.fn(),
  updatePracticeAttempt: vi.fn(),
  updatePracticeProgress: vi.fn(),
}))
const questionApi = vi.hoisted(() => ({
  updateQuestion: vi.fn(),
  updateQuestionAnswer: vi.fn(),
}))
const tagApi = vi.hoisted(() => ({
  createTag: vi.fn(),
  listTags: vi.fn(),
}))

vi.mock('./practice-api', () => api)
vi.mock('@/features/questions/question-api', () => questionApi)
vi.mock('@/features/tags/tag-api', () => tagApi)
vi.mock('@/features/questions/question-data', () => ({
  useQuestionLookups: () => ({
    technologiesQuery: {
      data: [{ id: technologyId, name: 'JavaScript', isActive: true }],
      error: null,
      isLoading: false,
    },
    topicsQuery: {
      data: [
        {
          id: topicId,
          technologyId,
          name: 'Closures',
          isActive: true,
        },
      ],
      error: null,
      isLoading: false,
    },
    tagsQuery: { data: [], error: null, isLoading: false },
  }),
}))

const sessionId = '665000000000000000000001'
const questionId = '665000000000000000000002'
const technologyId = '665000000000000000000003'
const topicId = '665000000000000000000004'
const timestamp = '2026-12-10T00:00:00.000Z'
const question = {
  questionId,
  title: 'Explain closures',
  technologyId,
  topicId,
  difficulty: 'MEDIUM',
  tagIds: [],
  status: 'PENDING',
}
const session = {
  id: sessionId,
  status: 'IN_PROGRESS',
  topicIds: [topicId],
  difficulty: 'ALL',
  questionCount: '5',
  currentQuestionIndex: 0,
  questions: [question],
  createdAt: timestamp,
  updatedAt: timestamp,
}

function renderSession() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/practice/${sessionId}`]}>
        <Routes>
          <Route element={<PracticeSessionPage />} path="/practice/:id" />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('PracticeSessionPage', () => {
  it('keeps answers hidden until reveal and records selected confidence', async () => {
    const user = userEvent.setup()
    api.getPracticeSession.mockResolvedValue(session)
    api.getPracticeQuestion.mockResolvedValue(question)
    api.revealPracticeAnswer.mockResolvedValue({
      ...question,
      revealedAt: timestamp,
      answer: { content: 'Stored answer', format: 'PLAIN_TEXT' },
    })
    api.updatePracticeAttempt.mockResolvedValue({
      ...session,
      questions: [{ ...question, status: 'ANSWERED', confidence: 'L2' }],
    })
    renderSession()

    await screen.findByText('Explain closures')
    expect(screen.getByRole('heading', { name: 'Confidence' })).toBeTruthy()
    expect(
      screen.getByRole('button', {
        name: 'Confidence L2: Basic. Partial explanation.',
      }),
    ).toBeTruthy()
    expect(document.querySelector('.practice-navigation')?.className).toContain(
      'fixed',
    )
    expect(screen.queryByText('Stored answer')).toBeNull()
    await user.click(screen.getByRole('button', { name: /reveal answer/i }))
    expect(await screen.findByText('Stored answer')).toBeTruthy()
    await user.click(
      screen.getByRole('button', { name: /Confidence L2: Basic/i }),
    )

    await waitFor(() => {
      expect(api.updatePracticeAttempt.mock.calls[0]?.[2]).toEqual({
        confidence: 'L2',
      })
    })
    expect(
      screen.getByText('Attempt status: answered · Confidence L2'),
    ).toBeTruthy()
  })

  it('updates saved question metadata and tags from practice mode', async () => {
    const user = userEvent.setup()
    const tag = {
      id: '665000000000000000000005',
      name: 'closures',
      normalizedName: 'closures',
    }
    api.getPracticeSession.mockResolvedValue(session)
    api.getPracticeQuestion.mockResolvedValue(question)
    tagApi.listTags.mockResolvedValue({ items: [tag] })
    questionApi.updateQuestion.mockResolvedValue({
      ...question,
      id: questionId,
      title: 'Explain lexical closures',
      tagIds: [tag.id],
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    renderSession()

    await screen.findByText('Explain closures')
    await user.click(screen.getByRole('button', { name: 'Edit question' }))
    const title = screen.getByLabelText('Question title')
    await user.clear(title)
    await user.type(title, 'Explain lexical closures')
    const tags = screen.getByRole('combobox', { name: 'Custom tags' })
    await user.type(tags, 'closures')
    await user.click(await screen.findByRole('option', { name: /closures/ }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => {
      expect(questionApi.updateQuestion).toHaveBeenCalledWith(
        questionId,
        expect.objectContaining({
          title: 'Explain lexical closures',
          tagNames: ['closures'],
        }),
      )
    })
  })

  it('saves the answer and short answer globally after reveal', async () => {
    const user = userEvent.setup()
    const revealedQuestion = {
      ...question,
      revealedAt: timestamp,
      answer: { content: 'Stored answer', format: 'MARKDOWN' },
    }
    api.getPracticeSession.mockResolvedValue(session)
    api.getPracticeQuestion.mockResolvedValue(revealedQuestion)
    questionApi.updateQuestionAnswer.mockResolvedValue({
      ...revealedQuestion,
      id: questionId,
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
      answer: {
        ...revealedQuestion.answer,
        shortAnswer: 'A function with its captured scope.',
      },
    })
    renderSession()

    await screen.findByText('Stored answer')
    await user.click(screen.getByRole('button', { name: 'Edit answer' }))
    await user.type(
      screen.getByLabelText('Short answer'),
      'A function with its captured scope.',
    )
    await user.click(screen.getByRole('button', { name: 'Save answer' }))

    await waitFor(() => {
      expect(questionApi.updateQuestionAnswer).toHaveBeenCalledWith(
        questionId,
        {
          content: 'Stored answer',
          format: 'MARKDOWN',
          shortAnswer: 'A function with its captured scope.',
        },
      )
    })
  })
})
