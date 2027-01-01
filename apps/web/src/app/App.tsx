import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AppProviders } from './AppProviders'
import { AppLayout } from '@/components/layout/AppLayout'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { TechnologiesPage } from '@/features/technologies/TechnologiesPage'
import { NotFoundPage } from '@/features/shared/NotFoundPage'
import { LoadingState } from '@/components/states/LoadingState'

const router = createBrowserRouter([
  {
    path: '/flashcards',
    hydrateFallbackElement: <LoadingState label="Loading flashcards" />,
    lazy: async () => {
      const { FlashcardsPage } =
        await import('@/features/practice/FlashcardsPage')
      return { Component: FlashcardsPage }
    },
  },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'technologies', element: <TechnologiesPage /> },
      {
        path: 'topics',
        hydrateFallbackElement: <LoadingState label="Loading topics" />,
        lazy: async () => {
          const { TopicsPage } = await import('@/features/topics/TopicsPage')
          return { Component: TopicsPage }
        },
      },
      {
        path: 'tags',
        hydrateFallbackElement: <LoadingState label="Loading tags" />,
        lazy: async () => {
          const { TagsPage } = await import('@/features/tags/TagsPage')
          return { Component: TagsPage }
        },
      },
      {
        path: 'questions',
        hydrateFallbackElement: <LoadingState label="Loading questions" />,
        lazy: async () => {
          const { QuestionsPage } =
            await import('@/features/questions/QuestionsPage')
          return { Component: QuestionsPage }
        },
      },
      {
        path: 'private',
        hydrateFallbackElement: (
          <LoadingState label="Loading private questions" />
        ),
        lazy: async () => {
          const { PrivateQuestionsPage } =
            await import('@/features/questions/PrivateQuestionsPage')
          return { Component: PrivateQuestionsPage }
        },
      },
      {
        path: 'private/new',
        hydrateFallbackElement: (
          <LoadingState label="Loading private question form" />
        ),
        lazy: async () => {
          const { NewQuestionPage } =
            await import('@/features/questions/NewQuestionPage')
          return { Component: NewQuestionPage }
        },
      },
      {
        path: 'private/:id',
        hydrateFallbackElement: (
          <LoadingState label="Loading private question details" />
        ),
        lazy: async () => {
          const { QuestionDetailPage } =
            await import('@/features/questions/QuestionDetailPage')
          return { Component: QuestionDetailPage }
        },
      },
      {
        path: 'questions/new',
        hydrateFallbackElement: <LoadingState label="Loading question form" />,
        lazy: async () => {
          const { NewQuestionPage } =
            await import('@/features/questions/NewQuestionPage')
          return { Component: NewQuestionPage }
        },
      },
      {
        path: 'questions/:id',
        hydrateFallbackElement: (
          <LoadingState label="Loading question details" />
        ),
        lazy: async () => {
          const { QuestionDetailPage } =
            await import('@/features/questions/QuestionDetailPage')
          return { Component: QuestionDetailPage }
        },
      },
      {
        path: 'practice',
        hydrateFallbackElement: <LoadingState label="Loading practice setup" />,
        lazy: async () => {
          const { PracticePage } =
            await import('@/features/practice/PracticePage')
          return { Component: PracticePage }
        },
      },
      {
        path: 'practice/:id/summary',
        hydrateFallbackElement: (
          <LoadingState label="Loading practice summary" />
        ),
        lazy: async () => {
          const { PracticeSummaryPage } =
            await import('@/features/practice/PracticeSummaryPage')
          return { Component: PracticeSummaryPage }
        },
      },
      {
        path: 'practice/:id',
        hydrateFallbackElement: (
          <LoadingState label="Loading practice session" />
        ),
        lazy: async () => {
          const { PracticeSessionPage } =
            await import('@/features/practice/PracticeSessionPage')
          return { Component: PracticeSessionPage }
        },
      },
      {
        path: 'metrics',
        hydrateFallbackElement: <LoadingState label="Loading metrics" />,
        lazy: async () => {
          const { MetricsPage } = await import('@/features/metrics/MetricsPage')
          return { Component: MetricsPage }
        },
      },
      {
        path: 'import',
        hydrateFallbackElement: <LoadingState label="Loading import center" />,
        lazy: async () => {
          const { ImportPage } = await import('@/features/import/ImportPage')
          return { Component: ImportPage }
        },
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  )
}

export default App
