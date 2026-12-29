import { Link } from 'react-router-dom'
import { Briefcase, FileText, Gauge, ListChecks, Plus } from 'lucide-react'
import { useAnalyses, useDashboardStats, useJobs } from '../../hooks/useQueries'
import { StatCard } from '../../components/common/StatCard'
import { LoadingState, ErrorState, EmptyState } from '../../components/common/StateViews'
import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { formatDateTime } from '../../lib/utils'

function scoreBadgeVariant(score: number | null): 'success' | 'warning' | 'destructive' | 'neutral' {
  if (score === null) return 'neutral'
  if (score >= 70) return 'success'
  if (score >= 40) return 'warning'
  return 'destructive'
}

export default function OverviewPage() {
  const stats = useDashboardStats()
  const recentAnalyses = useAnalyses({ page: 1, pageSize: 5 })
  const jobs = useJobs()

  if (stats.isPending) {
    return <LoadingState label="Loading overview…" />
  }
  if (stats.isError) {
    return <ErrorState message={(stats.error as Error).message} onRetry={() => void stats.refetch()} />
  }

  const recentJobs = (jobs.data ?? []).slice(0, 5)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Overview</h1>
          <p className="mt-0.5 text-sm text-muted">Your recruitment analysis activity at a glance.</p>
        </div>
        <Link
          to="/analysis/new"
          className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-[10px] bg-primary-600 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-700"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New analysis
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Briefcase} label="Jobs analysed" value={stats.data.jobsAnalysed} />
        <StatCard icon={FileText} label="Resumes processed" value={stats.data.resumesProcessed} />
        <StatCard icon={ListChecks} label="Analyses completed" value={stats.data.analysesCompleted} />
        <StatCard
          icon={Gauge}
          label="Average match score"
          value={stats.data.averageMatchScore ?? '—'}
          sub={stats.data.averageMatchScore !== null ? 'indicative, 0–100' : 'no completed analyses yet'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent analyses */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent analyses</CardTitle>
            <Link to="/analyses" className="text-sm font-medium text-primary-600 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {recentAnalyses.isPending ? (
              <LoadingState label="Loading analyses…" />
            ) : recentAnalyses.isError ? (
              <ErrorState message={(recentAnalyses.error as Error).message} onRetry={() => void recentAnalyses.refetch()} />
            ) : recentAnalyses.data.items.length === 0 ? (
              <EmptyState
                title="No analyses yet"
                description="Upload a job description and resumes to run your first scan."
              />
            ) : (
              <ul className="divide-y divide-line">
                {recentAnalyses.data.items.map((analysis) => (
                  <li key={analysis.id}>
                    <Link
                      to={`/analyses/${analysis.id}`}
                      className="flex items-center gap-3 py-3 transition-colors hover:bg-primary-50/40"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {analysis.candidateName}
                          <span className="font-normal text-muted"> · {analysis.jobTitle}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted">{formatDateTime(analysis.createdAt)}</p>
                      </div>
                      <Badge variant={scoreBadgeVariant(analysis.result?.overallScore ?? null)}>
                        {analysis.status === 'completed' && analysis.result
                          ? `${analysis.result.overallScore} match`
                          : analysis.status}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Recent job descriptions */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent job descriptions</CardTitle>
            <Link to="/jobs" className="text-sm font-medium text-primary-600 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {jobs.isPending ? (
              <LoadingState label="Loading jobs…" />
            ) : jobs.isError ? (
              <ErrorState message={(jobs.error as Error).message} onRetry={() => void jobs.refetch()} />
            ) : recentJobs.length === 0 ? (
              <EmptyState
                title="No job descriptions yet"
                description="Upload a job description to get started."
              />
            ) : (
              <ul className="divide-y divide-line">
                {recentJobs.map((job) => (
                  <li key={job.id}>
                    <Link
                      to={`/jobs/${job.id}`}
                      className="flex items-center gap-3 py-3 transition-colors hover:bg-primary-50/40"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{job.title}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {job.company} · {job.resumesAnalysed} resume{job.resumesAnalysed === 1 ? '' : 's'} analysed
                        </p>
                      </div>
                      <Badge variant={job.status === 'active' ? 'default' : 'neutral'}>{job.status}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}