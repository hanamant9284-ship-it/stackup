// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PracticePage } from './PracticePage'

const practiceApi = vi.hoisted(() => ({
  countEligibleFlashcards: vi.fn().mockResolvedValue(0),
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

function CurrentSearchParams() {
  const { pathname, search } = useLocation()
  return (
    <>
      <output data-testid="location-pathname">{pathname}</output>
      <output data-testid="location-search">{search}</output>
    </>
  )
}

function renderPracticePage(initialEntry = '/practice') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <CurrentSearchParams />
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
    expect(
      screen.getByRole('button', { name: /start practice/i }),
    ).toHaveProperty('disabled', true)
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
    await user.selectOptions(screen.getByLabelText('Difficulty'), 'MEDIUM')
    await user.click(screen.getByRole('button', { name: /start practice/i }))

    await waitFor(() => {
      expect(practiceApi.createPracticeSession.mock.calls[0]?.[0]).toEqual({
        topicIds: [],
        difficulty: 'MEDIUM',
        questionCount: '5',
      })
    })
  })

  it('restores saved filters from the URL and clears them only on request', async () => {
    const user = userEvent.setup()
    const topicId = '665000000000000000000001'
    practiceApi.countEligiblePracticeQuestions.mockResolvedValue(5)
    practiceApi.listInProgressPracticeSessions.mockResolvedValue([])
    renderPracticePage(
      `/practice?topicId=${topicId}&difficulty=MEDIUM&questionCount=5`,
    )

    await screen.findByText(/5 active questions match/)
    expect(
      (screen.getByLabelText('Difficulty') as HTMLSelectElement).value,
    ).toBe('MEDIUM')
    expect(
      (screen.getByLabelText('Question count') as HTMLSelectElement).value,
    ).toBe('5')
    expect(practiceApi.countEligiblePracticeQuestions).toHaveBeenCalledWith({
      topicIds: [topicId],
      difficulty: 'MEDIUM',
    })

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))

    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toBe('')
    })
    expect(
      (screen.getByLabelText('Difficulty') as HTMLSelectElement).value,
    ).toBe('ALL')
    expect(
      (screen.getByLabelText('Question count') as HTMLSelectElement).value,
    ).toBe('10')
  })

  it('starts a flashcard deck with the current filters when short answers are available', async () => {
    const user = userEvent.setup()
    practiceApi.countEligiblePracticeQuestions.mockResolvedValue(8)
    practiceApi.countEligibleFlashcards.mockResolvedValue(5)
    practiceApi.listInProgressPracticeSessions.mockResolvedValue([])
    renderPracticePage('/practice?difficulty=MEDIUM&questionCount=5')

    await screen.findByText(/5 flashcards have a saved short answer/)
    await user.click(screen.getByRole('button', { name: 'Start flashcards' }))

    await waitFor(() => {
      expect(screen.getByTestId('location-pathname').textContent).toBe(
        '/flashcards',
      )
    })
    expect(screen.getByTestId('location-search').textContent).toBe(
      '?difficulty=MEDIUM&questionCount=5',
    )
  })
})
