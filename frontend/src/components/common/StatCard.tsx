import type { LucideIcon } from 'lucide-react'
import { Card, CardContent } from '../ui/card'
import { cn } from '../../lib/utils'

interface StatCardProps {
  icon: LucideIcon
  label: string
  value: string | number
  sub?: string
  className?: string
}

export function StatCard({ icon: Icon, label, value, sub, className }: StatCardProps) {
  return (
    <Card className={cn('transition-shadow hover:shadow-card-hover', className)}>
      <CardContent className="flex items-start gap-4 p-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-primary-50">
          <Icon className="h-5 w-5 text-primary-600" aria-hidden />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-muted">{label}</p>
          <p className="mt-1 truncate text-2xl font-semibold tabular-nums text-foreground">{value}</p>
          {sub ? <p className="mt-0.5 text-xs text-muted">{sub}</p> : null}
        </div>
      </CardContent>
    </Card>
  )
}