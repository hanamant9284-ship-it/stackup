import type { QuestionAnswer } from '@developer-prep/shared'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { EmptyState } from '@/components/states/EmptyState'
import './answer-content.css'

interface AnswerContentProps {
  answer?: QuestionAnswer
}

export function AnswerContent({ answer }: AnswerContentProps) {
  if (!answer || answer.content.length === 0) {
    return (
      <EmptyState
        description="There is no saved answer content for this question yet."
        title="Answer not available"
      />
    )
  }

  if (answer.format === 'PLAIN_TEXT') {
    return (
      <div className="answer-plain-text" data-testid="plain-text-answer">
        {answer.content}
      </div>
    )
  }

  return (
    <div className="markdown-answer" data-testid="markdown-answer">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {answer.content}
      </ReactMarkdown>
    </div>
  )
}
