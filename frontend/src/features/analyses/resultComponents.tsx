import type { ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { CheckCircle2, CircleDashed, GitBranch, type LucideIcon } from 'lucide-react'
import type { ScoreBreakdown, SkillMatch } from '../../types'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Progress } from '../../components/ui/progress'

/** Small labelled card used across the results page. */
export function SectionCard({
  title,
  icon: Icon,
  children,
  className
}: {
  title: string
  icon: LucideIcon
  children: ReactNode
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary-600" aria-hidden />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

const SKILL_STATUS_STYLES: Record<
  SkillMatch['status'],
  { icon: typeof CheckCircle2; pill: string; label: string }
> = {
  demonstrated: {
    icon: CheckCircle2,
    pill: 'border-transparent bg-emerald-50 text-emerald-800',
    label: 'demonstrated in resume'
  },
  related: {
    icon: GitBranch,
    pill: 'border-transparent bg-amber-50 text-amber-800',
    label: 'related experience only'
  },
  not_demonstrated: {
    icon: CircleDashed,
    pill: 'border-transparent bg-neutral-100 text-neutral-600',
    label: 'no evidence found'
  }
}

export function SkillLegend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
      {(['demonstrated', 'related', 'not_demonstrated'] as const).map((status) => {
        const style = SKILL_STATUS_STYLES[status]
        const Icon = style.icon
        return (
          <span key={status} className="inline-flex items-center gap-1.5">
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {style.label}
          </span>
        )
      })}
      <span className="text-muted/80">
        “No evidence found” describes the resume, not the person — it never proves a skill is missing.
      </span>
    </div>
  )
}

/** One skill pill with its evidence status and supporting detail. */
export function SkillTag({ match }: { match: SkillMatch }) {
  const style = SKILL_STATUS_STYLES[match.status]
  const Icon = style.icon
  return (
    <li className={`flex items-start gap-2.5 rounded-[10px] border border-transparent px-3 py-2.5 ${style.pill}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="text-sm font-medium">{match.skill}</p>
        <p className="mt-0.5 text-xs opacity-80">
          {match.evidence ?? 'No supporting evidence found in the resume.'}
          {match.required ? '' : ' · preferred skill'}
        </p>
      </div>
    </li>
  )
}

/** Horizontal Recharts bar chart of the category score breakdown. */
export function ScoreBreakdownChart({ breakdown }: { breakdown: ScoreBreakdown }) {
  const data = [
    { category: 'Required skills', score: breakdown.requiredSkills },
    { category: 'Preferred skills', score: breakdown.preferredSkills },
    { category: 'Relevant experience', score: breakdown.relevantExperience },
    { category: 'Project relevance', score: breakdown.projectRelevance },
    { category: 'Education', score: breakdown.education }
  ]

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 36, bottom: 4, left: 8 }}>
          <CartesianGrid horizontal={false} stroke="#E5E5EA" />
          <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12, fill: '#6E6E73' }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="category"
            width={130}
            tick={{ fontSize: 12, fill: '#1D1D1F' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: '#EBF5FF' }}
            contentStyle={{
              borderRadius: 10,
              border: '1px solid #E5E5EA',
              fontSize: 12
            }}
          />
          <Bar dataKey="score" fill="#0066CC" radius={[0, 6, 6, 0]} barSize={18}>
            <LabelList
              dataKey="score"
              position="right"
              style={{ fontSize: 11, fill: '#6E6E73' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Compact category bar used on the comparison page. */
export function CategoryBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <Progress value={value} className="h-1.5 min-w-[64px]" />
      <span className="text-xs tabular-nums text-muted">{value}%</span>
      <span className="sr-only">{label}</span>
    </div>
  )
}