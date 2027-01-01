// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FlashcardsPage } from './FlashcardsPage'

const practiceApi = vi.hoisted(() => ({
  getPracticeFlashcardDeck: vi.fn(),
}))
const questionApi = vi.hoisted(() => ({
  getQuestion: vi.fn(),
  updateQuestionAnswer: vi.fn(),
}))

vi.mock('./practice-api', () => practiceApi)
vi.mock('@/features/questions/question-api', () => questionApi)

const firstQuestionId = '665000000000000000000001'
const secondQuestionId = '665000000000000000000002'
const cards = [
  { questionId: firstQuestionId, title: 'Explain closures' },
  { questionId: secondQuestionId, title: 'Explain promises' },
]

function LocationOutput() {
  const { pathname, search } = useLocation()
  return (
    <output data-testid="location">
      {pathname}
      {search}
    </output>
  )
}

function renderFlashcards(initialEntry = '/flashcards?difficulty=MEDIUM') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <LocationOutput />
        <FlashcardsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('FlashcardsPage', () => {
  it('reveals short answers on flip, records confidence, and navigates both ways', async () => {
    const user = userEvent.setup()
    practiceApi.getPracticeFlashcardDeck.mockResolvedValue(cards)
    questionApi.getQuestion.mockImplementation(async (id: string) => ({
      id,
      title: id === firstQuestionId ? 'Explain closures' : 'Explain promises',
      technologyId: '665000000000000000000003',
      topicId: '665000000000000000000004',
      difficulty: 'MEDIUM',
      tagIds: [],
      answer: {
        content: 'Full explanation.',
        format: 'MARKDOWN',
        shortAnswer:
          id === firstQuestionId
            ? 'A function with its captured scope.'
            : 'A value representing a future result.',
      },
      status: 'ACTIVE',
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    }))
    renderFlashcards()

    await screen.findByRole('heading', { name: 'Explain closures' })
    expect(screen.queryByText('A function with its captured scope.')).toBeNull()
    expect(screen.queryByText('Confidence')).toBeNull()
    await user.click(screen.getByTestId('flashcard'))
    await screen.findByText('A function with its captured scope.')
    expect(questionApi.getQuestion).toHaveBeenCalledWith(
      firstQuestionId,
      expect.anything(),
    )

    const confidence = screen.getByRole('button', {
      name: 'Confidence L2: Basic. Partial explanation.',
    })
    await user.click(confidence)
    expect(confidence.getAttribute('aria-pressed')).toBe('true')

    await user.click(screen.getByRole('button', { name: 'Next card' }))
    await screen.findByRole('heading', { name: 'Explain promises' })
    await user.click(screen.getByRole('button', { name: 'Previous card' }))
    await screen.findByRole('heading', { name: 'Explain closures' })
    await user.click(screen.getByRole('button', { name: 'Flip card' }))
    await screen.findByText('A function with its captured scope.')
    expect(questionApi.getQuestion).toHaveBeenCalledTimes(1)
  })

  it('edits only the short answer while preserving the saved answer fields', async () => {
    const user = userEvent.setup()
    const question = {
      id: firstQuestionId,
      title: 'Explain closures',
      technologyId: '665000000000000000000003',
      topicId: '665000000000000000000004',
      difficulty: 'MEDIUM',
      tagIds: [],
      answer: {
        content: 'Full explanation.',
        format: 'MARKDOWN' as const,
        shortAnswer: 'A function with its captured scope.',
        mainPoints: 'Legacy points to preserve',
        memoryMap: 'Legacy map to preserve',
      },
      status: 'ACTIVE' as const,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    }
    practiceApi.getPracticeFlashcardDeck.mockResolvedValue(cards)
    questionApi.getQuestion.mockResolvedValue(question)
    questionApi.updateQuestionAnswer.mockImplementation(
      async (_id: string, answer: typeof question.answer) => ({
        ...question,
        answer,
      }),
    )
    renderFlashcards()

    await screen.findByRole('heading', { name: 'Explain closures' })
    await user.click(screen.getByRole('button', { name: 'Flip card' }))
    await screen.findByText('A function with its captured scope.')
    await user.click(screen.getByRole('button', { name: 'Edit short answer' }))

    const shortAnswerField = await screen.findByLabelText('Short answer')
    expect(shortAnswerField).toHaveProperty(
      'value',
      'A function with its captured scope.',
    )
    fireEvent.change(shortAnswerField, {
      target: { value: 'A function and its lexical environment.' },
    })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(questionApi.updateQuestionAnswer).toHaveBeenCalledWith(
        firstQuestionId,
        {
          content: 'Full explanation.',
          format: 'MARKDOWN',
          shortAnswer: 'A function and its lexical environment.',
          mainPoints: 'Legacy points to preserve',
          memoryMap: 'Legacy map to preserve',
        },
      )
    })
    expect(
      await screen.findByText('A function and its lexical environment.'),
    ).toBeTruthy()
  })

  it('exits to practice with the same filters and does not render the app shell', async () => {
    const user = userEvent.setup()
    practiceApi.getPracticeFlashcardDeck.mockResolvedValue(cards)
    renderFlashcards(
      '/flashcards?topicId=665000000000000000000004&difficulty=HARD&questionCount=5',
    )

    await screen.findByRole('heading', { name: 'Explain closures' })
    expect(screen.queryByText('Personal workspace')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Exit flashcards' }))

    expect(screen.getByTestId('location').textContent).toBe(
      '/practice?topicId=665000000000000000000004&difficulty=HARD&questionCount=5',
    )
  })
})
