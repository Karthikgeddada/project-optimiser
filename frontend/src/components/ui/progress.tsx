import * as React from 'react'
import { cn } from '../../lib/utils'

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 0-100. */
  value: number
  indicatorClassName?: string
}

/** Accessible progress bar in the shadcn/ui spirit (custom implementation). */
const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value, indicatorClassName, ...props }, ref) => {
    const clamped = Math.max(0, Math.min(100, value))
    return (
      <div
        ref={ref}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className={cn('h-2 w-full overflow-hidden rounded-full bg-primary-100', className)}
        {...props}
      >
        <div
          className={cn('h-full rounded-full bg-primary-600 transition-all duration-500', indicatorClassName)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    )
  }
)
Progress.displayName = 'Progress'

export { Progress }