import {
  PracticeSessionIdParamsSchema,
  type PracticeConfidence,
  type PracticeSession,
  type QuestionAnswerInput,
  type UpdateQuestionInput,
} from '@developer-prep/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Eye, Flag, Pencil } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AnswerEditor } from '@/features/questions/AnswerEditor'
import { QuestionForm } from '@/features/questions/QuestionForm'
import {
  updateQuestion,
  updateQuestionAnswer,
} from '@/features/questions/question-api'
import { ApiError } from '@/lib/api-client'
import { useQuestionLookups } from '@/features/questions/question-data'
import { AnswerContent } from '@/features/questions/AnswerContent'
import {
  completePracticeSession,
  getPracticeQuestion,
  getPracticeSession,
  revealPracticeAnswer,
  updatePracticeAttempt,
  updatePracticeProgress,
} from './practice-api'

const confidenceOptions: {
  value: PracticeConfidence
  label: string
  description: string
}[] = [
  { value: 'L1', label: 'Unknown', description: 'Could not explain.' },
  { value: 'L2', label: 'Basic', description: 'Partial explanation.' },
  {
    value: 'L3',
    label: 'Good',
    description: 'Correct explanation with an example.',
  },
  {
    value: 'L4',
    label: 'Strong',
    description: 'Internals, trade-offs, and practical scenarios.',
  },
]

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

function updateSessionCache(
  queryClient: ReturnType<typeof useQueryClient>,
  id: string,
  session: PracticeSession,
) {
  queryClient.setQueryData(['practice-sessions', 'detail', id], session)
}

