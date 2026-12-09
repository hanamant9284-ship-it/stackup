import {
  CreateTagInputSchema,
  normalizeTagName,
  type Tag,
} from '@developer-prep/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { Badge } from '@/components/ui/badge'
import { ApiError } from '@/lib/api-client'
import { createTag, listTags } from '@/features/tags/tag-api'

interface TagsInputProps {
  value: Tag[]
  onChange: (tags: Tag[]) => void
  label?: string
  placeholder?: string
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message
  }
  return 'Could not load or create the tag.'
}

export function TagsInput({
  value,
  onChange,
  label = 'Tags',
  placeholder = 'Search or create a tag',
}: TagsInputProps) {
  const id = useId()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const normalizedSearch = normalizeTagName(search)
  const tagsQuery = useQuery({
    queryKey: [
      'tags',
      'autocomplete',
      normalizedSearch,
      Boolean(search.trim()),
    ],
    queryFn: () =>
      listTags({
        page: 1,
        pageSize: 10,
        ...(search.trim() ? { search } : {}),
      }),
    enabled: isOpen,
  })
  const createMutation = useMutation({
    mutationFn: createTag,
    onSuccess: async (createdTag) => {
      onChange([...value, createdTag])
      setSearch('')
      setIsOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['tags'] })
    },
  })

  const availableTags =
    tagsQuery.data?.items.filter(
      (tag) => !value.some((selected) => selected.id === tag.id),
    ) ?? []
  const exactMatch = tagsQuery.data?.items.some(
    (tag) => tag.normalizedName === normalizedSearch,
  )
  const createInput = CreateTagInputSchema.safeParse({ name: search })
  const canCreate =
    search.trim().length > 0 &&
    !tagsQuery.isLoading &&
    createInput.success &&
    !exactMatch
  const error = createMutation.error ?? tagsQuery.error

  function selectTag(tag: Tag) {
    if (!value.some((selected) => selected.id === tag.id)) {
      onChange([...value, tag])
    }
    setSearch('')
    setIsOpen(false)
  }

  function removeTag(tagId: string) {
    onChange(value.filter((tag) => tag.id !== tagId))
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setIsOpen(false)
      return
    }
    if (event.key !== 'Enter' || !isOpen) {
      return
    }
    event.preventDefault()
    const firstOption = availableTags[0]
    if (firstOption) {
      selectTag(firstOption)
      return
    }
    if (canCreate) {
      createMutation.mutate(createInput.data)
    }
  }

  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      <div className="border-border focus-within:ring-primary rounded-xl border bg-white p-2 focus-within:ring-2">
        {value.length > 0 && (
          <ul aria-label="Selected tags" className="mb-2 flex flex-wrap gap-2">
            {value.map((tag) => (
              <li key={tag.id}>
                <Badge className="gap-1">
                  {tag.name}
                  <button
                    aria-label={`Remove ${tag.name}`}
                    className="hover:text-destructive rounded-full"
                    onClick={() => removeTag(tag.id)}
                    type="button"
                  >
                    <X aria-hidden="true" size={13} />
                  </button>
                </Badge>
              </li>
            ))}
          </ul>
        )}
        <input
          aria-autocomplete="list"
          aria-controls={`${id}-suggestions`}
          aria-expanded={isOpen}
          aria-label={label}
          autoComplete="off"
          className="w-full bg-transparent px-1 py-1 text-sm outline-none"
          id={id}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 120)
          }}
          onChange={(event) => {
            setSearch(event.target.value)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          role="combobox"
          value={search}
        />
      </div>
      {isOpen && (
        <ul
          className="border-border max-h-52 overflow-y-auto rounded-xl border bg-white p-1 shadow-lg"
          id={`${id}-suggestions`}
          role="listbox"
        >
          {tagsQuery.isLoading ? (
            <li
              className="text-muted-foreground px-3 py-2 text-sm"
              role="status"
            >
              Searching tags…
            </li>
          ) : (
            availableTags.map((tag) => (
              <li key={tag.id} role="presentation">
                <button
                  aria-selected="false"
                  className="hover:bg-muted w-full rounded-lg px-3 py-2 text-left text-sm"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectTag(tag)}
                  role="option"
                  type="button"
                >
                  {tag.name}
                  <span className="text-muted-foreground ml-2 text-xs">
                    {tag.normalizedName}
                  </span>
                </button>
              </li>
            ))
          )}
          {canCreate && (
            <li role="presentation">
              <button
                className="hover:bg-muted w-full rounded-lg px-3 py-2 text-left text-sm"
                disabled={createMutation.isPending}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => createMutation.mutate(createInput.data)}
                type="button"
              >
                {createMutation.isPending
                  ? 'Creating…'
                  : `Create “${createInput.data.name}”`}
              </button>
            </li>
          )}
          {!tagsQuery.isLoading && availableTags.length === 0 && !canCreate && (
            <li className="text-muted-foreground px-3 py-2 text-sm">
              No matching tags.
            </li>
          )}
        </ul>
      )}
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {errorMessage(error)}
        </p>
      )}
    </div>
  )
}
