import { Link, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChevronRight, FileText, GitCompareArrows, Users } from 'lucide-react'
import { api } from '../../services'
import { useCandidates, useJob } from '../../hooks/useQueries'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews'
import { formatDateTime } from '../../lib/utils'

export default function JobDetailPage() {
  const { jobId } = useParams<{ jobId: string }>()
  const queryClient = useQueryClient()

  const job = useJob(jobId ?? '')
  const candidates = useCandidates({ jobId: jobId ?? undefined })

  const archive = useMutation({
    mutationFn: async () => {
      if (!jobId) throw new Error('Job not found.')
      // The mock service archives in place; the real API will expose this via PATCH /api/v1/jobs/{id}.
      await api.deleteJob(jobId)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['job', jobId] })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
    }
  })

  if (job.isPending) {
    return <LoadingState label="Loading job…" />
  }
  if (job.isError || !job.data) {
    return (
      <ErrorState
        message={job.error instanceof Error ? job.error.message : 'Job not found.'}
        onRetry={() => void job.refetch()}
      />
    )
  }

  const data = job.data

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/jobs"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted transition-colors hover:text-primary-600"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Jobs
      </Link>

      {/* Job header */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle>{data.title}</CardTitle>
            <p className="mt-1 text-sm text-muted">{data.company}</p>
            <p className="mt-2 text-xs text-muted">
              Uploaded {formatDateTime(data.uploadedAt)} · {data.resumesAnalysed} resume
              {data.resumesAnalysed === 1 ? '' : 's'} analysed
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={data.status === 'active' ? 'default' : 'neutral'}>{data.status}</Badge>
            <Button
              variant="outline"
              size="sm"
              disabled={archive.isPending}
              onClick={() => archive.mutate()}
            >
              {data.status === 'active'
                ? archive.isPending
                  ? 'Archiving…'
                  : 'Archive job'
                : 'Archived'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-1.5">
              {data.requiredSkills.map((skill) => (
                <Badge key={skill} variant="default">{skill}</Badge>
              ))}
              {data.preferredSkills.map((skill) => (
                <Badge key={skill} variant="neutral">{skill}</Badge>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted">
                Solid badges are required skills; grey badges are preferred skills (demo data).
              </p>
              <Link
                to={`/compare?jobId=${data.id}`}
                className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-[10px] bg-primary-50 px-3 text-sm font-medium text-primary-700 transition-colors hover:bg-primary-100"
              >
                <GitCompareArrows className="h-4 w-4" aria-hidden />
                Compare candidates
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Candidates for this job */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary-600" aria-hidden />
            Candidates analysed for this job
          </CardTitle>
        </CardHeader>
        <CardContent>
          {candidates.isPending ? (
            <LoadingState label="Loading candidates…" />
          ) : candidates.isError ? (
            <ErrorState
              message={(candidates.error as Error).message}
              onRetry={() => void candidates.refetch()}
            />
          ) : (candidates.data ?? []).length === 0 ? (
            <EmptyState
              title="No candidates yet"
              description="Run a new analysis on this job to see candidates here."
            />
          ) : (
            <ul className="divide-y divide-line">
              {(candidates.data ?? []).map((candidate) => (
                <li key={candidate.id}>
                  <Link
                    to={candidate.analysisId ? `/analyses/${candidate.analysisId}` : '/candidates'}
                    className="flex items-center gap-3 py-3.5 transition-colors hover:bg-primary-50/40"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700">
                      <FileText className="h-4 w-4" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{candidate.name}</p>
                      <p className="truncate text-xs text-muted">{candidate.resumeFileName}</p>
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
                      {candidate.analysisStatus}
                    </Badge>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}