export function PracticeSessionPage() {
  const { id } = useParams()
  const parsedId = PracticeSessionIdParamsSchema.safeParse({ id })
  const sessionId = parsedId.success ? parsedId.data.id : undefined
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [isQuestionEditing, setIsQuestionEditing] = useState(false)
  const [isAnswerEditing, setIsAnswerEditing] = useState(false)
  const [answerDraft, setAnswerDraft] = useState<QuestionAnswerInput>({
    content: '',
    format: 'MARKDOWN',
  })
  const { technologiesQuery, topicsQuery, tagsQuery } = useQuestionLookups()
  const sessionQuery = useQuery({
    queryKey: ['practice-sessions', 'detail', sessionId],
    queryFn: () => {
      if (!sessionId) throw new Error('The practice session ID is invalid.')
      return getPracticeSession(sessionId)
    },
    enabled: sessionId !== undefined,
  })
  const session = sessionQuery.data
  const index = session?.currentQuestionIndex ?? 0
  const current = session?.questions[index]
  const questionKey = [
    'practice-sessions',
    'question',
    sessionId,
    current?.questionId,
  ] as const
  const questionQuery = useQuery({
    queryKey: questionKey,
    queryFn: () => {
      if (!sessionId || !current) {
        throw new Error('The current practice question is unavailable.')
      }
      return getPracticeQuestion(sessionId, current.questionId)
    },
    enabled: sessionId !== undefined && current !== undefined,
  })

  const updateSession = (updated: PracticeSession) => {
    if (sessionId) updateSessionCache(queryClient, sessionId, updated)
  }
  const revealMutation = useMutation({
    mutationFn: () => {
      if (!sessionId || !current) {
        throw new Error('The current practice question is unavailable.')
      }
      return revealPracticeAnswer(sessionId, current.questionId)
    },
    onSuccess: (question) => queryClient.setQueryData(questionKey, question),
  })
  const questionEditMutation = useMutation({
    mutationFn: (input: UpdateQuestionInput) => {
      if (!current) {
        throw new Error('The current practice question is unavailable.')
      }
      return updateQuestion(current.questionId, input)
    },
    onSuccess: async (updatedQuestion) => {
      setIsQuestionEditing(false)
      queryClient.setQueryData(
        ['questions', 'detail', updatedQuestion.id],
        updatedQuestion,
      )
      queryClient.setQueryData(questionKey, (existing) =>
        existing
          ? {
              ...existing,
              title: updatedQuestion.title,
              technologyId: updatedQuestion.technologyId,
              topicId: updatedQuestion.topicId,
              difficulty: updatedQuestion.difficulty,
              tagIds: updatedQuestion.tagIds,
            }
          : existing,
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['questions'] }),
        queryClient.invalidateQueries({ queryKey: questionKey }),
      ])
    },
  })
  const answerEditMutation = useMutation({
    mutationFn: (input: QuestionAnswerInput) => {
      if (!current) {
        throw new Error('The current practice question is unavailable.')
      }
      return updateQuestionAnswer(current.questionId, input)
    },
    onSuccess: async (updatedQuestion) => {
      setIsAnswerEditing(false)
      queryClient.setQueryData(
        ['questions', 'detail', updatedQuestion.id],
        updatedQuestion,
      )
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
      await queryClient.invalidateQueries({ queryKey: questionKey })
    },
  })
  const attemptMutation = useMutation({
    mutationFn: (
      input: { confidence: PracticeConfidence } | { status: 'SKIPPED' },
    ) => {
      if (!sessionId || !current) {
        throw new Error('The current practice question is unavailable.')
      }
      return updatePracticeAttempt(sessionId, current.questionId, input)
    },
    onSuccess: updateSession,
  })
  const progressMutation = useMutation({
    mutationFn: (currentQuestionIndex: number) => {
      if (!sessionId) throw new Error('The practice session ID is invalid.')
      return updatePracticeProgress(sessionId, currentQuestionIndex)
    },
    onSuccess: updateSession,
  })
  const completeMutation = useMutation({
    mutationFn: () => {
      if (!sessionId) throw new Error('The practice session ID is invalid.')
      return completePracticeSession(sessionId)
    },
    onSuccess: () => {
      if (sessionId) navigate(`/practice/${sessionId}/summary`)
    },
  })

  const lookupsError =
    technologiesQuery.error ?? topicsQuery.error ?? tagsQuery.error
  const lookupsLoading =
    technologiesQuery.isLoading || topicsQuery.isLoading || tagsQuery.isLoading
  const displayedQuestion = questionQuery.data ?? current
  const questionMetadata = useMemo(() => {
    const technology = technologiesQuery.data?.find(
      (item) => item.id === displayedQuestion?.technologyId,
    )
    const topic = topicsQuery.data?.find(
      (item) => item.id === displayedQuestion?.topicId,
    )
    const tagById = new Map(
      (tagsQuery.data ?? []).map((tag) => [tag.id, tag.name]),
    )
    return {
      technology: technology?.name ?? 'Technology',
      topic: topic?.name ?? 'Topic',
      tags: (displayedQuestion?.tagIds ?? []).map(
        (tagId) => tagById.get(tagId) ?? tagId,
      ),
    }
  }, [
    displayedQuestion,
    tagsQuery.data,
    technologiesQuery.data,
    topicsQuery.data,
  ])

  function moveTo(nextIndex: number) {
    if (nextIndex < 0 || !session || nextIndex >= session.questions.length) {
      return
    }
    progressMutation.mutate(nextIndex)
  }

  function completeSession() {
    if (!session) return
    const unfinished = session.questions.some(
      (question) =>
        question.status === 'PENDING' || question.status === 'SKIPPED',
    )
    if (
      unfinished &&
      !window.confirm(
        'This session still has pending or skipped questions. Complete it anyway?',
      )
    ) {
      return
    }
    completeMutation.mutate()
  }

  if (!parsedId.success) {
    return (
      <div className="page-stack">
        <PageHeader
          title="Practice session"
          description="The session link is invalid."
        />
        <ErrorState
          message="The session ID in this URL is not valid."
          title="Could not open practice session"
        />
      </div>
    )
  }

  if (sessionQuery.isLoading) {
    return <LoadingState label="Loading practice session" />
  }
  if (sessionQuery.error || !session) {
    return (
      <div className="page-stack">
        <PageHeader
          title="Practice session"
          description="Resume a saved session or start a new one."
        />
        <ErrorState
          action={
            <Button
              onClick={() => void sessionQuery.refetch()}
              type="button"
              variant="outline"
            >
              Try again
            </Button>
          }
          message={
            sessionQuery.error
              ? getErrorMessage(sessionQuery.error)
              : 'The practice session response was empty.'
          }
          title="Could not load practice session"
        />
      </div>
    )
  }
  if (session.status === 'COMPLETED') {
    return <Navigate replace to={`/practice/${session.id}/summary`} />
  }
  if (!current) {
    return (
      <ErrorState
        message="The saved current question index is outside the session."
        title="Practice progress is invalid"
      />
    )
  }

  const question = questionQuery.data
  const mutationError =
    revealMutation.error ??
    attemptMutation.error ??
    progressMutation.error ??
    completeMutation.error ??
    questionEditMutation.error ??
    answerEditMutation.error

  return (
    <div className="page-stack">
      <PageHeader
        actions={
          <Link
            className="text-sm underline-offset-4 hover:underline"
            to="/practice"
          >
            <span className="inline-flex items-center gap-2">
              <ArrowLeft aria-hidden="true" size={15} />
              Practice setup
            </span>
          </Link>
        }
        description="Think through your explanation first. Confidence is self-assessed; there is no automatic grading."
        eyebrow="PRACTICE SESSION"
        title={`Question ${index + 1} of ${session.questions.length}`}
      />

      {lookupsError && (
        <ErrorState
          message={getErrorMessage(lookupsError)}
          title="Could not load question labels"
        />
      )}
      {mutationError && (
        <ErrorState
          message={getErrorMessage(mutationError)}
          title="Could not save practice changes"
        />
      )}
      {questionQuery.isLoading ? (
        <LoadingState label="Loading practice question" />
      ) : questionQuery.error || !question ? (
        <ErrorState
          action={
            <Button
              onClick={() => void questionQuery.refetch()}
              type="button"
              variant="outline"
            >
              Try again
            </Button>
          }
          message={
            questionQuery.error
              ? getErrorMessage(questionQuery.error)
              : 'The practice question response was empty.'
          }
          title="Could not load practice question"
        />
      ) : (
        <Card>
          <CardHeader className="gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge>{questionMetadata.technology}</Badge>
              <Badge className="bg-muted text-muted-foreground">
                {questionMetadata.topic}
              </Badge>
              <Badge className="bg-muted text-muted-foreground">
                {displayedQuestion?.difficulty ?? current.difficulty}
              </Badge>
              {questionMetadata.tags.map((tag) => (
                <Badge
                  className="text-muted-foreground bg-transparent"
                  key={tag}
                >
                  {tag}
                </Badge>
              ))}
            </div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <CardTitle className="text-xl leading-8">
                {displayedQuestion?.title ?? current.title}
              </CardTitle>
              <Button
                disabled={
                  lookupsLoading ||
                  Boolean(lookupsError) ||
                  questionEditMutation.isPending
                }
                onClick={() => setIsQuestionEditing(true)}
                type="button"
                variant="outline"
              >
                <Pencil aria-hidden="true" size={15} />
                Edit question
              </Button>
            </div>
            <p className="text-muted-foreground text-sm">
              Attempt status: {current.status.toLowerCase()}
              {current.confidence ? ` · Confidence ${current.confidence}` : ''}
            </p>
          </CardHeader>
          <CardContent className="grid gap-6 pb-32">
            {isQuestionEditing &&
              (lookupsLoading ? (
                <LoadingState label="Loading question editor" />
              ) : (
                <QuestionForm
                  isPending={questionEditMutation.isPending}
                  mode="edit"
                  onCancel={() => setIsQuestionEditing(false)}
                  onSubmit={(input) => questionEditMutation.mutate(input)}
                  question={displayedQuestion ?? current}
                  tags={tagsQuery.data ?? []}
                  technologies={technologiesQuery.data ?? []}
                  topics={topicsQuery.data ?? []}
                />
              ))}
            <section
              aria-labelledby="confidence-heading"
              className="grid gap-2"
            >
              <h2 className="font-semibold" id="confidence-heading">
                Confidence
              </h2>
              <div className="flex justify-end gap-1">
                {confidenceOptions.map((option) => (
                  <button
                    aria-label={`Confidence ${option.value}: ${option.label}. ${option.description}`}
                    aria-pressed={current.confidence === option.value}
                    className={`rounded border px-2 py-1 text-xs font-semibold transition ${
                      current.confidence === option.value
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card text-foreground hover:bg-muted'
                    }`}
                    disabled={attemptMutation.isPending}
                    key={option.value}
                    onClick={() =>
                      attemptMutation.mutate({ confidence: option.value })
                    }
                    title={`${option.value} · ${option.label}: ${option.description}`}
                    type="button"
                  >
                    {option.value}
                  </button>
                ))}
              </div>
            </section>

            {question.revealedAt ? (
              <section aria-label="Saved answer" className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">Saved answer</h2>
                  {!isAnswerEditing && (
                    <Button
                      onClick={() => {
                        setAnswerDraft(
                          question.answer
                            ? { ...question.answer }
                            : { content: '', format: 'MARKDOWN' },
                        )
                        setIsAnswerEditing(true)
                      }}
                      type="button"
                      variant="outline"
                    >
                      <Pencil aria-hidden="true" size={15} />
                      {question.answer ? 'Edit answer' : 'Add answer'}
                    </Button>
                  )}
                </div>
                {isAnswerEditing ? (
                  <AnswerEditor
                    isSaving={answerEditMutation.isPending}
                    onCancel={() => setIsAnswerEditing(false)}
                    onChange={setAnswerDraft}
                    onSave={(answer) => answerEditMutation.mutate(answer)}
                    value={answerDraft}
                  />
                ) : question.answer ? (
                  <AnswerContent answer={question.answer} />
                ) : (
                  <AnswerContent />
                )}
              </section>
            ) : (
              <div className="rounded-xl border border-dashed p-5 text-sm">
                <p className="text-muted-foreground">
                  The saved answer is hidden. Try to explain the concept before
                  revealing it.
                </p>
                <Button
                  className="mt-4"
                  disabled={revealMutation.isPending}
                  onClick={() => revealMutation.mutate()}
                  type="button"
                  variant="outline"
                >
                  <Eye aria-hidden="true" size={16} />
                  {revealMutation.isPending ? 'Revealing…' : 'Reveal answer'}
                </Button>
              </div>
            )}

            <section
              aria-label="Practice question actions"
              className="grid gap-3"
            >
              <div>
                <Button
                  disabled={
                    current.status === 'SKIPPED' || attemptMutation.isPending
                  }
                  onClick={() => attemptMutation.mutate({ status: 'SKIPPED' })}
                  type="button"
                  variant="ghost"
                >
                  <Flag aria-hidden="true" size={15} />
                  {current.status === 'SKIPPED' ? 'Skipped' : 'Skip question'}
                </Button>
              </div>
            </section>

            <div className="practice-navigation border-border bg-card/95 shadow-card fixed bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 pt-4 backdrop-blur">
              <Button
                disabled={index === 0 || progressMutation.isPending}
                onClick={() => moveTo(index - 1)}
                type="button"
                variant="outline"
              >
                <ArrowLeft aria-hidden="true" size={15} />
                Previous
              </Button>
              {index < session.questions.length - 1 ? (
                <div className="flex items-center gap-2">
                  <Button
                    disabled={completeMutation.isPending}
                    onClick={completeSession}
                    type="button"
                    variant="ghost"
                  >
                    Exit
                  </Button>
                  <Button
                    disabled={progressMutation.isPending}
                    onClick={() => moveTo(index + 1)}
                    type="button"
                  >
                    Next
                    <ArrowRight aria-hidden="true" size={15} />
                  </Button>
                </div>
              ) : (
                <Button
                  disabled={completeMutation.isPending}
                  onClick={completeSession}
                  type="button"
                >
                  {completeMutation.isPending
                    ? 'Completing…'
                    : 'Complete session'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
