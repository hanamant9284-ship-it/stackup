// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PracticePage } from './PracticePage'

const practiceApi = vi.hoisted(() => ({
  countEligiblePracticeQuestions: vi.fn(),
  createPracticeSession: vi.fn(),
  listInProgressPracticeSessions: vi.fn(),
}))

vi.mock('./practice-api', () => practiceApi)
vi.mock('@/features/questions/question-data', () => ({
  useQuestionLookups: () => ({
    technologiesQuery: {
      data: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    },
    topicsQuery: {
      data: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    },
  }),
}))

function renderPracticePage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PracticePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('PracticePage', () => {
  it('disables starting when fewer questions match than the selected count', async () => {
    practiceApi.countEligiblePracticeQuestions.mockResolvedValue(4)
    practiceApi.listInProgressPracticeSessions.mockResolvedValue([])
    renderPracticePage()

    await screen.findByText(/4 active questions match/)
    expect(screen.getByRole('option', { name: /10/ })).toHaveProperty(
      'disabled',
      true,
    )
    expect(screen.getByRole('button', { name: /start practice/i })).toHaveProperty(
      'disabled',
      true,
    )
  })

  it('starts a session with the selected filters when the requested count is available', async () => {
    const user = userEvent.setup()
    practiceApi.countEligiblePracticeQuestions.mockResolvedValue(5)
    practiceApi.listInProgressPracticeSessions.mockResolvedValue([])
    practiceApi.createPracticeSession.mockResolvedValue({
      id: '665000000000000000000001',
    })
    renderPracticePage()

    await screen.findByText(/5 active questions match/)
    await user.selectOptions(screen.getByLabelText('Question count'), '5')
    await user.selectOptions(
      screen.getByLabelText('Difficulty'),
      'MEDIUM',
    )
    await user.click(screen.getByRole('button', { name: /start practice/i }))

    await waitFor(() => {
      expect(practiceApi.createPracticeSession.mock.calls[0]?.[0]).toEqual({
        topicIds: [],
        difficulty: 'MEDIUM',
        questionCount: '5',
      })
    })
  })
})
