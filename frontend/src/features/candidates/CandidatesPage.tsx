import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, FileText, Search } from 'lucide-react'
import { useCandidates } from '../../hooks/useQueries'
import { Badge } from '../../components/ui/badge'
import { Card } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews'

const STATUS_FILTERS = ['all', 'completed', 'processing', 'failed'] as const
type StatusFilter = (typeof STATUS_FILTERS)[number]

const STATUS_LABELS: Record<StatusFilter, string> = {
  all: 'All',
  completed: 'Completed',
  processing: 'Processing',
  failed: 'Failed'
}

export default function CandidatesPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const { data, isPending, isError, error, refetch } = useCandidates()

  const term = search.trim().toLowerCase()
  const filtered = (data ?? []).filter(
    (candidate) =>
      (status === 'all' || candidate.analysisStatus === status) &&
      (term === '' ||
        candidate.name.toLowerCase().includes(term) ||
        candidate.resumeFileName.toLowerCase().includes(term))
  )

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Candidates</h1>
        <p className="mt-0.5 text-sm text-muted">
          Every resume processed, with its latest analysis status.
        </p>
      </div>

      {/* Search & filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or resume"
            className="pl-9"
            aria-label="Search candidates"
          />
        </div>
        <div className="flex gap-2" role="group" aria-label="Filter candidates by status">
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
              {STATUS_LABELS[option]}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {isPending ? (
        <LoadingState label="Loading candidates…" />
      ) : isError ? (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No candidates found"
          description={
            term || status !== 'all'
              ? 'Try adjusting your search or filters.'
              : 'Upload resumes and run an analysis to see candidates here.'
          }
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {filtered.map((candidate) => (
              <li key={candidate.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (candidate.analysisId) navigate(`/analyses/${candidate.analysisId}`)
                  }}
                  disabled={!candidate.analysisId}
                  className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-primary-50/40 disabled:cursor-not-allowed sm:px-6"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50">
                    <FileText className="h-4 w-4 text-primary-700" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{candidate.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {candidate.resumeFileName}
                      {candidate.matchScore !== null
                        ? ` · ${candidate.matchScore} match`
                        : ''}
                    </p>
                  </div>
                  <Badge
                    variant={
                      candidate.analysisStatus === 'completed'
                        ? 'success'
                        : candidate.analysisStatus === 'processing'
                          ? 'warning'
                          : candidate.analysisStatus === 'failed'
                            ? 'destructive'
                            : 'neutral'
                    }
                  >
                    {candidate.analysisStatus.replace(/_/g, ' ')}
                  </Badge>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}