import { PracticeSessionIdParamsSchema } from '@developer-prep/shared'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ApiError } from '@/lib/api-client'
import { useQuestionLookups } from '@/features/questions/question-data'
import { getPracticeSessionSummary } from './practice-api'

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

export function PracticeSummaryPage() {
  const { id } = useParams()
  const parsedId = PracticeSessionIdParamsSchema.safeParse({ id })
  const sessionId = parsedId.success ? parsedId.data.id : undefined
  const { technologiesQuery, topicsQuery } = useQuestionLookups()
  const summaryQuery = useQuery({
    queryKey: ['practice-sessions', 'summary', sessionId],
    queryFn: () => {
      if (!sessionId) throw new Error('The practice session ID is invalid.')
      return getPracticeSessionSummary(sessionId)
    },
    enabled: sessionId !== undefined,
  })

  if (!parsedId.success) {
    return (
      <div className="page-stack">
        <PageHeader title="Practice summary" description="Review your session." />
        <ErrorState
          message="The session ID in this URL is not valid."
          title="Could not load summary"
        />
      </div>
    )
  }
  if (summaryQuery.isLoading) {
    return <LoadingState label="Loading practice summary" />
  }
  if (summaryQuery.error || !summaryQuery.data) {
    return (
      <div className="page-stack">
        <PageHeader
          title="Practice summary"
          description="Review your session progress and confidence."
        />
        <ErrorState
          action={
            <Button
              onClick={() => void summaryQuery.refetch()}
              type="button"
              variant="outline"
            >
              Try again
            </Button>
          }
          message={
            summaryQuery.error
              ? getErrorMessage(summaryQuery.error)
              : 'The practice summary response was empty.'
          }
          title="Could not load practice summary"
        />
      </div>
    )
  }

  const summary = summaryQuery.data
  const technologyNames = new Map(
    (technologiesQuery.data ?? []).map(({ id: technologyId, name }) => [
      technologyId,
      name,
    ]),
  )
  const topicNames = new Map(
    (topicsQuery.data ?? []).map(({ id: topicId, name }) => [topicId, name]),
  )

  return (
    <div className="page-stack">
      <PageHeader
        actions={
          <>
            <Link
              className={buttonVariants({ variant: 'outline' })}
              to="/dashboard"
            >
              <ArrowLeft aria-hidden="true" size={15} />
              Dashboard
            </Link>
            <Link className={buttonVariants()} to="/practice">
              <RotateCcw aria-hidden="true" size={15} />
              Start another session
            </Link>
          </>
        }
        description="Confidence is a self-assessment to guide your next review, not a grade."
        eyebrow="SESSION COMPLETE"
        title="Practice summary"
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ['Total', summary.totalQuestions],
          ['Answered', summary.answeredQuestions],
          ['Skipped', summary.skippedQuestions],
          ['Pending', summary.pendingQuestions],
          ['Answers revealed', summary.answersRevealed],
        ].map(([label, count]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-muted-foreground text-sm">{label}</p>
              <p className="mt-1 text-2xl font-semibold">{count}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Confidence distribution</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          {(['L1', 'L2', 'L3', 'L4'] as const).map((level) => (
            <div className="rounded-xl border p-4" key={level}>
              <p className="font-semibold">{level}</p>
              <p className="text-muted-foreground mt-1 text-sm">
                {summary.confidenceDistribution[level]} question
                {summary.confidenceDistribution[level] === 1 ? '' : 's'}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {summary.questionsToReview.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Questions to revisit</CardTitle>
            <p className="text-muted-foreground text-sm">
              L1 and L2 ratings are flagged for further review.
            </p>
          </CardHeader>
          <CardContent className="grid gap-3">
            {summary.questionsToReview.map((question) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
                key={question.questionId}
              >
                <p className="font-medium">{question.title}</p>
                <Badge>{question.confidence}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Question-by-question results</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {summary.questions.map((question, index) => (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
              key={question.questionId}
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {index + 1}. {question.title}
                </p>
                <p className="text-muted-foreground mt-1 text-sm">
                  {technologyNames.get(question.technologyId) ?? 'Technology'} ·{' '}
                  {topicNames.get(question.topicId) ?? 'Topic'} ·{' '}
                  {question.difficulty}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  className={
                    question.status === 'ANSWERED'
                      ? ''
                      : 'bg-muted text-muted-foreground'
                  }
                >
                  {question.status}
                </Badge>
                {question.confidence && (
                  <Badge className="bg-muted text-muted-foreground">
                    {question.confidence}
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {(technologiesQuery.error || topicsQuery.error) && (
        <ErrorState
          message={getErrorMessage(
            technologiesQuery.error ?? topicsQuery.error,
          )}
          title="Some question labels could not be loaded"
        />
      )}
    </div>
  )
}
