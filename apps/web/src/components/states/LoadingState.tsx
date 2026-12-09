import { LoaderCircle } from 'lucide-react'

interface LoadingStateProps {
  label?: string
}

export function LoadingState({ label = 'Loading' }: LoadingStateProps) {
  return (
    <div className="state-card" role="status" aria-live="polite">
      <LoaderCircle className="state-spinner" size={22} aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
