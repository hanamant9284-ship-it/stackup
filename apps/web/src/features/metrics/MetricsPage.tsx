import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ApiError } from '@/lib/api-client'
import { getPracticeMetrics } from '@/features/practice/practice-api'

const confidenceLevels = [
  { value: 'L1', label: 'Unknown' },
  { value: 'L2', label: 'Basic' },
  { value: 'L3', label: 'Good' },
  { value: 'L4', label: 'Strong' },
] as const

function errorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

function weekdayLabel(date: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`))
}

export function MetricsPage() {
  const metricsQuery = useQuery({
    queryKey: ['practice-sessions', 'metrics'],
    queryFn: getPracticeMetrics,
  })

  if (metricsQuery.isLoading) {
    return <LoadingState label="Loading your practice metrics" />
  }
  if (metricsQuery.error || !metricsQuery.data) {
    return (
      <div className="page-stack">
        <PageHeader
          description="Review your practice activity and self-rated progress."
          eyebrow="METRICS"
          title="Your progress"
        />
        <ErrorState
          action={
            <Button
              onClick={() => void metricsQuery.refetch()}
              type="button"
              variant="outline"
            >
              Try again
            </Button>
          }
          message={
            metricsQuery.error
              ? errorMessage(metricsQuery.error)
              : 'The metrics response was empty.'
          }
          title="Could not load metrics"
        />
      </div>
    )
  }

  const metrics = metricsQuery.data
  const needsReview =
    metrics.confidenceDistribution.L1 + metrics.confidenceDistribution.L2
  const totalRated = Object.values(metrics.confidenceDistribution).reduce(
    (total, count) => total + count,
    0,
  )
  const maxActivity = Math.max(
    1,
    ...metrics.recentActivity.map((day) => day.sessionsStarted),
  )

  return (
    <div className="page-stack">
      <PageHeader
        actions={
          <Link className={buttonVariants()} to="/practice">
            Start practicing
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        }
        description="Track your practice sessions, question attempts, and self-rated confidence."
        eyebrow="METRICS"
        title="Your progress"
      />

      <section
        aria-label="Practice overview"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {[
          {
            label: 'Practice sessions',
            value: metrics.totalSessions,
            detail: `${metrics.completedSessions} completed · ${metrics.inProgressSessions} in progress`,
          },
          {
            label: 'Question attempts',
            value: metrics.totalQuestions,
            detail: 'Across all practice sessions',
          },
          {
            label: 'Answered',
            value: metrics.answeredQuestions,
            detail: `${metrics.skippedQuestions} skipped · ${metrics.pendingQuestions} pending`,
          },
          {
            label: 'Needs review',
            value: needsReview,
            detail: 'Self-rated L1 or L2',
          },
        ].map(({ label, value, detail }) => (
          <Card key={label}>
            <CardContent className="grid gap-1 p-4">
              <p className="text-muted-foreground text-sm">{label}</p>
              <p className="text-2xl font-semibold">{value}</p>
              <p className="text-muted-foreground text-xs">{detail}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Sessions started · last 7 days
          </CardTitle>
          <p className="text-muted-foreground text-sm">
            Each bar shows the number of practice sessions you started that day.
          </p>
        </CardHeader>
        <CardContent>
          <div
            aria-label="Practice sessions started during the last seven days"
            className="grid grid-cols-7 gap-2 sm:gap-4"
            role="list"
          >
            {metrics.recentActivity.map((day) => (
              <div
                aria-label={`${day.date}: ${day.sessionsStarted} sessions started`}
                className="grid justify-items-center gap-2 text-center"
                key={day.date}
                role="listitem"
              >
                <span className="text-muted-foreground text-xs">
                  {day.sessionsStarted}
                </span>
                <div
                  aria-hidden="true"
                  className="bg-muted flex h-32 w-full items-end overflow-hidden rounded-lg"
                >
                  <div
                    className="bg-primary w-full rounded-lg transition-[height]"
                    style={{
                      height: `${(day.sessionsStarted / maxActivity) * 100}%`,
                    }}
                  />
                </div>
                <span className="text-muted-foreground text-xs">
                  {weekdayLabel(day.date)}
                </span>
              </div>
            ))}
          </div>
          {metrics.totalSessions === 0 && (
            <p className="text-muted-foreground mt-4 text-sm">
              Start a practice session to see your activity here.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Confidence distribution</CardTitle>
          <p className="text-muted-foreground text-sm">
            Your self-assessed ratings across answered questions; these are not
            automatic grades.
          </p>
        </CardHeader>
        <CardContent
          aria-label="Self-rated confidence distribution"
          className="grid gap-4"
          role="list"
        >
          {confidenceLevels.map(({ value, label }) => {
            const count = metrics.confidenceDistribution[value]
            const percentage = totalRated === 0 ? 0 : (count / totalRated) * 100
            return (
              <div
                aria-label={`${value} ${label}: ${count} questions`}
                className="grid grid-cols-[7rem_1fr_2rem] items-center gap-3"
                key={value}
                role="listitem"
              >
                <span className="text-sm font-medium">
                  {value} · {label}
                </span>
                <div
                  aria-hidden="true"
                  className="bg-muted h-3 overflow-hidden rounded-full"
                >
                  <div
                    className="bg-primary h-full rounded-full"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <span className="text-right text-sm">{count}</span>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
