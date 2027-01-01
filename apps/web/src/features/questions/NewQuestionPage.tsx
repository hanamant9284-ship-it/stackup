import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Boxes } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/states/EmptyState'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ApiError } from '@/lib/api-client'
import { useQuestionLookups } from './question-data'
import { QuestionForm } from './QuestionForm'
import { createQuestion } from './question-api'
import type { CreateQuestionInput } from '@developer-prep/shared'

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message
  }
  return 'An unexpected error occurred.'
}

export function NewQuestionPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const isPrivate = location.pathname.startsWith('/private')
  const listPath = isPrivate ? '/private' : '/questions'
  const queryClient = useQueryClient()
  const { technologiesQuery, topicsQuery, tagsQuery } = useQuestionLookups()
  const createMutation = useMutation({
    mutationFn: (input: CreateQuestionInput) => createQuestion(input),
    onSuccess: async (question) => {
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
      navigate(isPrivate ? '/private' : `/questions/${question.id}`)
    },
  })

  const queryError =
    technologiesQuery.error ?? topicsQuery.error ?? tagsQuery.error
  const isLoading =
    technologiesQuery.isLoading || topicsQuery.isLoading || tagsQuery.isLoading

  return (
    <div className="page-stack">
      <PageHeader
        actions={
          <Link className="back-link" to={listPath}>
            <ArrowLeft aria-hidden="true" size={16} />
            Back to questions
          </Link>
        }
        description="Capture a prompt, organize it by technology and topic, and add an answer whenever you are ready."
        eyebrow={isPrivate ? 'PRIVATE' : 'QUESTION BANK'}
        title="Add a question"
      />

      {createMutation.error && (
        <ErrorState
          message={getErrorMessage(createMutation.error)}
          title="Could not create question"
        />
      )}

      {isLoading ? (
        <LoadingState label="Loading question form" />
      ) : queryError ? (
        <ErrorState
          action={
            <Button
              onClick={() => {
                void technologiesQuery.refetch()
                void topicsQuery.refetch()
                void tagsQuery.refetch()
              }}
              type="button"
              variant="outline"
            >
              Try again
            </Button>
          }
          message={getErrorMessage(queryError)}
          title="Could not load question form"
        />
      ) : technologiesQuery.data?.length === 0 ? (
        <Card>
          <CardContent className="py-2">
            <EmptyState
              action={
                <Link className="back-link" to="/technologies">
                  <Boxes aria-hidden="true" size={16} />
                  Manage technologies
                </Link>
              }
              description="Create a technology before adding questions, then add a topic under it."
              icon={<Boxes aria-hidden="true" size={22} />}
              title="Add a technology first"
            />
          </CardContent>
        </Card>
      ) : topicsQuery.data?.length === 0 ? (
        <Card>
          <CardContent className="py-2">
            <EmptyState
              action={
                <Link className="back-link" to="/topics">
                  <ArrowLeft aria-hidden="true" size={16} />
                  Manage topics
                </Link>
              }
              description="Create a topic under a technology before adding a question."
              title="Add a topic first"
            />
          </CardContent>
        </Card>
      ) : (
        <QuestionForm
          isPending={createMutation.isPending}
          mode="create"
          onCancel={() => navigate(listPath)}
          onSubmit={(input) => createMutation.mutate(input)}
          tags={tagsQuery.data ?? []}
          technologies={technologiesQuery.data ?? []}
          topics={topicsQuery.data ?? []}
        />
      )}
    </div>
  )
}
