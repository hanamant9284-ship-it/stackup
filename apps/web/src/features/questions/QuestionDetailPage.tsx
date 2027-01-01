import {
  QuestionIdParamsSchema,
  type Question,
  type QuestionAnswerInput,
  type UpdateQuestionInput,
} from '@developer-prep/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ArrowLeft, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ApiError } from '@/lib/api-client'
import { AnswerContent } from './AnswerContent'
import { AnswerEditor } from './AnswerEditor'
import { QuestionForm } from './QuestionForm'
import { useQuestionLookups } from './question-data'
import {
  archiveQuestion,
  deleteQuestion,
  getQuestion,
  updateQuestion,
  updateQuestionAnswer,
  getPrivateQuestion,
  updatePrivateQuestion,
  updatePrivateQuestionAnswer,
  archivePrivateQuestion,
  deletePrivateQuestion,
} from './question-api'
import { getPrivatePassword, setPrivatePassword } from './private-password'

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message
  }
  return 'An unexpected error occurred.'
}

function defaultAnswer(question: Question): QuestionAnswerInput {
  return question.answer
    ? { ...question.answer }
    : { content: '', format: 'MARKDOWN' }
}

export function QuestionDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const isPrivate = location.pathname.startsWith('/private/')
  const [privatePassword] = useState(() => {
    const saved = getPrivatePassword()
    if (saved) return saved
    if (!isPrivate) return ''
    const entered = window.prompt('Enter the private questions password') ?? ''
    if (entered) setPrivatePassword(entered)
    return entered
  })
  const parsedId = QuestionIdParamsSchema.safeParse({ id })
  const questionId = parsedId.success ? parsedId.data.id : undefined
  const navigate = useNavigate()
  const questionsListLocation = {
    pathname: isPrivate ? '/private' : '/questions',
    search: location.search,
  }
  const queryClient = useQueryClient()
  const { technologiesQuery, topicsQuery, tagsQuery } = useQuestionLookups()
  const [isEditing, setIsEditing] = useState(false)
  const [isAnswerEditing, setIsAnswerEditing] = useState(false)
  const [answerDraft, setAnswerDraft] = useState<QuestionAnswerInput>({
    content: '',
    format: 'MARKDOWN',
  })
  const [confirmingArchive, setConfirmingArchive] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const questionQuery = useQuery({
    queryKey: ['questions', 'detail', questionId],
    queryFn: () => {
      if (!questionId) {
        throw new Error('The question ID is invalid.')
      }
      return isPrivate
        ? getPrivateQuestion(questionId, privatePassword)
        : getQuestion(questionId)
    },
    enabled: questionId !== undefined,
  })

  const invalidateQuestions = () =>
    queryClient.invalidateQueries({ queryKey: ['questions'] })
  const updateMutation = useMutation({
    mutationFn: (input: UpdateQuestionInput) => {
      if (!questionId) throw new Error('The question ID is invalid.')
      return isPrivate
        ? updatePrivateQuestion(questionId, input, privatePassword)
        : updateQuestion(questionId, input)
    },
    onSuccess: async () => {
      setIsEditing(false)
      await invalidateQuestions()
    },
  })
  const answerMutation = useMutation({
    mutationFn: (input: QuestionAnswerInput) => {
      if (!questionId) throw new Error('The question ID is invalid.')
      return isPrivate
        ? updatePrivateQuestionAnswer(questionId, input, privatePassword)
        : updateQuestionAnswer(questionId, input)
    },
    onSuccess: async () => {
      setIsAnswerEditing(false)
      await invalidateQuestions()
    },
  })
  const archiveMutation = useMutation({
    mutationFn: () => {
      if (!questionId) throw new Error('The question ID is invalid.')
      return isPrivate
        ? archivePrivateQuestion(questionId, privatePassword)
        : archiveQuestion(questionId)
    },
    onSuccess: async () => {
      await invalidateQuestions()
      navigate(questionsListLocation)
    },
  })
  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!questionId) throw new Error('The question ID is invalid.')
      return isPrivate
        ? deletePrivateQuestion(questionId, privatePassword)
        : deleteQuestion(questionId)
    },
    onSuccess: async () => {
      await invalidateQuestions()
      navigate(questionsListLocation)
    },
  })

  if (!parsedId.success) {
    return (
      <div className="page-stack">
        <PageHeader
          description="The requested question could not be opened."
          eyebrow="QUESTION BANK"
          title="Question not found"
        />
        <ErrorState
          action={
            <Link className="back-link" to={questionsListLocation}>
              <ArrowLeft aria-hidden="true" size={16} />
              Back to questions
            </Link>
          }
          message="The question ID in this URL is invalid."
          title="Invalid question"
        />
      </div>
    )
  }

  const question = questionQuery.data
  const lookupError =
    technologiesQuery.error ?? topicsQuery.error ?? tagsQuery.error
  const isLoading =
    questionQuery.isLoading ||
    technologiesQuery.isLoading ||
    topicsQuery.isLoading ||
    tagsQuery.isLoading

  if (isLoading) {
    return (
      <div className="page-stack">
        <LoadingState label="Loading question details" />
      </div>
    )
  }

  if (questionQuery.error || lookupError || !question) {
    const error = questionQuery.error ?? lookupError
    return (
      <div className="page-stack">
        <PageHeader
          description="The requested question could not be opened."
          eyebrow="QUESTION BANK"
          title="Question details"
        />
        <ErrorState
          action={
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  void questionQuery.refetch()
                  void technologiesQuery.refetch()
                  void topicsQuery.refetch()
                  void tagsQuery.refetch()
                }}
                type="button"
                variant="outline"
              >
                Try again
              </Button>
              <Link className="back-link" to={questionsListLocation}>
                <ArrowLeft aria-hidden="true" size={16} />
                Back to questions
              </Link>
            </div>
          }
          message={
            error
              ? getErrorMessage(error)
              : 'The question request completed without data.'
          }
          title="Could not load question details"
        />
      </div>
    )
  }

  const technology = technologiesQuery.data?.find(
    (item) => item.id === question.technologyId,
  )
  const topic = topicsQuery.data?.find((item) => item.id === question.topicId)
  const questionTags = question.tagIds.flatMap((tagId) => {
    const tag = tagsQuery.data?.find((item) => item.id === tagId)
    return tag ? [tag] : []
  })
  const mutationError =
    updateMutation.error ??
    answerMutation.error ??
    archiveMutation.error ??
    deleteMutation.error

  return (
    <div className="page-stack">
      <PageHeader
        actions={
          <Link className="back-link" to={questionsListLocation}>
            <ArrowLeft aria-hidden="true" size={16} />
            Back to questions
          </Link>
        }
        description="Review the prompt, its organization, and the answer you have saved."
        eyebrow="QUESTION BANK"
        title={question.title}
      />

      {mutationError && (
        <ErrorState
          message={getErrorMessage(mutationError)}
          title="Could not save question changes"
        />
      )}

      {confirmingArchive && (
        <Card className="border-amber-200">
          <CardContent className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <p className="text-sm">
              Archive this question? It will leave the active question bank.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => setConfirmingArchive(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={archiveMutation.isPending}
                onClick={() => archiveMutation.mutate()}
                type="button"
                variant="outline"
              >
                {archiveMutation.isPending ? 'Archiving…' : 'Confirm archive'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {confirmingDelete && (
        <Card className="border-destructive/30">
          <CardContent className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <p className="text-sm">
              Permanently delete this question and its saved answer?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => setConfirmingDelete(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                className="bg-destructive hover:bg-destructive/90 text-white"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate()}
                type="button"
              >
                {deleteMutation.isPending ? 'Deleting…' : 'Confirm delete'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isEditing ? (
        <QuestionForm
          isPending={updateMutation.isPending}
          mode="edit"
          onCancel={() => setIsEditing(false)}
          onSubmit={(input) => updateMutation.mutate(input)}
          question={question}
          tags={questionTags}
          technologies={technologiesQuery.data ?? []}
          topics={topicsQuery.data ?? []}
        />
      ) : (
        <>
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="section-eyebrow">QUESTION DETAILS</p>
                <CardTitle className="text-lg">{question.title}</CardTitle>
              </div>
              <Badge
                className={
                  question.status === 'ACTIVE'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-border bg-muted text-muted-foreground'
                }
              >
                {question.status === 'ACTIVE' ? 'Active' : 'Archived'}
              </Badge>
            </CardHeader>
            <CardContent className="grid gap-4 pt-0">
              <dl className="grid gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-muted-foreground text-xs">Technology</dt>
                  <dd className="mt-1 text-sm font-medium">
                    {technology?.name ??
                      `Missing technology (${question.technologyId})`}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">Topic</dt>
                  <dd className="mt-1 text-sm font-medium">
                    {topic?.name ?? `Missing topic (${question.topicId})`}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">Difficulty</dt>
                  <dd className="mt-1 text-sm font-medium">
                    {question.difficulty}
                  </dd>
                </div>
              </dl>
              <div>
                <p className="text-muted-foreground mb-2 text-xs">
                  Custom tags
                </p>
                {questionTags.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {questionTags.map((tag) => (
                      <Badge key={tag.id}>{tag.name}</Badge>
                    ))}
                  </div>
                ) : question.tagIds.length > 0 ? (
                  <p className="text-destructive text-sm" role="alert">
                    One or more associated tags could not be loaded.
                  </p>
                ) : (
                  <p className="text-muted-foreground text-sm">No tags</p>
                )}
              </div>
              <div className="border-border flex flex-wrap gap-2 border-t pt-4">
                <Button
                  onClick={() => setIsEditing(true)}
                  type="button"
                  variant="outline"
                >
                  <Pencil aria-hidden="true" size={15} />
                  Edit question
                </Button>
                {question.status === 'ACTIVE' ? (
                  <Button
                    onClick={() => setConfirmingArchive(true)}
                    type="button"
                    variant="outline"
                  >
                    <Archive aria-hidden="true" size={15} />
                    Archive
                  </Button>
                ) : (
                  <Button
                    disabled={updateMutation.isPending}
                    onClick={() => updateMutation.mutate({ status: 'ACTIVE' })}
                    type="button"
                    variant="outline"
                  >
                    <RotateCcw aria-hidden="true" size={15} />
                    Restore to question bank
                  </Button>
                )}
                <Button
                  className="text-destructive"
                  onClick={() => setConfirmingDelete(true)}
                  type="button"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" size={15} />
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-4">
              <div>
                <p className="section-eyebrow">YOUR NOTES</p>
                <CardTitle className="text-lg">Answer</CardTitle>
              </div>
              {!isAnswerEditing && (
                <Button
                  onClick={() => {
                    setAnswerDraft(defaultAnswer(question))
                    setIsAnswerEditing(true)
                  }}
                  type="button"
                  variant="outline"
                >
                  <Pencil aria-hidden="true" size={15} />
                  {question.answer ? 'Edit answer' : 'Add an answer'}
                </Button>
              )}
            </CardHeader>
            <CardContent className="pt-0">
              {isAnswerEditing ? (
                <AnswerEditor
                  isSaving={answerMutation.isPending}
                  onCancel={() => setIsAnswerEditing(false)}
                  onChange={setAnswerDraft}
                  onSave={(answer) => answerMutation.mutate(answer)}
                  saveLabel={question.answer ? 'Save answer' : 'Add answer'}
                  value={answerDraft}
                />
              ) : question.answer ? (
                <AnswerContent answer={question.answer} />
              ) : (
                <AnswerContent />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
