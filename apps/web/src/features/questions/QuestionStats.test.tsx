import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { QuestionStats } from './QuestionStats'

describe('QuestionStats', () => {
  it('renders the total, answered, and pending counts', () => {
    const markup = renderToStaticMarkup(
      <QuestionStats
        statistics={{
          totalQuestions: 12,
          answeredQuestions: 7,
          pendingQuestions: 5,
        }}
      />,
    )

    expect(markup).toContain('Total questions')
    expect(markup).toContain('Answered questions')
    expect(markup).toContain('Pending questions')
    expect(markup).toContain('12')
    expect(markup).toContain('7')
    expect(markup).toContain('5')
  })
})
