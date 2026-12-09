import { AlertCircle } from 'lucide-react'
import type { ReactNode } from 'react'

interface ErrorStateProps {
  title?: string
  message: string
  action?: ReactNode
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  action,
}: ErrorStateProps) {
  return (
    <div className="state-card state-card-error" role="alert">
      <span className="state-icon state-icon-error">
        <AlertCircle size={20} aria-hidden="true" />
      </span>
      <div className="state-copy">
        <h2>{title}</h2>
        <p>{message}</p>
      </div>
      {action && <div className="state-action">{action}</div>}
    </div>
  )
}
