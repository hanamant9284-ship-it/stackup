// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MetricsPage } from './MetricsPage'

const practiceApi = vi.hoisted(() => ({
  getPracticeMetrics: vi.fn(),
}))

vi.mock('@/features/practice/practice-api', () => practiceApi)

const metrics = {
  totalSessions: 2,
  completedSessions: 1,
  inProgressSessions: 1,
  totalQuestions: 5,
  answeredQuestions: 2,
  skippedQuestions: 1,
  pendingQuestions: 2,
  confidenceDistribution: { L1: 1, L2: 1, L3: 0, L4: 0 },
  recentActivity: Array.from({ length: 7 }, (_, index) => ({
    date: `2026-12-${String(index + 9).padStart(2, '0')}`,
    sessionsStarted: index === 6 ? 2 : 0,
  })),
}

function renderMetricsPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <MetricsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MetricsPage', () => {
  it('shows practice totals, recent activity, and confidence distribution', async () => {
    practiceApi.getPracticeMetrics.mockResolvedValue(metrics)
    renderMetricsPage()

    await screen.findByRole('heading', { name: 'Your progress' })
    const overview = screen.getByRole('region', { name: 'Practice overview' })
    expect(within(overview).getByText('Practice sessions')).toBeTruthy()
    expect(within(overview).getByText('Question attempts')).toBeTruthy()
    expect(within(overview).getByText('Needs review')).toBeTruthy()
    expect(
      screen.getByRole('listitem', {
        name: '2026-12-15: 2 sessions started',
      }),
    ).toBeTruthy()
    expect(
      screen.getByRole('listitem', {
        name: 'L1 Unknown: 1 questions',
      }),
    ).toBeTruthy()
  })
})
