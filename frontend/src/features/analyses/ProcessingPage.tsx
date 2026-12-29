import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient, useQueries } from '@tanstack/react-query'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  FileBarChart,
  GitCompareArrows,
  Loader2,
  XCircle
} from 'lucide-react'
import { api } from '../../services'
import { STAGES } from '../../services/mock/data'
import { Progress } from '../../components/ui/progress'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { EmptyState } from '../../components/common/StateViews'

/** One processing card per resume in the scan batch. */
function AnalysisCard({ analysisId }: { analysisId: string }) {
  const query = useQueries({
    queries: [
      {
        queryKey: ['analysis', analysisId],
        queryFn: () => api.getAnalysis(analysisId),
        refetchInterval: 800
      }
    ]
  })[0]

  const analysis = query.data

  if (query.isPending || !analysis) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 p-6 text-muted">
          <Loader2 className="h-5 w-5 animate-spin text-primary-600" aria-hidden />
          <p className="text-sm">Preparing analysis…</p>
        </CardContent>
      </Card>
    )
  }

  if (query.isError) {
    return (
      <Card className="border-red-200">
        <CardContent className="flex items-center gap-3 p-6">
          <AlertTriangle className="h-5 w-5 text-danger" aria-hidden />
          <p className="text-sm text-foreground">
            Could not load this analysis: {(query.error as Error).message}
          </p>
        </CardContent>
      </Card>
    )
  }

  const percent = analysis.status === 'completed' ? 100 : (analysis.progress?.percent ?? 0)
  const stageIndex = analysis.status === 'completed' ? STAGES.length - 1 : (analysis.progress?.stageIndex ?? 0)

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            {analysis.candidateName}
            <Badge variant="outline">demo data</Badge>
          </CardTitle>
          <p className="mt-1 text-xs text-muted">
            {analysis.resumeFileName} · {analysis.jobTitle} at {analysis.company}
          </p>
        </div>
        <span className="text-2xl font-semibold tabular-nums text-primary-600">{percent}%</span>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {analysis.status === 'processing' ? (
          <>
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <p className="font-medium text-foreground">
                  {STAGES[stageIndex]?.label ?? 'Working…'}
                </p>
              </div>
              <Progress value={percent} />
              <p className="mt-2 text-xs text-muted">
                {STAGES[stageIndex]?.description}
              </p>
            </div>

            <ol className="flex flex-col gap-2">
              {STAGES.map((stage, index) => {
                const done = index < stageIndex
                const current = index === stageIndex
                return (
                  <li key={stage.key} className="flex items-center gap-2.5 text-sm">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden />
                    ) : current ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary-600" aria-hidden />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-neutral-300" aria-hidden />
                    )}
                    <span
                      className={
                        done
                          ? 'text-muted line-through decoration-neutral-300'
                          : current
                            ? 'font-medium text-foreground'
                            : 'text-muted/70'
                      }
                    >
                      {stage.label}
                    </span>
                  </li>
                )
              })}
            </ol>
          </>
        ) : analysis.status === 'completed' ? (
          <div className="flex items-center justify-between gap-3 rounded-[10px] bg-emerald-50/70 px-4 py-3">
            <p className="flex items-center gap-2 text-sm text-emerald-800">
              <Check className="h-4 w-4" aria-hidden />
              Analysis complete — match score {analysis.result?.overallScore ?? '—'}
            </p>
            <Link
              to={`/analyses/${analysis.id}`}
              className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-[10px] bg-primary-50 px-3 text-sm font-medium text-primary-700 transition-colors hover:bg-primary-100"
            >
              <FileBarChart className="h-4 w-4" aria-hidden />
              View report
            </Link>
          </div>
        ) : analysis.status === 'cancelled' ? (
          <div className="flex items-center gap-2 rounded-[10px] bg-amber-50/70 px-4 py-3 text-sm text-amber-800">
            <XCircle className="h-4 w-4" aria-hidden />
            Cancelled — {analysis.errorMessage ?? 'this analysis was cancelled.'}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-[10px] bg-red-50/70 px-4 py-3 text-sm text-red-700">
            <AlertTriangle className="h-4 w-4" aria-hidden />
            Failed — {analysis.errorMessage ?? 'unexpected error.'}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default function ProcessingPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const ids = useMemo(
    () => (searchParams.get('ids') ?? '').split(',').filter(Boolean),
    [searchParams]
  )

  const cancelScan = useMutation({
    mutationFn: async () => {
      for (const id of ids) {
        try {
          await api.cancelAnalysis(id)
        } catch {
          // already finished or already cancelled — nothing to do
        }
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries()
      navigate('/analysis/new')
    }
  })

  if (ids.length === 0) {
    return (
      <EmptyState
        title="No scan in progress"
        description="Start a new analysis to see live processing status here."
        action={
          <Button onClick={() => navigate('/analysis/new')}>Start an analysis</Button>
        }
      />
    )
  }

  // The parent reads the same cache entries the cards poll (['analysis', id]),
  // so completion state stays in sync without duplicate requests.
  const statusQueries = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['analysis', id],
      queryFn: () => api.getAnalysis(id)
    }))
  })
  const anyProcessing = statusQueries.some((q) => q.data?.status === 'processing')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Scanning in progress</h1>
          <p className="mt-0.5 text-sm text-muted">
            {ids.length} resume{ids.length === 1 ? '' : 's'} being analysed. You can safely leave this
            page — progress is tracked server-side (simulated in this build).
          </p>
        </div>
        {anyProcessing ? (
          <Button variant="outline" onClick={() => cancelScan.mutate()} disabled={cancelScan.isPending}>
            {cancelScan.isPending ? 'Cancelling…' : 'Cancel scan'}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => navigate('/compare')}>
            <GitCompareArrows className="h-4 w-4" aria-hidden />
            Compare candidates
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {ids.map((id) => (
          <AnalysisCard key={id} analysisId={id} />
        ))}
      </div>
    </div>
  )
}