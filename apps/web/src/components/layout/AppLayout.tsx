import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'

export function AppLayout() {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-context">
            <span className="status-dot" aria-hidden="true" />
            <span>Personal workspace</span>
          </div>
          <div className="topbar-profile" aria-label="Developer Prep profile">
            <span className="profile-avatar" aria-hidden="true">
              DP
            </span>
            <span className="profile-label">My prep space</span>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
