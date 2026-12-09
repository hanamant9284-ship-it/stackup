import {
  CreateTechnologyInputSchema,
  type CreateTechnologyInput,
  type Technology,
} from '@developer-prep/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Boxes, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/states/EmptyState'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { PageHeader } from '@/components/layout/PageHeader'
import { ApiError } from '@/lib/api-client'
import {
  createTechnology,
  deleteTechnology,
  listTechnologies,
  updateTechnology,
} from './technology-api'

const pageSize = 20

type FormMode =
  { kind: 'create' } | { kind: 'edit'; technology: Technology } | null

interface TechnologyFormProps {
  technology?: Technology
  isPending: boolean
  onCancel: () => void
  onSubmit: (input: CreateTechnologyInput) => void
}

function TechnologyForm({
  technology,
  isPending,
  onCancel,
  onSubmit,
}: TechnologyFormProps) {
  const [name, setName] = useState(technology?.name ?? '')
  const [description, setDescription] = useState(technology?.description ?? '')
  const [validationMessage, setValidationMessage] = useState<string>()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = CreateTechnologyInputSchema.safeParse({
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
        <CardTitle>
          {technology ? 'Edit technology' : 'Add a technology'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={submit}>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="technology-name">
              Name
            </label>
            <input
              autoFocus
              className="border-border focus-visible:ring-primary rounded-xl border bg-white px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
              id="technology-name"
              name="name"
              onChange={(event) => setName(event.target.value)}
              aria-describedby={
                validationMessage ? 'technology-name-error' : undefined
              }
              aria-invalid={Boolean(validationMessage)}
              required
              value={name}
            />
          </div>
          <div className="grid gap-1.5">
            <label
              className="text-sm font-medium"
              htmlFor="technology-description"
            >
              Description{' '}
              <span className="text-muted-foreground">(optional)</span>
            </label>
            <textarea
              className="border-border focus-visible:ring-primary min-h-20 resize-y rounded-xl border bg-white px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
              id="technology-description"
              name="description"
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              value={description}
            />
          </div>
          {validationMessage && (
            <p
              className="text-destructive text-sm"
              id="technology-name-error"
              role="alert"
            >
              {validationMessage}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={isPending} type="submit">
              {isPending ? 'Saving…' : technology ? 'Save changes' : 'Create'}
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

export function TechnologiesPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [formMode, setFormMode] = useState<FormMode>(null)
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string>()

  const technologiesQuery = useQuery({
    queryKey: ['technologies', page],
    queryFn: () => listTechnologies({ page, pageSize }),
  })

  const refreshTechnologies = () =>
    queryClient.invalidateQueries({ queryKey: ['technologies'] })

  const createMutation = useMutation({
    mutationFn: createTechnology,
    onSuccess: async () => {
      setFormMode(null)
      setPage(1)
      await refreshTechnologies()
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string
      input: Parameters<typeof updateTechnology>[1]
    }) => updateTechnology(id, input),
    onSuccess: async () => {
      setFormMode(null)
      await refreshTechnologies()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteTechnology,
    onSuccess: async (_data, deletedId) => {
      const currentItems = technologiesQuery.data?.items
      if (
        page > 1 &&
        currentItems?.length === 1 &&
        currentItems[0]?.id === deletedId
      ) {
        setPage(page - 1)
      }
      setConfirmingDeleteId(undefined)
      await refreshTechnologies()
    },
  })

  function saveTechnology(input: CreateTechnologyInput) {
    if (formMode?.kind === 'edit') {
      updateMutation.mutate({
        id: formMode.technology.id,
        input,
      })
      return
    }
    createMutation.mutate(input)
  }

  const queryError = technologiesQuery.error
  const mutationError =
    createMutation.error ?? updateMutation.error ?? deleteMutation.error

  return (
    <div className="page-stack">
      <PageHeader
        actions={
          <Button onClick={() => setFormMode({ kind: 'create' })} type="button">
            <Plus aria-hidden="true" size={16} />
            Add technology
          </Button>
        }
        description="Organize the technologies you are preparing to discuss."
        eyebrow="YOUR LIBRARY"
        title="Technologies"
      />

      {mutationError && <ErrorState message={errorMessage(mutationError)} />}

      {formMode && (
        <TechnologyForm
          key={
            formMode.kind === 'edit' ? formMode.technology.id : 'new-technology'
          }
          isPending={createMutation.isPending || updateMutation.isPending}
          onCancel={() => setFormMode(null)}
          onSubmit={saveTechnology}
          {...(formMode.kind === 'edit'
            ? { technology: formMode.technology }
            : {})}
        />
      )}

      {technologiesQuery.isLoading ? (
        <LoadingState label="Loading technologies" />
      ) : queryError ? (
        <ErrorState
          action={
            <Button
              onClick={() => void technologiesQuery.refetch()}
              type="button"
              variant="outline"
            >
              Try again
            </Button>
          }
          message={errorMessage(queryError)}
          title="Could not load technologies"
        />
      ) : technologiesQuery.data?.items.length === 0 ? (
        <Card>
          <CardContent className="py-2">
            <EmptyState
              description="Add the technologies you want to prepare for, such as React, Node.js, or MongoDB."
              icon={<Boxes aria-hidden="true" size={22} />}
              title="No technologies yet"
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-4">
            <div>
              <p className="section-eyebrow">YOUR TECHNOLOGIES</p>
              <CardTitle className="text-lg">Preparation areas</CardTitle>
            </div>
            <span className="text-muted-foreground text-sm">
              {technologiesQuery.data?.pagination.totalItems ?? 0} total
            </span>
          </CardHeader>
          <CardContent className="pt-0">
            <ul className="divide-border divide-y">
              {technologiesQuery.data?.items.map((technology) => (
                <li className="py-4 first:pt-0 last:pb-0" key={technology.id}>
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-foreground font-semibold">
                          {technology.name}
                        </h2>
                        <Badge
                          className={
                            technology.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-border bg-muted text-muted-foreground'
                          }
                        >
                          {technology.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground mt-1 text-sm">
                        {technology.slug}
                      </p>
                      {technology.description && (
                        <p className="text-muted-foreground mt-1 text-sm">
                          {technology.description}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        onClick={() =>
                          setFormMode({ kind: 'edit', technology })
                        }
                        type="button"
                        variant="outline"
                      >
                        Edit
                      </Button>
                      <Button
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({
                            id: technology.id,
                            input: { isActive: !technology.isActive },
                          })
                        }
                        type="button"
                        variant="outline"
                      >
                        {technology.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                      {confirmingDeleteId === technology.id ? (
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
                            onClick={() => deleteMutation.mutate(technology.id)}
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
                          onClick={() => setConfirmingDeleteId(technology.id)}
                          type="button"
                          variant="ghost"
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {technologiesQuery.data &&
              technologiesQuery.data.pagination.totalPages > 1 && (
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
                    Page {page} of{' '}
                    {technologiesQuery.data.pagination.totalPages}
                  </span>
                  <Button
                    disabled={
                      page >= technologiesQuery.data.pagination.totalPages
                    }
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
        </Card>
      )}
    </div>
  )
}
