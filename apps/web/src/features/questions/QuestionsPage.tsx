import type {
  QuestionListQuery,
  Tag,
  Technology,
  Topic,
} from '@developer-prep/shared'
import { useQuery } from '@tanstack/react-query'
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Mic2,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/states/EmptyState'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { QuestionCard } from './QuestionCard'
import { QuestionStats } from './QuestionStats'
import { useQuestionLookups } from './question-data'
import { getQuestionStatistics, listQuestions } from './question-api'
import { parseQuestionSearchParams } from './question-search-params'

const emptyTechnologies: Technology[] = []
const emptyTopics: Topic[] = []
const emptyTags: Tag[] = []

type SearchParamValue = string | string[] | undefined

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message
  }
  return 'An unexpected error occurred.'
}

function filterPageOptions(query: QuestionListQuery, topics: Topic[]): Topic[] {
  return query.technologyId
    ? topics.filter((topic) => topic.technologyId === query.technologyId)
    : topics
}

export function QuestionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const searchParamsText = searchParams.toString()
  const parsedQuery = useMemo(
    () => parseQuestionSearchParams(new URLSearchParams(searchParamsText)),
    [searchParamsText],
  )
  const parsedListQuery = parsedQuery.success ? parsedQuery.data : undefined
  const searchFromUrl = searchParams.get('search') ?? ''
  const [searchState, setSearchState] = useState({
    source: searchFromUrl,
    value: searchFromUrl,
  })
  const searchDraft =
    searchState.source === searchFromUrl ? searchState.value : searchFromUrl
  const searchInputId = useId()
  const technologyFilterId = useId()
  const topicFilterId = useId()
  const difficultyFilterId = useId()
  const answerStatusFilterId = useId()
  const sortFilterId = useId()

  const updateSearchParams = useCallback(
    (
      updates: Record<string, SearchParamValue>,
      resetPage = true,
      replace = false,
    ) => {
      const next = new URLSearchParams(searchParams)
      for (const [key, value] of Object.entries(updates)) {
        next.delete(key)
        if (Array.isArray(value)) {
          value.forEach((item) => next.append(key, item))
        } else if (value) {
          next.set(key, value)
        }
      }
      if (resetPage && !Object.hasOwn(updates, 'page')) {
        next.delete('page')
      }
      setSearchParams(next, { replace })
    },
    [searchParams, setSearchParams],
  )

  useEffect(() => {
    const normalizedSearch = searchDraft.trim()
    if (normalizedSearch === searchFromUrl) {
      return
    }

    const timeout = window.setTimeout(() => {
      updateSearchParams({ search: normalizedSearch || undefined }, true, true)
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [searchDraft, searchFromUrl, updateSearchParams])

  const { technologiesQuery, topicsQuery, tagsQuery } = useQuestionLookups()
  const statisticsQuery = useQuery({
    queryKey: ['questions', 'statistics'],
    queryFn: getQuestionStatistics,
  })
  const questionsQuery = useQuery({
    queryKey: ['questions', 'dashboard', parsedListQuery],
    queryFn: () => {
      if (!parsedListQuery) {
        throw new Error('Question filters are invalid.')
      }
      return listQuestions(parsedListQuery)
    },
    enabled: parsedListQuery !== undefined,
  })

  const technologies = technologiesQuery.data ?? emptyTechnologies
  const topics = topicsQuery.data ?? emptyTopics
  const tags = tagsQuery.data ?? emptyTags
  const technologyById = new Map(
    technologies.map((technology) => [technology.id, technology]),
  )
  const topicById = new Map(topics.map((topic) => [topic.id, topic]))
  const tagById = new Map(tags.map((tag) => [tag.id, tag]))
  const visibleTopics = parsedListQuery
    ? filterPageOptions(parsedListQuery, topics)
    : []
  const filterOptionsError =
    technologiesQuery.error ?? topicsQuery.error ?? tagsQuery.error

  function retryFilterOptions() {
    void technologiesQuery.refetch()
    void topicsQuery.refetch()
    void tagsQuery.refetch()
  }

  function clearFilters() {
    updateSearchParams({
      search: undefined,
      technologyId: undefined,
      topicId: undefined,
      difficulty: undefined,
      tagIds: undefined,
      answerStatus: undefined,
      sort: undefined,
      page: undefined,
      limit: undefined,
    })
    setSearchState({ source: searchFromUrl, value: '' })
  }

  function updateTagFilter(tagId: string, checked: boolean) {
    if (!parsedListQuery) return
    const tagIds = checked
      ? [...parsedListQuery.tagIds, tagId]
      : parsedListQuery.tagIds.filter((selectedId) => selectedId !== tagId)
    updateSearchParams({ tagIds })
  }

  const questionData = questionsQuery.data
  const pagination = questionData?.pagination
  const questionItems = questionData?.items ?? []
  const pageHeader = (
    <PageHeader
      actions={
        <>
          <Link
            className={cn(buttonVariants({ variant: 'outline' }))}
            to="/practice"
          >
            <Mic2 aria-hidden="true" size={16} />
            Start practice
          </Link>
          <Link
            className={cn(buttonVariants({ variant: 'outline' }))}
            to="/import"
          >
            Import questions
          </Link>
          <Link className={cn(buttonVariants())} to="/questions/new">
            <Plus aria-hidden="true" size={16} />
            Add question
          </Link>
        </>
      }
      description="Find a question to revisit, track the answers you have drafted, and keep your preparation moving."
      eyebrow="YOUR LIBRARY"
      title="Question bank"
    />
  )
  const statisticsPanel = statisticsQuery.isLoading ? (
    <LoadingState label="Loading question statistics" />
  ) : statisticsQuery.error ? (
    <ErrorState
      action={
        <Button
          onClick={() => void statisticsQuery.refetch()}
          type="button"
          variant="outline"
        >
          Try again
        </Button>
      }
      message={getErrorMessage(statisticsQuery.error)}
      title="Could not load question statistics"
    />
  ) : statisticsQuery.data ? (
    <QuestionStats statistics={statisticsQuery.data} />
  ) : (
    <ErrorState
      message="The statistics request completed without data."
      title="Could not load question statistics"
    />
  )

  if (!parsedQuery.success) {
    return (
      <div className="page-stack">
        {pageHeader}
        {statisticsPanel}
        <ErrorState
          action={
            <Button onClick={clearFilters} type="button" variant="outline">
              Reset question filters
            </Button>
          }
          message={
            parsedQuery.error.issues[0]?.message ??
            'The question filters in this URL are invalid.'
          }
          title="Could not apply question filters"
        />
      </div>
    )
  }

  const query = parsedQuery.data
  const activeFilters =
    Boolean(query.search) ||
    Boolean(query.technologyId) ||
    Boolean(query.topicId) ||
    Boolean(query.difficulty) ||
    query.tagIds.length > 0 ||
    Boolean(query.answerStatus)

  return (
    <div className="page-stack">
      {pageHeader}
      {statisticsPanel}
      <Card>
        <CardHeader className="flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="section-eyebrow">FIND A QUESTION</p>
            <CardTitle className="text-lg">Search and filter</CardTitle>
          </div>
          {activeFilters && (
            <Button onClick={clearFilters} type="button" variant="ghost">
              Clear filters
            </Button>
          )}
        </CardHeader>
        <CardContent className="grid gap-4 pt-0">
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor={searchInputId}>
              Search questions
            </label>
            <div className="border-border focus-within:ring-primary flex items-center gap-2 rounded-xl border bg-white px-3 focus-within:ring-2">
              <Search
                aria-hidden="true"
                className="text-muted-foreground"
                size={17}
              />
              <input
                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none"
                id={searchInputId}
                maxLength={100}
                onChange={(event) =>
                  setSearchState({
                    source: searchFromUrl,
                    value: event.target.value,
                  })
                }
                placeholder="Search question titles"
                type="search"
                value={searchDraft}
              />
            </div>
          </div>

          {technologiesQuery.isLoading ||
          topicsQuery.isLoading ||
          tagsQuery.isLoading ? (
            <LoadingState label="Loading question filters" />
          ) : filterOptionsError ? (
            <ErrorState
              action={
                <Button
                  onClick={retryFilterOptions}
                  type="button"
                  variant="outline"
                >
                  Try again
                </Button>
              }
              message={getErrorMessage(filterOptionsError)}
              title="Could not load question filters"
            />
          ) : (
            <div
              aria-label="Question filters"
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="grid gap-1.5">
                <label
                  className="text-muted-foreground text-xs font-medium"
                  htmlFor={technologyFilterId}
                >
                  Technology
                </label>
                <select
                  className="border-border rounded-lg border bg-white px-3 py-2.5 text-sm"
                  id={technologyFilterId}
                  onChange={(event) =>
                    updateSearchParams({
                      technologyId: event.target.value || undefined,
                      topicId: undefined,
                    })
                  }
                  value={query.technologyId ?? ''}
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

              <div className="grid gap-1.5">
                <label
                  className="text-muted-foreground text-xs font-medium"
                  htmlFor={topicFilterId}
                >
                  Topic
                </label>
                <select
                  className="border-border rounded-lg border bg-white px-3 py-2.5 text-sm"
                  id={topicFilterId}
                  onChange={(event) =>
                    updateSearchParams({
                      topicId: event.target.value || undefined,
                    })
                  }
                  value={query.topicId ?? ''}
                >
                  <option value="">All topics</option>
                  {visibleTopics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.name}
                      {topic.isActive ? '' : ' (inactive)'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-1.5">
                <label
                  className="text-muted-foreground text-xs font-medium"
                  htmlFor={difficultyFilterId}
                >
                  Difficulty
                </label>
                <select
                  className="border-border rounded-lg border bg-white px-3 py-2.5 text-sm"
                  id={difficultyFilterId}
                  onChange={(event) =>
                    updateSearchParams({
                      difficulty: event.target.value || undefined,
                    })
                  }
                  value={query.difficulty ?? ''}
                >
                  <option value="">All difficulties</option>
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </div>

              <div className="grid gap-1.5">
                <label
                  className="text-muted-foreground text-xs font-medium"
                  htmlFor={answerStatusFilterId}
                >
                  Answer status
                </label>
                <select
                  className="border-border rounded-lg border bg-white px-3 py-2.5 text-sm"
                  id={answerStatusFilterId}
                  onChange={(event) =>
                    updateSearchParams({
                      answerStatus: event.target.value || undefined,
                    })
                  }
                  value={query.answerStatus ?? ''}
                >
                  <option value="">All answers</option>
                  <option value="ANSWERED">Answered</option>
                  <option value="UNANSWERED">Pending</option>
                </select>
              </div>

              <div className="grid gap-1.5 sm:col-span-2 lg:col-span-1">
                <label
                  className="text-muted-foreground text-xs font-medium"
                  htmlFor={sortFilterId}
                >
                  Sort by
                </label>
                <select
                  className="border-border rounded-lg border bg-white px-3 py-2.5 text-sm"
                  id={sortFilterId}
                  onChange={(event) =>
                    updateSearchParams({ sort: event.target.value })
                  }
                  value={
                    query.sortBy === 'difficulty'
                      ? 'difficulty'
                      : query.sortOrder === 'asc'
                        ? 'oldest'
                        : 'newest'
                  }
                >
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="difficulty">Difficulty</option>
                </select>
              </div>

              <details className="border-border rounded-lg border bg-white sm:col-span-2 lg:col-span-3">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm">
                  <SlidersHorizontal
                    aria-hidden="true"
                    className="text-muted-foreground"
                    size={16}
                  />
                  Custom tags
                  {query.tagIds.length > 0 && (
                    <Badge>{query.tagIds.length} selected</Badge>
                  )}
                </summary>
                <fieldset className="border-border max-h-48 overflow-y-auto border-t p-3">
                  <legend className="sr-only">Filter by custom tags</legend>
                  {tags.length === 0 ? (
                    <p className="text-muted-foreground text-sm">
                      No custom tags yet.
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {tags.map((tag) => (
                        <label
                          className="text-muted-foreground flex min-w-0 items-center gap-2 text-sm"
                          htmlFor={`${searchInputId}-${tag.id}`}
                          key={tag.id}
                        >
                          <input
                            checked={query.tagIds.includes(tag.id)}
                            id={`${searchInputId}-${tag.id}`}
                            onChange={(event) =>
                              updateTagFilter(tag.id, event.target.checked)
                            }
                            type="checkbox"
                          />
                          <span className="truncate">{tag.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </fieldset>
              </details>
            </div>
          )}
        </CardContent>
      </Card>

      <section
        aria-labelledby="question-results-heading"
        className="grid gap-4"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="section-eyebrow">YOUR QUESTIONS</p>
            <h2
              className="text-foreground text-lg font-semibold"
              id="question-results-heading"
            >
              Question library
            </h2>
          </div>
          {pagination && (
            <p className="text-muted-foreground text-sm">
              {pagination.totalItems === 0
                ? 'No questions found'
                : `Showing ${questionItems.length} of ${pagination.totalItems}`}
            </p>
          )}
        </div>

        {questionsQuery.isLoading ? (
          <LoadingState label="Loading questions" />
        ) : questionsQuery.error ? (
          <ErrorState
            action={
              <Button
                onClick={() => void questionsQuery.refetch()}
                type="button"
                variant="outline"
              >
                Try again
              </Button>
            }
            message={getErrorMessage(questionsQuery.error)}
            title="Could not load questions"
          />
        ) : questionItems.length === 0 ? (
          <Card>
            <CardContent className="py-2">
              <EmptyState
                action={
                  activeFilters ? (
                    <Button
                      onClick={clearFilters}
                      type="button"
                      variant="outline"
                    >
                      Clear filters
                    </Button>
                  ) : (
                    <Link className={cn(buttonVariants())} to="/questions/new">
                      <Plus aria-hidden="true" size={16} />
                      Add question
                    </Link>
                  )
                }
                description={
                  activeFilters
                    ? 'Try changing or clearing the search and filters.'
                    : 'Add a question to start building your interview library.'
                }
                icon={<BookOpen aria-hidden="true" size={22} />}
                title={
                  activeFilters ? 'No matching questions' : 'No questions yet'
                }
              />
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {questionItems.map((question) => (
              <QuestionCard
                key={question.id}
                question={question}
                tagNames={question.tagIds.map(
                  (tagId) =>
                    tagById.get(tagId)?.name ?? `Missing tag (${tagId})`,
                )}
                technologyName={
                  technologyById.get(question.technologyId)?.name ??
                  `Missing technology (${question.technologyId})`
                }
                topicName={
                  topicById.get(question.topicId)?.name ??
                  `Missing topic (${question.topicId})`
                }
              />
            ))}
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="border-border flex items-center justify-between border-t pt-4">
            <Button
              disabled={query.page <= 1}
              onClick={() =>
                updateSearchParams({ page: String(query.page - 1) }, false)
              }
              type="button"
              variant="outline"
            >
              <ChevronLeft aria-hidden="true" size={16} />
              Previous
            </Button>
            <span className="text-muted-foreground text-sm">
              Page {query.page} of {pagination.totalPages}
            </span>
            <Button
              disabled={query.page >= pagination.totalPages}
              onClick={() =>
                updateSearchParams({ page: String(query.page + 1) }, false)
              }
              type="button"
              variant="outline"
            >
              Next
              <ChevronRight aria-hidden="true" size={16} />
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}
