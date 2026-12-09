// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ImportPage } from './ImportPage'

const questionApi = vi.hoisted(() => ({
  createQuestion: vi.fn(),
  listQuestions: vi.fn(),
}))

vi.mock('@/features/questions/question-api', () => questionApi)
vi.mock('@/features/questions/question-data', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/features/questions/question-data')>()
  return {
    ...actual,
    useQuestionLookups: () => ({
      technologiesQuery: {
        data: [
          {
            id: '665000000000000000000001',
            slug: 'javascript',
            name: 'JavaScript',
          },
        ],
        isLoading: false,
        error: null,
        refetch: vi.fn(),
      },
      topicsQuery: {
        data: [
          {
            id: '665000000000000000000002',
            technologyId: '665000000000000000000001',
            slug: 'closures',
            name: 'Closures',
          },
        ],
        isLoading: false,
        error: null,
        refetch: vi.fn(),
      },
      tagsQuery: { data: [], isLoading: false, error: null, refetch: vi.fn() },
    }),
  }
})

const duplicateQuestion = {
  id: '665000000000000000000003',
  title: 'What is a closure?',
  technologyId: '665000000000000000000001',
  topicId: '665000000000000000000002',
  difficulty: 'MEDIUM',
  tagIds: [],
  hasAnswer: false,
  status: 'ARCHIVED',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
}

function renderImportPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ImportPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('ImportPage', () => {
  it('previews duplicates without saving, then requires confirmation to create selected records', async () => {
    const user = userEvent.setup()
    const confirm = vi.fn().mockReturnValue(true)
    vi.stubGlobal('confirm', confirm)
    questionApi.listQuestions.mockResolvedValue({
      items: [duplicateQuestion],
      pagination: { page: 1, limit: 100, totalItems: 1, totalPages: 1 },
    })
    questionApi.createQuestion.mockResolvedValue({})
    renderImportPage()

    await user.type(
      screen.getByLabelText('Import content'),
      [
        '## Question: What is a closure?',
        'Technology: JavaScript',
        'Topic: Closures',
        'Difficulty: MEDIUM',
        '',
        '### Short Answer',
        'A closure retains lexical scope.',
      ].join('\n'),
    )
    await user.click(screen.getByRole('button', { name: /parse and preview/i }))
    await screen.findByText('Possible duplicate')

    expect(questionApi.createQuestion).not.toHaveBeenCalled()
    const checkbox = screen.getByRole('checkbox', {
      name: 'Select question 1',
    })
    expect(checkbox).toHaveProperty('checked', false)

    await user.click(checkbox)
    await user.click(screen.getByRole('button', { name: /confirm and import/i }))

    await waitFor(() => {
      expect(confirm).toHaveBeenCalledOnce()
      expect(questionApi.createQuestion.mock.calls[0]?.[0]).toMatchObject({
        title: 'What is a closure?',
        technologyId: '665000000000000000000001',
        topicId: '665000000000000000000002',
        difficulty: 'MEDIUM',
        answer: {
          format: 'MARKDOWN',
          content: '### Short Answer\n\nA closure retains lexical scope.',
        },
      })

      it('keeps invalid records visible and reports per-record save failures', async () => {
        const user = userEvent.setup()
        vi.stubGlobal('confirm', vi.fn().mockReturnValue(true))
        questionApi.listQuestions.mockResolvedValue({
          items: [],
          pagination: { page: 1, limit: 100, totalItems: 0, totalPages: 0 },
        })
        questionApi.createQuestion
          .mockRejectedValueOnce(new Error('The API rejected this record.'))
          .mockResolvedValueOnce({})
        renderImportPage()

        await user.selectOptions(
          screen.getByLabelText('Pasted content format'),
          'json',
        )
        await user.type(
          screen.getByLabelText('Import content'),
          JSON.stringify({
            questions: [
              {
                title: 'First valid question',
                technology: 'JavaScript',
                topic: 'Closures',
                difficulty: 'MEDIUM',
              },
              {
                title: 'Missing difficulty',
                technology: 'JavaScript',
                topic: 'Closures',
              },
              {
                title: 'Second valid question',
                technology: 'JavaScript',
                topic: 'Closures',
                difficulty: 'EASY',
              },
            ],
          }),
        )
        await user.click(screen.getByRole('button', { name: /parse and preview/i }))
        await screen.findByText('Invalid')
        expect(
          screen.getByRole('heading', { name: 'Preview (3 records)' }),
        ).toBeTruthy()
        expect(
          screen.queryByRole('checkbox', { name: 'Select question 2' }),
        ).toBeNull()

        await user.click(
          screen.getByRole('button', { name: /confirm and import/i }),
        )

        const result = await screen.findByRole('status')
        expect(result.textContent).toContain('Created 1 question.')
        expect(result.textContent).toContain(
          'Record 1: The API rejected this record.',
        )
        expect(questionApi.createQuestion).toHaveBeenCalledTimes(2)
      })
    })
  })
})
