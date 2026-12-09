import {
  CreateTopicInputSchema,
  MongoObjectIdSchema,
} from '@developer-prep/shared'
import type {
  CreateTopicInput,
  MongoObjectId,
  Technology,
  Topic,
} from '@developer-prep/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/states/EmptyState'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { PageHeader } from '@/components/layout/PageHeader'
import { ApiError } from '@/lib/api-client'
import { listTechnologies } from '@/features/technologies/technology-api'
import { createTopic, deleteTopic, listTopics, updateTopic } from './topic-api'

const pageSize = 20
const technologyPageSize = 100

type FormMode = { kind: 'create' } | { kind: 'edit'; topic: Topic } | null

interface TopicFormProps {
  topic?: Topic
  technologies: Technology[]
  isPending: boolean
  onCancel: () => void
  onSubmit: (input: CreateTopicInput) => void
}

async function listAllTechnologies(): Promise<Technology[]> {
  const firstPage = await listTechnologies({
    page: 1,
    pageSize: technologyPageSize,
  })
  if (firstPage.pagination.totalPages <= 1) {
    return firstPage.items
  }

  const remainingPages = await Promise.all(
    Array.from({ length: firstPage.pagination.totalPages - 1 }, (_, index) =>
      listTechnologies({
        page: index + 2,
        pageSize: technologyPageSize,
      }),
    ),
  )
  return [...firstPage.items, ...remainingPages.flatMap(({ items }) => items)]
}

