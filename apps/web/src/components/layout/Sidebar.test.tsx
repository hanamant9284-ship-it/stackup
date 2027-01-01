// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Sidebar } from './Sidebar'

afterEach(() => {
  cleanup()
})

describe('Sidebar', () => {
  it('highlights the question bank while viewing a question detail', () => {
    render(
      <MemoryRouter initialEntries={['/questions/665000000000000000000001']}>
        <Sidebar />
      </MemoryRouter>,
    )

    const questionBankLink = screen.getByRole('link', { name: 'Question bank' })
    expect(questionBankLink.classList.contains('sidebar-link-active')).toBe(
      true,
    )
    expect(questionBankLink.getAttribute('aria-current')).toBe('page')
    expect(
      screen
        .getByRole('link', { name: 'Practice' })
        .classList.contains('sidebar-link-active'),
    ).toBe(false)
  })

  it('highlights practice while viewing a practice session', () => {
    render(
      <MemoryRouter initialEntries={['/practice/665000000000000000000001']}>
        <Sidebar />
      </MemoryRouter>,
    )

    const practiceLink = screen.getByRole('link', { name: 'Practice' })
    expect(practiceLink.classList.contains('sidebar-link-active')).toBe(true)
    expect(practiceLink.getAttribute('aria-current')).toBe('page')
  })

  it('highlights metrics while on the metrics page', () => {
    render(
      <MemoryRouter initialEntries={['/metrics']}>
        <Sidebar />
      </MemoryRouter>,
    )

    const metricsLink = screen.getByRole('link', { name: 'Metrics' })
    expect(metricsLink.classList.contains('sidebar-link-active')).toBe(true)
    expect(metricsLink.getAttribute('aria-current')).toBe('page')
  })
})
