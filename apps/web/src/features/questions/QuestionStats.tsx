import { BookOpen, Check, Clock3 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import type { QuestionStatistics } from './question-api'

interface QuestionStatsProps {
  statistics: QuestionStatistics
}

export function QuestionStats({ statistics }: QuestionStatsProps) {
  const items = [
    {
      label: 'Total questions',
      note: 'Active in your question bank',
      value: statistics.totalQuestions,
      icon: BookOpen,
      color: 'violet',
    },
    {
      label: 'Answered questions',
      note: 'With an answer saved',
      value: statistics.answeredQuestions,
      icon: Check,
      color: 'mint',
    },
    {
      label: 'Pending questions',
      note: 'Still waiting for an answer',
      value: statistics.pendingQuestions,
      icon: Clock3,
      color: 'blue',
    },
  ] as const

  return (
    <section className="stats-grid" aria-label="Question statistics">
      {items.map(({ label, note, value, icon: Icon, color }) => (
        <Card className="stat-card" key={label}>
          <CardContent className="stat-content">
            <span className={`stat-icon stat-icon-${color}`}>
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="stat-placeholder">{value}</span>
            <span className="stat-label">{label}</span>
            <span className="stat-note">{note}</span>
          </CardContent>
        </Card>
      ))}
    </section>
  )
}
