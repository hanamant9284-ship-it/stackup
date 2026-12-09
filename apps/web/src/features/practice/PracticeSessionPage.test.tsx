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

vi.mock('./practice-api', () => api)
vi.mock('@/features/questions/question-data', () => ({
  useQuestionLookups: () => ({
    technologiesQuery: { data: [], error: null },
    topicsQuery: { data: [], error: null },
    tagsQuery: { data: [], error: null },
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
    expect(screen.queryByText('Stored answer')).toBeNull()
    await user.click(screen.getByRole('button', { name: /reveal answer/i }))
    expect(await screen.findByText('Stored answer')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /L2 · Basic/i }))

    await waitFor(() => {
      expect(api.updatePracticeAttempt.mock.calls[0]?.[2]).toEqual({
        confidence: 'L2',
      })
    })
    expect(
      screen.getByText('Attempt status: answered · Confidence L2'),
    ).toBeTruthy()
  })
})
