import { Outlet } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/app/theme-context'
import { Sidebar } from './Sidebar'

export function AppLayout() {
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-context">
            <span className="status-dot" aria-hidden="true" />
            <span>Personal workspace</span>
          </div>
          <div className="topbar-actions">
            <Button
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              onClick={toggleTheme}
              size="icon"
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              variant="ghost"
            >
              {theme === 'light' ? (
                <Moon aria-hidden="true" size={18} />
              ) : (
                <Sun aria-hidden="true" size={18} />
              )}
            </Button>
            <div className="topbar-profile" aria-label="Developer Prep profile">
              <span className="profile-avatar" aria-hidden="true">
                DP
              </span>
              <span className="profile-label">My prep space</span>
            </div>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
