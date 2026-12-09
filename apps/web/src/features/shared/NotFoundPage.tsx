import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/states/EmptyState'
import { Card, CardContent } from '@/components/ui/card'

export function NotFoundPage() {
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="404"
        title="This page isn't here"
        description="The link may be out of date, or the page may have moved."
      />
      <Card>
        <CardContent className="placeholder-card-content">
          <EmptyState
            title="Let's get you back on track"
            description="Head back to your dashboard to find your way around."
            action={
              <Link className="placeholder-link" to="/dashboard">
                Return to dashboard
              </Link>
            }
          />
        </CardContent>
      </Card>
    </div>
  )
}
