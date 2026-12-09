import { CreateTagInputSchema, type Tag } from '@developer-prep/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Plus, Tag as TagIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/states/EmptyState'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { PageHeader } from '@/components/layout/PageHeader'
import { ApiError } from '@/lib/api-client'
import { createTag, deleteTag, listTags, updateTag } from './tag-api'

const pageSize = 20

interface TagFormProps {
  tag?: Tag
  isPending: boolean
  onCancel?: () => void
  onSubmit: (name: string) => void
}

function TagForm({ tag, isPending, onCancel, onSubmit }: TagFormProps) {
  const [name, setName] = useState(tag?.name ?? '')
  const [validationMessage, setValidationMessage] = useState<string>()
  const id = tag ? `rename-tag-${tag.id}` : 'new-tag-name'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = CreateTagInputSchema.safeParse({ name })
    if (!result.success) {
      setValidationMessage(result.error.issues[0]?.message ?? 'Check the name.')
      return
    }
    setValidationMessage(undefined)
    onSubmit(result.data.name)
  }

  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
      <div className="grid min-w-56 flex-1 gap-1.5">
        <label className="text-sm font-medium" htmlFor={id}>
          {tag ? `Rename ${tag.name}` : 'New tag'}
        </label>
        <input
          autoFocus={Boolean(tag)}
          className="border-border focus-visible:ring-primary rounded-xl border bg-white px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
          id={id}
          onChange={(event) => setName(event.target.value)}
          aria-describedby={validationMessage ? `${id}-error` : undefined}
          aria-invalid={Boolean(validationMessage)}
          required
          value={name}
        />
        {validationMessage && (
          <p
            className="text-destructive text-sm"
            id={`${id}-error`}
            role="alert"
          >
            {validationMessage}
          </p>
        )}
      </div>
      <Button disabled={isPending} type="submit">
        {isPending ? (
          'Saving…'
        ) : tag ? (
          'Save name'
        ) : (
          <>
            <Plus aria-hidden="true" size={16} /> Create tag
          </>
        )}
      </Button>
      {onCancel && (
        <Button
          disabled={isPending}
          onClick={onCancel}
          type="button"
          variant="outline"
        >
          Cancel
        </Button>
      )}
    </form>
  )
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message
  }
  return 'An unexpected error occurred.'
}

export function TagsPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [createFormKey, setCreateFormKey] = useState(0)
  const [editingTagId, setEditingTagId] = useState<string>()
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string>()

  const tagsQuery = useQuery({
    queryKey: ['tags', 'management', page, search],
    queryFn: () =>
      listTags({
        page,
        pageSize,
        ...(search.trim() ? { search: search.trim() } : {}),
      }),
  })

  const refreshTags = () =>
    queryClient.invalidateQueries({ queryKey: ['tags'] })

  const createMutation = useMutation({
    mutationFn: createTag,
    onSuccess: async () => {
      setCreateFormKey((current) => current + 1)
      setPage(1)
      await refreshTags()
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      updateTag(id, { name }),
    onSuccess: async () => {
      setEditingTagId(undefined)
      await refreshTags()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteTag,
    onSuccess: async (_data, deletedId) => {
      const currentItems = tagsQuery.data?.items
      if (
        page > 1 &&
        currentItems?.length === 1 &&
        currentItems[0]?.id === deletedId
      ) {
        setPage(page - 1)
      }
      setConfirmingDeleteId(undefined)
      await refreshTags()
    },
  })

  const mutationError =
    createMutation.error ?? updateMutation.error ?? deleteMutation.error

  return (
    <div className="page-stack">
      <PageHeader
        description="Create reusable labels to organize questions across your library."
        eyebrow="YOUR LIBRARY"
        title="Tags"
      />

      {mutationError && <ErrorState message={errorMessage(mutationError)} />}

      <Card className="border-primary/20">
        <CardContent className="pt-6">
          <TagForm
            key={createFormKey}
            isPending={createMutation.isPending}
            onSubmit={(name) => createMutation.mutate({ name })}
          />
        </CardContent>
      </Card>

      {tagsQuery.isLoading ? (
        <LoadingState label="Loading tags" />
      ) : tagsQuery.error ? (
        <ErrorState
          action={
            <Button
              onClick={() => void tagsQuery.refetch()}
              type="button"
              variant="outline"
            >
              Try again
            </Button>
          }
          message={errorMessage(tagsQuery.error)}
          title="Could not load tags"
        />
      ) : (
        <Card>
          <CardHeader className="flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="section-eyebrow">YOUR TAGS</p>
              <CardTitle className="text-lg">Reusable labels</CardTitle>
            </div>
            <div className="grid gap-1.5">
              <label
                className="text-muted-foreground text-xs font-medium"
                htmlFor="tag-search"
              >
                Search tags
              </label>
              <input
                className="border-border rounded-lg border bg-white px-3 py-2 text-sm"
                id="tag-search"
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder="Start typing a tag"
                type="search"
                value={search}
              />
            </div>
          </CardHeader>
          {tagsQuery.data?.items.length === 0 ? (
            <CardContent className="pt-0">
              <EmptyState
                description={
                  search.trim()
                    ? 'Try another search or create a tag with this name.'
                    : 'Add labels like senior-level, performance, or architecture.'
                }
                icon={<TagIcon aria-hidden="true" size={22} />}
                title={search.trim() ? 'No matching tags' : 'No tags yet'}
              />
            </CardContent>
          ) : (
            <CardContent className="pt-0">
              <ul className="divide-border divide-y">
                {tagsQuery.data?.items.map((tag) => (
                  <li className="py-4 first:pt-0 last:pb-0" key={tag.id}>
                    {editingTagId === tag.id ? (
                      <TagForm
                        isPending={updateMutation.isPending}
                        onCancel={() => setEditingTagId(undefined)}
                        onSubmit={(name) =>
                          updateMutation.mutate({ id: tag.id, name })
                        }
                        tag={tag}
                      />
                    ) : (
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                          <h2 className="font-semibold">{tag.name}</h2>
                          <p className="text-muted-foreground mt-1 text-sm">
                            Normalized: {tag.normalizedName}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            onClick={() => setEditingTagId(tag.id)}
                            type="button"
                            variant="outline"
                          >
                            Rename
                          </Button>
                          {confirmingDeleteId === tag.id ? (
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
                                onClick={() => deleteMutation.mutate(tag.id)}
                                type="button"
                                variant="ghost"
                              >
                                Confirm delete
                              </Button>
                            </>
                          ) : (
                            <Button
                              className="text-muted-foreground"
                              onClick={() => setConfirmingDeleteId(tag.id)}
                              type="button"
                              variant="ghost"
                            >
                              Delete
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {tagsQuery.data && tagsQuery.data.pagination.totalPages > 1 && (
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
                    Page {page} of {tagsQuery.data.pagination.totalPages}
                  </span>
                  <Button
                    disabled={page >= tagsQuery.data.pagination.totalPages}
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
