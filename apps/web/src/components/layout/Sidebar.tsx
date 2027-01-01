import {
  BarChart3,
  BookOpen,
  Boxes,
  FileUp,
  LayoutDashboard,
  Layers,
  Mic2,
  Sparkles,
  Tags,
  type LucideIcon,
} from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  getPrivatePassword,
  setPrivatePassword,
} from '@/features/questions/private-password'

interface NavigationItem {
  label: string
  to: string
  icon: LucideIcon
  end?: boolean
}

const navigationItems: NavigationItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Technologies', to: '/technologies', icon: Boxes },
  { label: 'Topics', to: '/topics', icon: Layers },
  { label: 'Tags', to: '/tags', icon: Tags },
  { label: 'Question bank', to: '/questions', icon: BookOpen },
  { label: 'Import Center', to: '/import', icon: FileUp },
  { label: 'Practice', to: '/practice', icon: Mic2 },
  { label: 'Metrics', to: '/metrics', icon: BarChart3 },
]

export function Sidebar() {
  const navigate = useNavigate()

  function openPrivate() {
    let password = getPrivatePassword()
    if (!password) {
      password = window.prompt('Enter the private questions password') ?? ''
    }
    if (password) {
      setPrivatePassword(password)
      navigate('/private')
    }
  }

  return (
    <aside className="sidebar">
      <NavLink
        className="brand"
        to="/dashboard"
        aria-label="Developer Prep home"
      >
        <span className="brand-mark">
          <Sparkles size={19} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span className="brand-name">
          Developer<span>Prep</span>
        </span>
      </NavLink>

      <div className="sidebar-section-label">Workspace</div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {navigationItems.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            className={({ isActive }) =>
              isActive ? 'sidebar-link sidebar-link-active' : 'sidebar-link'
            }
            to={to}
          >
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
        <button
          aria-label="Open private questions"
          className="private-sidebar-trigger"
          onClick={openPrivate}
          type="button"
        />
      </nav>

      <div className="sidebar-note">
        <div className="sidebar-note-icon">
          <Sparkles size={16} aria-hidden="true" />
        </div>
        <p className="sidebar-note-title">Small steps, sharp answers.</p>
        <p className="sidebar-note-copy">
          Your interview prep, gathered in one calm place.
        </p>
      </div>

      <div className="sidebar-footer">
        <span className="footer-avatar" aria-hidden="true">
          DP
        </span>
        <div>
          <p className="footer-name">My workspace</p>
          <p className="footer-caption">Personal plan</p>
        </div>
      </div>
    </aside>
  )
}
