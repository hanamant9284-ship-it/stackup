import type {
  QuestionDifficulty,
  QuestionListItem,
} from '@developer-prep/shared'
import { ArrowRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface QuestionCardProps {
  question: QuestionListItem
  technologyName: string
  topicName: string
  tagNames: string[]
  hideDetails?: boolean
  detailsPath?: string
}

const difficultyStyles: Record<QuestionDifficulty, string> = {
  EASY: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  MEDIUM: 'border-amber-200 bg-amber-50 text-amber-700',
  HARD: 'border-rose-200 bg-rose-50 text-rose-700',
}

export function QuestionCard({
  question,
  technologyName,
  topicName,
  tagNames,
  hideDetails = false,
  detailsPath,
}: QuestionCardProps) {
  const location = useLocation()

  return (
    <Card>
      <CardContent className="grid gap-3 p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <h2 className="text-foreground min-w-0 text-base leading-6 font-semibold">
            {question.title}
          </h2>
          <Badge
            className={
              question.hasAnswer
                ? 'w-fit border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'w-fit border-amber-200 bg-amber-50 text-amber-700'
            }
          >
            {question.hasAnswer ? 'Answered' : 'Pending'}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge className="border-primary/15 bg-secondary text-secondary-foreground">
            {technologyName}
          </Badge>
          <span className="text-muted-foreground text-sm">{topicName}</span>
          <Badge className={difficultyStyles[question.difficulty]}>
            {question.difficulty}
          </Badge>
        </div>

        {tagNames.length > 0 && (
          <ul aria-label="Custom tags" className="flex flex-wrap gap-1.5">
            {tagNames.map((tagName, index) => (
              <li key={`${tagName}-${index}`}>
                <Badge className="border-border bg-muted text-muted-foreground">
                  {tagName}
                </Badge>
              </li>
            ))}
          </ul>
        )}
        {!hideDetails && (
          <Link
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'w-fit justify-self-end',
            )}
            to={{
              pathname: detailsPath ?? `/questions/${question.id}`,
              search: location.search,
            }}
          >
            View details
            <ArrowRight aria-hidden="true" size={15} />
          </Link>
        )}
      </CardContent>
    </Card>
  )
}
