import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Search } from 'lucide-react'
import { useJobs } from '../../hooks/useQueries'
import { Badge } from '../../components/ui/badge'
import { Card } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews'
import { formatDateTime } from '../../lib/utils'

const STATUS_FILTERS = ['all', 'active', 'archived'] as const
type StatusFilter = (typeof STATUS_FILTERS)[number]

export default function JobsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const { data, isPending, isError, error, refetch } = useJobs(
    status === 'all' ? {} : { status }
  )

  const term = search.trim().toLowerCase()
  const filtered = (data ?? []).filter(
    (job) =>
      term === '' ||
      job.title.toLowerCase().includes(term) ||
      job.company.toLowerCase().includes(term)
  )

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Jobs</h1>
        <p className="mt-0.5 text-sm text-muted">
          Job descriptions uploaded to Project Optimiser.
        </p>
      </div>

      {/* Search & filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by title or company"
            className="pl-9"
            aria-label="Search jobs"
          />
        </div>
        <div className="flex gap-2" role="group" aria-label="Filter jobs by status">
          {STATUS_FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatus(option)}
              className={
                option === status
                  ? 'rounded-[10px] bg-primary-600 px-3 py-1.5 text-sm font-medium text-white'
                  : 'rounded-[10px] border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:text-foreground'
              }
            >
              {option === 'all' ? 'All' : option === 'active' ? 'Active' : 'Archived'}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {isPending ? (
        <LoadingState label="Loading jobs…" />
      ) : isError ? (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No jobs found"
          description={
            term || status !== 'all'
              ? 'Try adjusting your search or filters.'
              : 'Upload a job description to get started.'
          }
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {filtered.map((job) => (
              <li key={job.id}>
                <Link
                  to={`/jobs/${job.id}`}
                  className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-primary-50/40 sm:px-6"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{job.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">{job.company}</p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-xs text-muted">{formatDateTime(job.uploadedAt)}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {job.resumesAnalysed} resume{job.resumesAnalysed === 1 ? '' : 's'} analysed
                    </p>
                  </div>
                  <Badge variant={job.status === 'active' ? 'default' : 'neutral'}>{job.status}</Badge>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}