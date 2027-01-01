import type { QuestionAnswer } from '@developer-prep/shared'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { EmptyState } from '@/components/states/EmptyState'
import './answer-content.css'

interface AnswerContentProps {
  answer?: QuestionAnswer
}

function AnswerAid({
  title,
  content,
}: {
  title: string
  content?: string | undefined
}) {
  if (!content?.trim()) return null

  return (
    <section className="grid gap-2">
      <h3 className="font-semibold">{title}</h3>
      <div className="markdown-answer">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      </div>
    </section>
  )
}

export function AnswerContent({ answer }: AnswerContentProps) {
  const hasAnswerContent = Boolean(answer?.content.length)
  const hasShortAnswer = Boolean(answer?.shortAnswer?.trim())

  if (!answer || (!hasAnswerContent && !hasShortAnswer)) {
    return (
      <EmptyState
        description="There is no saved answer content for this question yet."
        title="Answer not available"
      />
    )
  }

  return (
    <div className="grid gap-5">
      {hasAnswerContent &&
        (answer.format === 'PLAIN_TEXT' ? (
          <div className="answer-plain-text" data-testid="plain-text-answer">
            {answer.content}
          </div>
        ) : (
          <div className="markdown-answer" data-testid="markdown-answer">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {answer.content}
            </ReactMarkdown>
          </div>
        ))}
      <AnswerAid content={answer.shortAnswer} title="Short answer" />
    </div>
  )
}
