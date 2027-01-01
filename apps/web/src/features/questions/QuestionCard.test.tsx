import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QuestionListItemSchema } from '@developer-prep/shared'
import { QuestionCard } from './QuestionCard'

const baseQuestion = QuestionListItemSchema.parse({
  id: '665000000000000000000001',
  title: 'Explain closures',
  technologyId: '665000000000000000000002',
  topicId: '665000000000000000000003',
  difficulty: 'MEDIUM',
  tagIds: ['665000000000000000000004'],
  status: 'ACTIVE',
  hasAnswer: false,
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
})

describe('QuestionCard', () => {
  it('renders the question metadata, tags, and answered status', () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <QuestionCard
          question={QuestionListItemSchema.parse({
            ...baseQuestion,
            hasAnswer: true,
          })}
          technologyName="JavaScript"
          topicName="Closures"
          tagNames={['Internals']}
        />
      </MemoryRouter>,
    )

    expect(markup).toContain('Explain closures')
    expect(markup).toContain('JavaScript')
    expect(markup).toContain('Closures')
    expect(markup).toContain('MEDIUM')
    expect(markup).toContain('Internals')
    expect(markup).toContain('Answered')
  })

  it('shows pending status and omits the tag list when no tags exist', () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <QuestionCard
          question={QuestionListItemSchema.parse({
            ...baseQuestion,
            tagIds: [],
          })}
          technologyName="JavaScript"
          topicName="Closures"
          tagNames={[]}
        />
      </MemoryRouter>,
    )

    expect(markup).toContain('Pending')
    expect(markup).not.toContain('Custom tags')
    expect(markup).toContain('View details')
  })

  it('preserves the question list query when opening question details', () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/questions?difficulty=MEDIUM']}>
        <QuestionCard
          question={baseQuestion}
          technologyName="JavaScript"
          topicName="Closures"
          tagNames={[]}
        />
      </MemoryRouter>,
    )

    expect(markup).toContain(
      `href="/questions/${baseQuestion.id}?difficulty=MEDIUM"`,
    )
  })
})
