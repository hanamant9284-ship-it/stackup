// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { MongoObjectIdSchema, QuestionSchema } from '@developer-prep/shared'
import { QuestionForm } from './QuestionForm'

const technologyId = MongoObjectIdSchema.parse('665000000000000000000001')
const anotherTechnologyId = MongoObjectIdSchema.parse(
  '665000000000000000000002',
)
const topicId = MongoObjectIdSchema.parse('665000000000000000000003')
const anotherTopicId = MongoObjectIdSchema.parse('665000000000000000000004')
const timestamp = '2026-12-10T00:00:00.000Z'
const technologies = [
  {
    id: technologyId,
    name: 'JavaScript',
    slug: 'javascript',
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: anotherTechnologyId,
    name: 'Node.js',
    slug: 'node-js',
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
]
const topics = [
  {
    id: topicId,
    technologyId,
    name: 'Closures',
    slug: 'closures',
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: anotherTopicId,
    technologyId: anotherTechnologyId,
    name: 'Streams',
    slug: 'streams',
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
]

function renderQuestionForm(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
})

describe('QuestionForm', () => {
  it('creates a question with optional answer content and validated fields', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    renderQuestionForm(
      <QuestionForm
        isPending={false}
        mode="create"
        onCancel={vi.fn()}
        onSubmit={onSubmit}
        tags={[]}
        technologies={technologies}
        topics={topics}
      />,
    )

    await user.type(screen.getByLabelText('Question title'), 'Event loop')
    await user.selectOptions(screen.getByLabelText('Technology'), technologyId)
    await user.selectOptions(screen.getByLabelText('Topic'), topicId)
    await user.selectOptions(screen.getByLabelText('Difficulty'), 'HARD')
    await user.click(
      screen.getByRole('checkbox', { name: /Add an answer now/ }),
    )
    await user.type(
      screen.getByLabelText('Answer content'),
      'Tasks are processed in event-loop phases.',
    )
    await user.click(screen.getByRole('button', { name: 'Create question' }))

    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Event loop',
      technologyId,
      topicId,
      difficulty: 'HARD',
      tagNames: [],
      answer: {
        content: 'Tasks are processed in event-loop phases.',
        format: 'MARKDOWN',
      },
    })
  })

  it('allows creation without an answer and clears topic when technology changes', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    renderQuestionForm(
      <QuestionForm
        isPending={false}
        mode="create"
        onCancel={vi.fn()}
        onSubmit={onSubmit}
        tags={[]}
        technologies={technologies}
        topics={topics}
      />,
    )

    await user.type(screen.getByLabelText('Question title'), 'Node streams')
    await user.selectOptions(screen.getByLabelText('Technology'), technologyId)
    await user.selectOptions(screen.getByLabelText('Topic'), topicId)
    await user.selectOptions(
      screen.getByLabelText('Technology'),
      anotherTechnologyId,
    )
    expect(screen.getByLabelText('Topic')).toHaveProperty('value', '')
    expect(screen.getByRole('option', { name: 'Streams' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Closures' })).toBeNull()

    await user.selectOptions(screen.getByLabelText('Topic'), anotherTopicId)
    await user.click(screen.getByRole('button', { name: 'Create question' }))
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Node streams',
      technologyId: anotherTechnologyId,
      topicId: anotherTopicId,
      difficulty: 'MEDIUM',
      tagNames: [],
    })
  })

  it('prefills existing values when editing', () => {
    const question = QuestionSchema.parse({
      id: '665000000000000000000005',
      title: 'Explain closures',
      technologyId,
      topicId,
      difficulty: 'EASY',
      tagIds: [],
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    renderQuestionForm(
      <QuestionForm
        isPending={false}
        mode="edit"
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
        question={question}
        tags={[]}
        technologies={technologies}
        topics={topics}
      />,
    )

    expect(screen.getByLabelText('Question title')).toHaveProperty(
      'value',
      'Explain closures',
    )
    expect(screen.getByLabelText('Technology')).toHaveProperty(
      'value',
      technologyId,
    )
    expect(screen.getByLabelText('Topic')).toHaveProperty('value', topicId)
    expect(screen.getByLabelText('Difficulty')).toHaveProperty('value', 'EASY')
  })
})
