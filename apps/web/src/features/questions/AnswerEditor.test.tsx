// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnswerEditor } from './AnswerEditor'

afterEach(() => {
  cleanup()
})

describe('AnswerEditor', () => {
  it('preserves Markdown source while switching between edit and preview', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const source = '# Closures\n\nA **closure** captures scope.'
    render(
      <AnswerEditor
        onChange={onChange}
        value={{ content: source, format: 'MARKDOWN' }}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Preview' }))
    expect(screen.getByRole('heading', { name: 'Closures' })).toBeTruthy()
    expect(screen.getByTestId('markdown-answer').textContent).toContain(
      'A closure captures scope.',
    )
    await user.click(screen.getByRole('button', { name: 'Write' }))
    expect(screen.getByLabelText('Answer content')).toHaveProperty(
      'value',
      source,
    )
    expect(onChange).not.toHaveBeenCalled()
  })

  it('saves an empty plain-text answer without changing its format', async () => {
    const onSave = vi.fn()
    render(
      <AnswerEditor
        onChange={vi.fn()}
        onSave={onSave}
        value={{ content: '', format: 'PLAIN_TEXT' }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Save answer' }))
    expect(onSave).toHaveBeenCalledWith({
      content: '',
      format: 'PLAIN_TEXT',
    })
  })
})
