import type {
  PracticeDifficulty,
  MongoObjectId,
  PracticeQuestionCount,
  Topic,
} from '@developer-prep/shared'
import {
  PracticeDifficultySchema,
  PracticeQuestionCountSchema,
  PracticeTopicIdsSchema,
} from '@developer-prep/shared'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowRight, BookOpenCheck, Layers, RotateCcw } from 'lucide-react'
import { useId, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ApiError } from '@/lib/api-client'
import { useQuestionLookups } from '@/features/questions/question-data'
import {
  countEligibleFlashcards,
  countEligiblePracticeQuestions,
  createPracticeSession,
  listInProgressPracticeSessions,
} from './practice-api'

const difficulties: PracticeDifficulty[] = ['ALL', 'EASY', 'MEDIUM', 'HARD']
const questionCounts: PracticeQuestionCount[] = ['5', '10', '20', 'ALL']

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

function getTopicLabel(topic: Topic, technologyNames: Map<string, string>) {
  return `${technologyNames.get(topic.technologyId) ?? 'Technology'} · ${topic.name}`
}

export function PracticePage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const topicFieldId = useId()
  const difficultyFieldId = useId()
  const countFieldId = useId()
  const topicIdsResult = PracticeTopicIdsSchema.safeParse(
    searchParams.getAll('topicId'),
  )
  const difficultyResult = PracticeDifficultySchema.safeParse(
    searchParams.get('difficulty') ?? 'ALL',
  )
  const questionCountResult = PracticeQuestionCountSchema.safeParse(
    searchParams.get('questionCount') ?? '10',
  )
  const topicIds = topicIdsResult.success ? topicIdsResult.data : []
  const difficulty = difficultyResult.success ? difficultyResult.data : 'ALL'
  const questionCount = questionCountResult.success
    ? questionCountResult.data
    : '10'
  const invalidSavedFilters =
    !topicIdsResult.success ||
    !difficultyResult.success ||
    !questionCountResult.success
  const hasSavedFilters =
    topicIds.length > 0 ||
    difficulty !== 'ALL' ||
    questionCount !== '10' ||
    invalidSavedFilters
  const { technologiesQuery, topicsQuery } = useQuestionLookups({
    includeTags: false,
  })
  const sessionsQuery = useQuery({
    queryKey: ['practice-sessions', 'in-progress'],
    queryFn: listInProgressPracticeSessions,
  })
  const countQuery = useQuery({
    queryKey: ['practice-sessions', 'eligible-count', topicIds, difficulty],
    queryFn: () => countEligiblePracticeQuestions({ topicIds, difficulty }),
  })
  const flashcardCountQuery = useQuery({
    queryKey: ['practice-sessions', 'flashcard-count', topicIds, difficulty],
    queryFn: () => countEligibleFlashcards({ topicIds, difficulty }),
  })
  const createMutation = useMutation({
    mutationFn: createPracticeSession,
    onSuccess: (session) => navigate(`/practice/${session.id}`),
  })

  const technologyNames = useMemo(
    () =>
      new Map((technologiesQuery.data ?? []).map(({ id, name }) => [id, name])),
    [technologiesQuery.data],
  )
  const topics = topicsQuery.data ?? []
  const matchingCount = countQuery.data
  const matchingFlashcardCount = flashcardCountQuery.data
  const requestedFixedCount =
    questionCount === 'ALL' ? null : Number(questionCount)
  const canStart =
    matchingCount !== undefined &&
    matchingCount > 0 &&
    (requestedFixedCount === null || matchingCount >= requestedFixedCount) &&
    !createMutation.isPending
  const canStartFlashcards =
    matchingFlashcardCount !== undefined &&
    matchingFlashcardCount > 0 &&
    (requestedFixedCount === null ||
      matchingFlashcardCount >= requestedFixedCount) &&
    !flashcardCountQuery.isFetching &&
    !flashcardCountQuery.error
  const lookupError = technologiesQuery.error ?? topicsQuery.error

  function updatePracticeFilters(updates: {
    topicIds?: MongoObjectId[]
    difficulty?: PracticeDifficulty
    questionCount?: PracticeQuestionCount
  }) {
    const next = new URLSearchParams(searchParams)
    if (Object.hasOwn(updates, 'topicIds')) {
      next.delete('topicId')
      updates.topicIds?.forEach((id) => next.append('topicId', id))
    }
    if (Object.hasOwn(updates, 'difficulty')) {
      next.delete('difficulty')
      if (updates.difficulty && updates.difficulty !== 'ALL') {
        next.set('difficulty', updates.difficulty)
      }
    }
    if (Object.hasOwn(updates, 'questionCount')) {
      next.delete('questionCount')
      if (updates.questionCount && updates.questionCount !== '10') {
        next.set('questionCount', updates.questionCount)
      }
    }
    setSearchParams(next, { replace: true })
  }

  function clearFilters() {
    updatePracticeFilters({
      topicIds: [],
      difficulty: 'ALL',
      questionCount: '10',
    })
  }

  function toggleTopic(id: MongoObjectId) {
    updatePracticeFilters({
      topicIds: topicIds.includes(id)
        ? topicIds.filter((topicId) => topicId !== id)
        : [...topicIds, id],
    })
  }

  function retryLookups() {
    void technologiesQuery.refetch()
    void topicsQuery.refetch()
  }

  function startFlashcards() {
    const params = new URLSearchParams()
    topicIds.forEach((topicId) => params.append('topicId', topicId))
    if (difficulty !== 'ALL') params.set('difficulty', difficulty)
    if (questionCount !== '10') {
      params.set('questionCount', questionCount)
    }
    const query = params.toString()
    navigate(query ? `/flashcards?${query}` : '/flashcards')
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="PRACTICE MODE"
        title="Practice your answers"
        description="Recall your explanation before revealing the saved answer, then rate your confidence."
      />

      {lookupError && (
        <ErrorState
          action={
            <Button onClick={retryLookups} type="button" variant="outline">
              Try again
            </Button>
          }
          message={getErrorMessage(lookupError)}
          title="Could not load practice filters"
        />
      )}

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-4">
          <div>
            <p className="section-eyebrow">SESSION SETUP</p>
            <CardTitle>Choose what to practice</CardTitle>
          </div>
          {hasSavedFilters && (
            <Button onClick={clearFilters} type="button" variant="ghost">
              Clear filters
            </Button>
          )}
        </CardHeader>
        <CardContent className="grid gap-6">
          {invalidSavedFilters && (
            <p className="text-destructive text-sm" role="alert">
              Invalid saved filters were ignored. Clear filters to reset them.
            </p>
          )}
          {topicsQuery.isLoading ? (
            <LoadingState label="Loading topics" />
          ) : !lookupError ? (
            <fieldset className="grid gap-3">
              <legend className="text-sm font-medium" id={topicFieldId}>
                Topics
              </legend>
              <label className="flex items-center gap-2 text-sm">
                <input
                  checked={topicIds.length === 0}
                  onChange={() => updatePracticeFilters({ topicIds: [] })}
                  type="checkbox"
                />
                All Topics
              </label>
              <div className="grid max-h-64 gap-2 overflow-y-auto rounded-xl border p-3 sm:grid-cols-2">
                {topics.map((topic) => (
                  <label
                    className="flex items-center gap-2 text-sm"
                    key={topic.id}
                    title={getTopicLabel(topic, technologyNames)}
                  >
                    <input
                      checked={topicIds.includes(topic.id)}
                      onChange={() => toggleTopic(topic.id)}
                      type="checkbox"
                    />
                    <span className="truncate">
                      {getTopicLabel(topic, technologyNames)}
                    </span>
                  </label>
                ))}
                {topics.length === 0 && (
                  <p className="text-muted-foreground text-sm">
                    No topics are available. All Topics can still include
                    questions without topic restrictions.
                  </p>
                )}
              </div>
            </fieldset>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <label
                className="text-sm font-medium"
                htmlFor={difficultyFieldId}
              >
                Difficulty
              </label>
              <select
                className="border-input bg-background rounded-lg border px-3 py-2 text-sm"
                id={difficultyFieldId}
                onChange={(event) =>
                  updatePracticeFilters({
                    difficulty: PracticeDifficultySchema.parse(
                      event.target.value,
                    ),
                  })
                }
                value={difficulty}
              >
                {difficulties.map((value) => (
                  <option key={value} value={value}>
                    {value === 'ALL' ? 'All difficulties' : value}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <label className="text-sm font-medium" htmlFor={countFieldId}>
                Question count
              </label>
              <select
                className="border-input bg-background rounded-lg border px-3 py-2 text-sm"
                id={countFieldId}
                onChange={(event) =>
                  updatePracticeFilters({
                    questionCount: PracticeQuestionCountSchema.parse(
                      event.target.value,
                    ),
                  })
                }
                value={questionCount}
              >
                {questionCounts.map((value) => {
                  const fixedCount = value === 'ALL' ? null : Number(value)
                  const disabled =
                    fixedCount !== null &&
                    matchingCount !== undefined &&
                    matchingCount < fixedCount
                  return (
                    <option disabled={disabled} key={value} value={value}>
                      {value === 'ALL' ? 'All matching questions' : value}
                      {disabled ? ' (not enough matches)' : ''}
                    </option>
                  )
                })}
              </select>
            </div>
          </div>

          {countQuery.isLoading ? (
            <LoadingState label="Counting matching questions" />
          ) : countQuery.error ? (
            <ErrorState
              action={
                <Button
                  onClick={() => void countQuery.refetch()}
                  type="button"
                  variant="outline"
                >
                  Retry count
                </Button>
              }
              message={getErrorMessage(countQuery.error)}
              title="Could not count matching questions"
            />
          ) : matchingCount === 0 ? (
            <p className="text-destructive text-sm" role="status">
              No active questions match these filters. Add or activate questions
              before starting.
            </p>
          ) : (
            <p className="text-muted-foreground text-sm" role="status">
              {matchingCount} active question{matchingCount === 1 ? '' : 's'}{' '}
              match these filters.
            </p>
          )}

          {createMutation.error && (
            <ErrorState
              message={getErrorMessage(createMutation.error)}
              title="Could not start practice"
            />
          )}
          {flashcardCountQuery.isLoading ? (
            <LoadingState label="Counting flashcards with short answers" />
          ) : flashcardCountQuery.error ? (
            <ErrorState
              action={
                <Button
                  onClick={() => void flashcardCountQuery.refetch()}
                  type="button"
                  variant="outline"
                >
                  Retry count
                </Button>
              }
              message={getErrorMessage(flashcardCountQuery.error)}
              title="Could not count matching flashcards"
            />
          ) : (
            <p className="text-muted-foreground text-sm" role="status">
              {matchingFlashcardCount} flashcard
              {matchingFlashcardCount === 1 ? '' : 's'} have a saved short
              answer.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!canStart}
              onClick={() =>
                createMutation.mutate({
                  topicIds,
                  difficulty,
                  questionCount,
                })
              }
              type="button"
            >
              <BookOpenCheck aria-hidden="true" size={16} />
              {createMutation.isPending ? 'Starting…' : 'Start practice'}
            </Button>
            <Button
              disabled={!canStartFlashcards}
              onClick={startFlashcards}
              type="button"
              variant="outline"
            >
              <Layers aria-hidden="true" size={16} />
              Start flashcards
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Resume a session</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {sessionsQuery.isLoading ? (
            <LoadingState label="Loading practice sessions" />
          ) : sessionsQuery.error ? (
            <ErrorState
              action={
                <Button
                  onClick={() => void sessionsQuery.refetch()}
                  type="button"
                  variant="outline"
                >
                  Try again
                </Button>
              }
              message={getErrorMessage(sessionsQuery.error)}
              title="Could not load saved sessions"
            />
          ) : sessionsQuery.data?.length ? (
            sessionsQuery.data.map((session) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
                key={session.id}
              >
                <div>
                  <p className="font-medium">
                    {session.totalQuestions} question
                    {session.totalQuestions === 1 ? '' : 's'}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    Progress saved · Question {session.currentQuestionIndex + 1}{' '}
                    of {session.totalQuestions}
                  </p>
                </div>
                <Button
                  onClick={() => navigate(`/practice/${session.id}`)}
                  type="button"
                  variant="outline"
                >
                  Resume
                  <ArrowRight aria-hidden="true" size={15} />
                </Button>
              </div>
            ))
          ) : (
            <p className="text-muted-foreground text-sm">
              No in-progress sessions. Start a session above and your progress
              will be saved automatically.
            </p>
          )}
        </CardContent>
      </Card>

      <Link
        className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-2 text-sm"
        to="/questions"
      >
        <RotateCcw aria-hidden="true" size={14} />
        Back to the question bank
      </Link>
    </div>
  )
}
