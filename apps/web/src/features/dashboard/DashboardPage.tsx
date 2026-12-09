import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Mic2,
  Sparkles,
  Target,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/layout/PageHeader'
import { cn } from '@/lib/utils'

const overviewItems = [
  {
    label: 'Questions saved',
    note: 'Your interview library',
    icon: BookOpen,
    color: 'violet',
  },
  {
    label: 'Practice sessions',
    note: 'Time spent getting sharper',
    icon: Mic2,
    color: 'blue',
  },
  {
    label: 'Confidence',
    note: 'Your self-rated progress',
    icon: Target,
    color: 'mint',
  },
] as const

const prepSteps = [
  'Add technologies you are preparing for',
  'Collect questions worth revisiting',
  'Practice explaining your answers',
]

export function DashboardPage() {
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="YOUR WORKSPACE"
        title="A little practice goes a long way."
        description="Build a steady rhythm and make your next interview feel familiar."
      />

      <section className="welcome-panel" aria-labelledby="welcome-title">
        <div className="welcome-content">
          <Badge className="welcome-badge">
            <Sparkles size={13} aria-hidden="true" />
            YOUR PREP, IN ONE PLACE
          </Badge>
          <h2 id="welcome-title">
            Show up ready for the questions that matter.
          </h2>
          <p>
            Save the concepts you want to master, then come back to practice
            them on your terms.
          </p>
          <div className="welcome-actions">
            <Link
              className={cn(buttonVariants(), 'welcome-primary-action')}
              to="/questions"
            >
              Explore your question bank
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
            <Link className="welcome-secondary-action" to="/practice">
              <Mic2 size={16} aria-hidden="true" />
              Practice out loud
            </Link>
          </div>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="orbit orbit-three" />
          <div className="orbit-core">
            <Sparkles size={29} strokeWidth={1.5} />
          </div>
          <div className="orbit-chip orbit-chip-top">
            <Check size={14} />
            <span>One step at a time</span>
          </div>
          <div className="orbit-chip orbit-chip-bottom">
            <span className="chip-dot" />
            <span>Keep your momentum</span>
          </div>
        </div>
      </section>

      <div className="section-heading">
        <div>
          <p className="section-eyebrow">OVERVIEW</p>
          <h2>Your progress, at a glance</h2>
        </div>
        <span className="data-note">
          Progress tracking is not connected yet
        </span>
      </div>

      <section className="stats-grid" aria-label="Preparation overview">
        {overviewItems.map(({ label, note, icon: Icon, color }) => (
          <Card className="stat-card" key={label}>
            <CardContent className="stat-content">
              <span className={`stat-icon stat-icon-${color}`}>
                <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="stat-placeholder" aria-label="No data yet">
                —
              </span>
              <span className="stat-label">{label}</span>
              <span className="stat-note">{note}</span>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="dashboard-bottom">
        <Card className="next-steps-card">
          <CardHeader className="section-card-header">
            <div>
              <p className="section-eyebrow">A GOOD PLACE TO BEGIN</p>
              <CardTitle className="section-card-title">
                Build your prep routine
              </CardTitle>
            </div>
            <span className="soft-icon">
              <CircleHelp size={18} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="steps-content">
            <p className="steps-intro">
              Your workspace is ready. Here are a few ways to make it yours.
            </p>
            <ul className="prep-steps">
              {prepSteps.map((step, index) => (
                <li className="prep-step" key={step}>
                  <span className="step-number">0{index + 1}</span>
                  <span>{step}</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </li>
              ))}
            </ul>
            <Link className="text-link" to="/questions">
              Open question bank
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card className="focus-card">
          <CardHeader className="section-card-header">
            <div>
              <p className="section-eyebrow">YOUR NEXT SESSION</p>
              <CardTitle className="section-card-title">
                Ready when you are
              </CardTitle>
            </div>
            <span className="soft-icon soft-icon-mint">
              <Mic2 size={18} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="focus-content">
            <div className="focus-illustration" aria-hidden="true">
              <div className="focus-wave wave-one" />
              <div className="focus-wave wave-two" />
              <div className="focus-wave wave-three" />
              <span className="focus-mic">
                <Mic2 size={24} strokeWidth={1.6} />
              </span>
            </div>
            <p className="focus-copy">
              Take a question, talk through what you know, and build confidence
              one answer at a time.
            </p>
            <Link
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'focus-button',
              )}
              to="/practice"
            >
              Go to practice
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