function TopicForm({
  topic,
  technologies,
  isPending,
  onCancel,
  onSubmit,
}: TopicFormProps) {
  const [technologyId, setTechnologyId] = useState(
    topic?.technologyId ?? technologies[0]?.id ?? '',
  )
  const [name, setName] = useState(topic?.name ?? '')
  const [description, setDescription] = useState(topic?.description ?? '')
  const [validationMessage, setValidationMessage] = useState<string>()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsedTechnologyId = MongoObjectIdSchema.safeParse(technologyId)
    if (!parsedTechnologyId.success) {
      setValidationMessage('Choose a technology.')
      return
    }

    const result = CreateTopicInputSchema.safeParse({
      technologyId: parsedTechnologyId.data,
      name,
      description,
    })
    if (!result.success) {
      setValidationMessage(result.error.issues[0]?.message ?? 'Check the form.')
      return
    }

    setValidationMessage(undefined)
    onSubmit(result.data)
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle>{topic ? 'Edit topic' : 'Add a topic'}</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={submit}>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="topic-technology">
              Technology
            </label>
            <select
              className="border-border focus-visible:ring-primary rounded-xl border bg-white px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
              id="topic-technology"
              onChange={(event) => setTechnologyId(event.target.value)}
              required
              value={technologyId}
            >
              <option value="">Select a technology</option>
              {technologies.map((technology) => (
                <option key={technology.id} value={technology.id}>
                  {technology.name}
                  {technology.isActive ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="topic-name">
              Name
            </label>
            <input
              autoFocus
              className="border-border focus-visible:ring-primary rounded-xl border bg-white px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
              id="topic-name"
              name="name"
              onChange={(event) => setName(event.target.value)}
              aria-describedby={
                validationMessage ? 'topic-validation-error' : undefined
              }
              aria-invalid={Boolean(validationMessage)}
              required
              value={name}
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="topic-description">
              Description{' '}
              <span className="text-muted-foreground">(optional)</span>
            </label>
            <textarea
              className="border-border focus-visible:ring-primary min-h-20 resize-y rounded-xl border bg-white px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
              id="topic-description"
              name="description"
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              value={description}
            />
          </div>
          {validationMessage && (
            <p
              className="text-destructive text-sm"
              id="topic-validation-error"
              role="alert"
            >
              {validationMessage}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={isPending} type="submit">
              {isPending ? 'Saving…' : topic ? 'Save changes' : 'Create'}
            </Button>
            <Button
              disabled={isPending}
              onClick={onCancel}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return 'An unexpected error occurred.'
}

export function TopicsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [selectedTechnologyId, setSelectedTechnologyId] =
    useState<MongoObjectId>()
  const [formMode, setFormMode] = useState<FormMode>(null)
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string>()

  const technologiesQuery = useQuery({
    queryKey: ['technologies', 'topic-management'],
    queryFn: listAllTechnologies,
  })
  const topicsQuery = useQuery({
    queryKey: ['topics', page, selectedTechnologyId],
    queryFn: () =>
      listTopics({
        page,
        pageSize,
        ...(selectedTechnologyId ? { technologyId: selectedTechnologyId } : {}),
      }),
  })

  const refreshTopics = () =>
    queryClient.invalidateQueries({ queryKey: ['topics'] })

  const createMutation = useMutation({
    mutationFn: createTopic,
    onSuccess: async () => {
      setFormMode(null)
      setPage(1)
      await refreshTopics()
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string
      input: Parameters<typeof updateTopic>[1]
    }) => updateTopic(id, input),
    onSuccess: async () => {
      setFormMode(null)
      await refreshTopics()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteTopic,
    onSuccess: async (_data, deletedId) => {
      const currentItems = topicsQuery.data?.items
      if (
        page > 1 &&
        currentItems?.length === 1 &&
        currentItems[0]?.id === deletedId
      ) {
        setPage(page - 1)
      }
      setConfirmingDeleteId(undefined)
      await refreshTopics()
    },
  })

  const technologies = technologiesQuery.data ?? []
  const mutationError =
    createMutation.error ?? updateMutation.error ?? deleteMutation.error
  const queryError = technologiesQuery.error ?? topicsQuery.error

  function changeTechnologyFilter(value: string) {
    if (value === '') {
      setSelectedTechnologyId(undefined)
      setPage(1)
      return
    }
    const technology = technologies.find((item) => item.id === value)
    if (!technology) {
      return
    }
    setSelectedTechnologyId(technology.id)
    setPage(1)
  }

  function saveTopic(input: CreateTopicInput) {
    if (formMode?.kind === 'edit') {
      updateMutation.mutate({ id: formMode.topic.id, input })
      return
    }
    createMutation.mutate(input)
  }

  return (
    <div className="page-stack">
      <PageHeader
        actions={
          <Button
            disabled={technologies.length === 0}
            onClick={() => setFormMode({ kind: 'create' })}
            type="button"
          >
            <Plus aria-hidden="true" size={16} />
            Add topic
          </Button>
        }
        description="Break each technology into focused concepts to prepare."
        eyebrow="YOUR LIBRARY"
        title="Topics"
      />

      {mutationError && <ErrorState message={errorMessage(mutationError)} />}

      {formMode && technologies.length > 0 && (
        <TopicForm
          key={formMode.kind === 'edit' ? formMode.topic.id : 'new-topic'}
          isPending={createMutation.isPending || updateMutation.isPending}
          onCancel={() => setFormMode(null)}
          onSubmit={saveTopic}
          technologies={technologies}
          {...(formMode.kind === 'edit' ? { topic: formMode.topic } : {})}
        />
      )}

      {technologiesQuery.isLoading || topicsQuery.isLoading ? (
        <LoadingState label="Loading topics" />
      ) : queryError ? (
        <ErrorState
          action={
            <Button
              onClick={() => {
                void technologiesQuery.refetch()
                void topicsQuery.refetch()
              }}
              type="button"
              variant="outline"
            >
              Try again
            </Button>
          }
          message={errorMessage(queryError)}
          title="Could not load topics"
        />
      ) : technologies.length === 0 ? (
        <Card>
          <CardContent className="py-2">
            <EmptyState
              action={
                <Button
                  onClick={() => navigate('/technologies')}
                  type="button"
                  variant="outline"
                >
                  Manage technologies
                </Button>
              }
              description="Create a technology first, then add topics such as Closures, Hooks, or Indexing."
              icon={<BookOpen aria-hidden="true" size={22} />}
              title="Add a technology first"
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="section-eyebrow">YOUR TOPICS</p>
              <CardTitle className="text-lg">Preparation concepts</CardTitle>
            </div>
            <div className="grid gap-1.5">
              <label
                className="text-muted-foreground text-xs font-medium"
                htmlFor="topic-filter"
              >
                Filter by technology
              </label>
              <select
                className="border-border rounded-lg border bg-white px-3 py-2 text-sm"
                id="topic-filter"
                onChange={(event) => changeTechnologyFilter(event.target.value)}
                value={selectedTechnologyId ?? ''}
              >
                <option value="">All technologies</option>
                {technologies.map((technology) => (
                  <option key={technology.id} value={technology.id}>
                    {technology.name}
                    {technology.isActive ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
            </div>
          </CardHeader>
          {topicsQuery.data?.items.length === 0 ? (
            <CardContent className="pt-0">
              <EmptyState
                description={
                  selectedTechnologyId
                    ? 'Add the first topic for this technology.'
                    : 'Add focused concepts such as Promises, Rendering, or Transactions.'
                }
                icon={<BookOpen aria-hidden="true" size={22} />}
                title={
                  selectedTechnologyId
                    ? 'No topics for this technology'
                    : 'No topics yet'
                }
              />
            </CardContent>
          ) : (
            <CardContent className="pt-0">
              <div className="text-muted-foreground mb-3 text-sm">
                {topicsQuery.data?.pagination.totalItems ?? 0} total
              </div>
              <ul className="divide-border divide-y">
                {topicsQuery.data?.items.map((topic) => {
                  const technology = technologies.find(
                    (item) => item.id === topic.technologyId,
                  )
                  return (
                    <li className="py-4 first:pt-0 last:pb-0" key={topic.id}>
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-foreground font-semibold">
                              {topic.name}
                            </h2>
                            <Badge
                              className={
                                topic.isActive
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-border bg-muted text-muted-foreground'
                              }
                            >
                              {topic.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground mt-1 text-sm">
                            {technology
                              ? technology.name
                              : `Technology not found (${topic.technologyId})`}{' '}
                            · {topic.slug}
                          </p>
                          {topic.description && (
                            <p className="text-muted-foreground mt-1 text-sm">
                              {topic.description}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            onClick={() => setFormMode({ kind: 'edit', topic })}
                            type="button"
                            variant="outline"
                          >
                            Edit
                          </Button>
                          <Button
                            disabled={updateMutation.isPending}
                            onClick={() =>
                              updateMutation.mutate({
                                id: topic.id,
                                input: { isActive: !topic.isActive },
                              })
                            }
                            type="button"
                            variant="outline"
                          >
                            {topic.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                          {confirmingDeleteId === topic.id ? (
                            <>
                              <Button
                                onClick={() => setConfirmingDeleteId(undefined)}
                                type="button"
                                variant="outline"
                              >
                                Cancel
                              </Button>
                              <Button
                                className="text-destructive hover:bg-destructive/10"
                                disabled={deleteMutation.isPending}
                                onClick={() => deleteMutation.mutate(topic.id)}
                                type="button"
                                variant="ghost"
                              >
                                <Trash2 aria-hidden="true" size={15} />
                                Confirm delete
                              </Button>
                            </>
                          ) : (
                            <Button
                              className="text-muted-foreground"
                              onClick={() => setConfirmingDeleteId(topic.id)}
                              type="button"
                              variant="ghost"
                            >
                              Delete
                            </Button>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
              {topicsQuery.data &&
                topicsQuery.data.pagination.totalPages > 1 && (
                  <div className="border-border mt-5 flex items-center justify-between border-t pt-4">
                    <Button
                      disabled={page === 1}
                      onClick={() => setPage((current) => current - 1)}
                      type="button"
                      variant="outline"
                    >
                      <ChevronLeft aria-hidden="true" size={16} />
                      Previous
                    </Button>
                    <span className="text-muted-foreground text-sm">
                      Page {page} of {topicsQuery.data.pagination.totalPages}
                    </span>
                    <Button
                      disabled={page >= topicsQuery.data.pagination.totalPages}
                      onClick={() => setPage((current) => current + 1)}
                      type="button"
                      variant="outline"
                    >
                      Next
                      <ChevronRight aria-hidden="true" size={16} />
                    </Button>
                  </div>
                )}
            </CardContent>
          )}
        </Card>
      )}
    </div>
  )
}
