// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ThemeProvider } from './ThemeProvider'
import { useTheme } from './theme-context'

function ThemeControls() {
  const { theme, toggleTheme } = useTheme()

  return (
    <button onClick={toggleTheme} type="button">
      {theme}
    </button>
  )
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    document.documentElement.style.colorScheme = ''
  })

  afterEach(() => {
    cleanup()
  })

  it('toggles and persists the selected theme', async () => {
    const user = userEvent.setup()
    const { unmount } = render(
      <ThemeProvider>
        <ThemeControls />
      </ThemeProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'light' }))
    expect(screen.getByRole('button', { name: 'dark' })).toBeTruthy()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('developer-prep-theme')).toBe('dark')

    unmount()
    render(
      <ThemeProvider>
        <ThemeControls />
      </ThemeProvider>,
    )
    expect(screen.getByRole('button', { name: 'dark' })).toBeTruthy()
  })
})
