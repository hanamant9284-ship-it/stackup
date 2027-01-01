import { useQuery } from '@tanstack/react-query'
import { LockKeyhole } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/states/EmptyState'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { cn } from '@/lib/utils'
import { useQuestionLookups } from './question-data'
import { listPrivateQuestions } from './question-api'
import { QuestionCard } from './QuestionCard'
import {
  getPrivatePassword,
  setPrivatePassword,
  clearPrivatePassword,
} from './private-password'

export function PrivateQuestionsPage() {
  const [password, setPassword] = useState(() => getPrivatePassword())

  const privateQuery = useQuery({
    queryKey: ['questions', 'private', password],
    queryFn: () =>
      listPrivateQuestions(
        {
          page: 1,
          limit: 100,
          sortBy: 'updatedAt',
          sortOrder: 'desc',
          includeArchived: false,
          tagIds: [],
        },
        password ?? '',
      ),
    enabled: Boolean(password),
  })
  const { technologiesQuery, topicsQuery, tagsQuery } = useQuestionLookups()

  if (!password) {
    return (
      <div className="page-stack">
        <PageHeader
          description="Password-protected questions."
          eyebrow="PRIVATE"
          title="Private questions"
        />
        <EmptyState
          action={
            <Button
              onClick={() => {
                const entered =
                  window.prompt('Enter the private questions password') ?? ''
                if (entered) setPrivatePassword(entered)
                setPassword(entered)
              }}
              type="button"
            >
              Enter password
            </Button>
          }
          description="Private questions are hidden until you enter the password."
          icon={<LockKeyhole aria-hidden="true" />}
          title="Password required"
        />
      </div>
    )
  }

  if (privateQuery.isLoading) {
    return <LoadingState label="Loading private questions" />
  }
  if (privateQuery.error) {
    return (
      <ErrorState
        action={
          <Button
            onClick={() => {
              clearPrivatePassword()
              const entered =
                window.prompt('Enter the private questions password') ?? ''
              if (entered) setPrivatePassword(entered)
              setPassword(entered)
            }}
            type="button"
            variant="outline"
          >
            Try another password
          </Button>
        }
        message={
          privateQuery.error instanceof Error
            ? privateQuery.error.message
            : 'Private questions could not be loaded.'
        }
        title="Could not unlock private questions"
      />
    )
  }

  const items = privateQuery.data?.items ?? []
  const technologies = technologiesQuery.data ?? []
  const topics = topicsQuery.data ?? []
  const tags = tagsQuery.data ?? []
  const technologyById = new Map(
    technologies.map((technology) => [technology.id, technology]),
  )
  const topicById = new Map(topics.map((topic) => [topic.id, topic]))
  const tagById = new Map(tags.map((tag) => [tag.id, tag]))

  return (
    <div className="page-stack">
      <PageHeader
        actions={
          <Link className={cn(buttonVariants())} to="/private/new">
            <Plus aria-hidden="true" size={16} />
            Add question
          </Link>
        }
        description="Only questions marked private are shown here."
        eyebrow="PRIVATE"
        title="Questions"
      />
      {items.length === 0 ? (
        <EmptyState
          description="No questions have been marked private."
          icon={<LockKeyhole aria-hidden="true" />}
          title="No private questions"
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((question) => (
            <QuestionCard
              key={question.id}
              detailsPath={`/private/${question.id}`}
              question={question}
              technologyName={
                technologyById.get(question.technologyId)?.name ?? 'Technology'
              }
              topicName={topicById.get(question.topicId)?.name ?? 'Topic'}
              tagNames={question.tagIds.flatMap((id) => {
                const name = tagById.get(id)?.name
                return name ? [name] : []
              })}
            />
          ))}
        </div>
      )}
    </div>
  )
}
