import { cn } from '../../lib/utils'

interface ScoreRingProps {
  score: number
  size?: number
  strokeWidth?: number
  caption?: string
  className?: string
}

function scoreColor(score: number): string {
  if (score >= 70) return '#34C759'
  if (score >= 40) return '#D97706'
  return '#E5484D'
}

/** Circular 0-100 match-score indicator. Indicative only — not a hiring decision. */
export function ScoreRing({ score, size = 120, strokeWidth = 10, caption = 'match score', className }: ScoreRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, score))
  const offset = circumference - (clamped / 100) * circumference
  const color = scoreColor(clamped)

  return (
    <div className={cn('relative inline-flex shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`Match score ${clamped} of 100`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E5E5EA"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 600ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-semibold tabular-nums text-foreground" style={{ fontSize: size / 3.4 }}>
          {clamped}
        </span>
        <span className="text-[10px] uppercase tracking-wide text-muted">{caption}</span>
      </div>
    </div>
  )
}