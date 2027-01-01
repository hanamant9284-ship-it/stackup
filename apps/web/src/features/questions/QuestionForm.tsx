import {
  CreateQuestionInputSchema,
  type CreateQuestionInput,
  type Question,
  type QuestionAnswerInput,
  QuestionDifficultySchema,
  type QuestionDifficulty,
  type Tag,
  type Technology,
  type Topic,
  UpdateQuestionInputSchema,
  type UpdateQuestionInput,
} from '@developer-prep/shared'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnswerEditor } from './AnswerEditor'
import { TagsInput } from '@/components/tags/TagsInput'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface SharedQuestionFormProps {
  technologies: Technology[]
  topics: Topic[]
  tags: Tag[]
  isPending: boolean
  onCancel: () => void
}

type QuestionFormProps = SharedQuestionFormProps &
  (
    | {
        mode: 'create'
        onSubmit: (input: CreateQuestionInput) => void
      }
    | {
        mode: 'edit'
        question: Pick<
          Question,
          'title' | 'technologyId' | 'topicId' | 'difficulty' | 'tagIds'
        >
        onSubmit: (input: UpdateQuestionInput) => void
      }
  )

export function QuestionForm(props: QuestionFormProps) {
  const question = props.mode === 'edit' ? props.question : undefined
  const [title, setTitle] = useState(question?.title ?? '')
  const [technologyId, setTechnologyId] = useState(
    question?.technologyId ?? props.technologies[0]?.id ?? '',
  )
  const [topicId, setTopicId] = useState(question?.topicId ?? '')
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>(
    question?.difficulty ?? 'MEDIUM',
  )
  const [selectedTags, setSelectedTags] = useState<Tag[]>(() => {
    if (!question) return []
    return question.tagIds.flatMap((id) => {
      const tag = props.tags.find((item) => item.id === id)
      return tag ? [tag] : []
    })
  })
  const [includeAnswer, setIncludeAnswer] = useState(false)
  const [answer, setAnswer] = useState<QuestionAnswerInput>({
    content: '',
    format: 'MARKDOWN',
  })
  const [validationMessage, setValidationMessage] = useState<string>()
  const visibleTopics = props.topics.filter(
    (topic) => topic.technologyId === technologyId,
  )
  const missingTagCount = question
    ? question.tagIds.length - selectedTags.length
    : 0

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationMessage(undefined)

    if (props.mode === 'create') {
      const result = CreateQuestionInputSchema.safeParse({
        title,
        technologyId,
        topicId,
        difficulty,
        tagNames: selectedTags.map((tag) => tag.name),
        ...(includeAnswer ? { answer } : {}),
      })
      if (!result.success) {
        setValidationMessage(
          result.error.issues[0]?.message ?? 'Check the question fields.',
        )
        return
      }
      props.onSubmit(result.data)
      return
    }

    const result = UpdateQuestionInputSchema.safeParse({
      title,
      technologyId,
      topicId,
      difficulty,
      tagNames: selectedTags.map((tag) => tag.name),
    })
    if (!result.success) {
      setValidationMessage(
        result.error.issues[0]?.message ?? 'Check the question fields.',
      )
      return
    }
    props.onSubmit(result.data)
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle>
          {props.mode === 'create' ? 'Question details' : 'Edit question'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-5" onSubmit={submit}>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="question-title">
              Question title
            </label>
            <input
              autoFocus
              className="border-border focus-visible:ring-primary bg-card rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
              id="question-title"
              onChange={(event) => setTitle(event.target.value)}
              required
              value={title}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <label
                className="text-sm font-medium"
                htmlFor="question-technology"
              >
                Technology
              </label>
              <select
                className="border-border focus-visible:ring-primary bg-card rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
                id="question-technology"
                onChange={(event) => {
                  setTechnologyId(event.target.value)
                  setTopicId('')
                }}
                required
                value={technologyId}
              >
                <option value="">Select a technology</option>
                {props.technologies.map((technology) => (
                  <option key={technology.id} value={technology.id}>
                    {technology.name}
                    {technology.isActive ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
              {technologyId && visibleTopics.length === 0 && (
                <p className="text-muted-foreground text-xs">
                  This technology has no topics yet. Add one from the{' '}
                  <Link
                    className="text-primary underline underline-offset-2"
                    to="/topics"
                  >
                    Topics page
                  </Link>
                  .
                </p>
              )}
            </div>

            <div className="grid gap-1.5">
              <label className="text-sm font-medium" htmlFor="question-topic">
                Topic
              </label>
              <select
                className="border-border focus-visible:ring-primary bg-card rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
                disabled={!technologyId}
                id="question-topic"
                onChange={(event) => setTopicId(event.target.value)}
                required
                value={topicId}
              >
                <option value="">Select a topic</option>
                {visibleTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name}
                    {topic.isActive ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-1.5 sm:max-w-xs">
            <label
              className="text-sm font-medium"
              htmlFor="question-difficulty"
            >
              Difficulty
            </label>
            <select
              className="border-border focus-visible:ring-primary bg-card rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
              id="question-difficulty"
              onChange={(event) =>
                setDifficulty(
                  QuestionDifficultySchema.parse(event.target.value),
                )
              }
              required
              value={difficulty}
            >
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </div>

          <TagsInput
            label="Custom tags"
            onChange={setSelectedTags}
            placeholder="Search or create a tag"
            value={selectedTags}
          />

          {missingTagCount > 0 && (
            <p className="text-destructive text-sm" role="alert">
              {missingTagCount} existing tag
              {missingTagCount === 1 ? ' is' : 's are'} unavailable. Reload the
              page before saving to avoid losing question tags.
            </p>
          )}

          {props.mode === 'create' && (
            <div className="border-border grid gap-3 border-t pt-4">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  checked={includeAnswer}
                  onChange={(event) => setIncludeAnswer(event.target.checked)}
                  type="checkbox"
                />
                Add an answer now
                <span className="text-muted-foreground font-normal">
                  (optional)
                </span>
              </label>
              {includeAnswer && (
                <AnswerEditor onChange={setAnswer} value={answer} />
              )}
            </div>
          )}

          {validationMessage && (
            <p className="text-destructive text-sm" role="alert">
              {validationMessage}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={
                props.isPending ||
                missingTagCount > 0 ||
                props.technologies.length === 0
              }
              type="submit"
            >
              {props.isPending
                ? 'Saving…'
                : props.mode === 'create'
                  ? 'Create question'
                  : 'Save changes'}
            </Button>
            <Button
              disabled={props.isPending}
              onClick={props.onCancel}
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
