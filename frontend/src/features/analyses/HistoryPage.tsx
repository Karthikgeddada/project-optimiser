import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useAnalyses } from '../../hooks/useQueries'
import { Badge } from '../../components/ui/badge'
import { Card } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews'
import { formatDateTime } from '../../lib/utils'

const STATUS_FILTERS = ['all', 'completed', 'processing', 'failed', 'cancelled'] as const
type StatusFilter = (typeof STATUS_FILTERS)[number]

const STATUS_LABELS: Record<StatusFilter, string> = {
  all: 'All',
  completed: 'Completed',
  processing: 'Processing',
  failed: 'Failed',
  cancelled: 'Cancelled'
}

const PAGE_SIZE = 10

export default function HistoryPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [page, setPage] = useState(1)

  const { data, isPending, isError, error, refetch, isFetching } = useAnalyses({
    search: search.trim() || undefined,
    status: status === 'all' ? undefined : status,
    page,
    pageSize: PAGE_SIZE
  })

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Analysis history</h1>
        <p className="mt-0.5 text-sm text-muted">
          Every resume scan, with its outcome and report.
        </p>
      </div>

      {/* Search & filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            placeholder="Search by candidate, job or company"
            className="pl-9"
            aria-label="Search analyses"
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter analyses by status">
          {STATUS_FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setStatus(option)
                setPage(1)
              }}
              className={
                option === status
                  ? 'rounded-[10px] bg-primary-600 px-3 py-1.5 text-sm font-medium text-white'
                  : 'rounded-[10px] border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:text-foreground'
              }
            >
              {STATUS_LABELS[option]}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {isPending ? (
        <LoadingState label="Loading history…" />
      ) : isError ? (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No analyses found"
          description={
            search.trim() || status !== 'all'
              ? 'Try adjusting your search or filters.'
              : 'Run your first analysis to see it here.'
          }
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {data.items.map((analysis) => (
              <li key={analysis.id}>
                <Link
                  to={`/analyses/${analysis.id}`}
                  className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-primary-50/40 sm:px-6"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {analysis.candidateName}
                      <span className="font-normal text-muted"> · {analysis.jobTitle}</span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {analysis.resumeFileName} · {formatDateTime(analysis.createdAt)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      analysis.status === 'completed'
                        ? 'success'
                        : analysis.status === 'processing'
                          ? 'warning'
                          : analysis.status === 'failed'
                            ? 'destructive'
                            : 'neutral'
                    }
                  >
                    {analysis.status}
                  </Badge>
                  {analysis.status === 'completed' && analysis.result ? (
                    <span className="hidden text-sm font-medium tabular-nums text-foreground sm:block">
                      {analysis.result.overallScore} match
                    </span>
                  ) : null}
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-line px-4 py-3 sm:px-6">
            <p className="text-xs text-muted">
              Page {data.page} of {totalPages} · {data.total} total · demo data
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="flex h-8 items-center gap-1 rounded-[10px] border border-line bg-surface px-3 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages || isFetching}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                className="flex h-8 items-center gap-1 rounded-[10px] border border-line bg-surface px-3 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}