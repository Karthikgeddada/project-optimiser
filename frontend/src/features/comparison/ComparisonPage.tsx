import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, ThumbsUp } from 'lucide-react'
import { useComparison, useJobs } from '../../hooks/useQueries'
import { ScoreRing } from '../../components/common/ScoreRing'
import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews'
import { CategoryBar } from '../analyses/resultComponents'

export default function ComparisonPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [jobId, setJobId] = useState(searchParams.get('jobId') ?? '')

  const jobs = useJobs()
  const comparison = useComparison(jobId || undefined)

  const completedJobs = (jobs.data ?? []).filter(
    (job) => job.status === 'active' || job.status === 'archived'
  )

  const selectedJob = completedJobs.find((job) => job.id === jobId) ?? null

  const onJobChange = (value: string) => {
    setJobId(value)
    setSearchParams(value ? { jobId: value } : {}, { replace: true })
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Compare candidates</h1>
        <p className="mt-0.5 text-sm text-muted">
          Side-by-side comparison of completed analyses for the same job description.
        </p>
      </div>

      {/* Job selector */}
      <Card>
        <CardContent className="flex flex-col gap-2 p-6">
          <label htmlFor="compare-job" className="text-sm font-medium text-foreground">
            Job description
          </label>
          <select
            id="compare-job"
            value={jobId}
            onChange={(event) => onJobChange(event.target.value)}
            className="h-10 w-full max-w-md rounded-[10px] border border-line bg-surface px-3 text-sm text-foreground focus:border-primary-500 focus:outline-none"
          >
            <option value="">Select a job description…</option>
            {completedJobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title} · {job.company} ({job.resumesAnalysed} analysed)
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Comparison content */}
      {!jobId ? (
        <EmptyState
          title="Select a job to compare"
          description="Choose a job description with completed analyses to compare its candidates."
        />
      ) : comparison.isPending ? (
        <LoadingState label="Loading comparison…" />
      ) : comparison.isError ? (
        <ErrorState
          message={(comparison.error as Error).message}
          onRetry={() => void comparison.refetch()}
        />
      ) : !comparison.data || comparison.data.length === 0 ? (
        <EmptyState
          title="No completed analyses for this job"
          description="Run a scan on this job description first — only completed analyses can be compared."
        />
      ) : (
        <>
          {selectedJob ? (
            <p className="text-sm text-muted">
              Comparing {comparison.data.length} candidate
              {comparison.data.length === 1 ? '' : 's'} for{' '}
              <span className="font-medium text-foreground">
                {selectedJob.title} at {selectedJob.company}
              </span>{' '}
              — all simulated data for this demo build.
            </p>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-3">
            {comparison.data.map((candidate, index) => (
              <Card key={candidate.candidateId}>
                <CardContent className="flex flex-col items-center gap-4 p-6 text-center">
                  <ScoreRing score={candidate.overallScore} size={100} />
                  <div>
                    <p className="flex items-center justify-center gap-2 text-sm font-medium text-foreground">
                      {candidate.candidateName}
                      {index === 0 ? (
                        <Badge variant="outline">highest match (demo data)</Badge>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{candidate.resumeFileName}</p>
                  </div>

                  <div className="flex w-full flex-col gap-2 border-t border-line pt-4 text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">Required skills</span>
                      <CategoryBar label="Required skills" value={candidate.requiredSkillsCoverage} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">Preferred skills</span>
                      <CategoryBar label="Preferred skills" value={candidate.preferredSkillsCoverage} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">Experience</span>
                      <CategoryBar label="Experience" value={candidate.relevantExperience} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">Projects</span>
                      <CategoryBar label="Projects" value={candidate.projectRelevance} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">Education</span>
                      <CategoryBar label="Education" value={candidate.education} />
                    </div>
                  </div>

                  <div className="w-full rounded-[10px] bg-primary-50/60 p-3 text-left">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                      <ThumbsUp className="h-3.5 w-3.5 text-success" aria-hidden />
                      Top strength
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {candidate.strengths[0] ?? 'See the full report for this candidate’s strengths.'}
                    </p>
                  </div>

                  <p className="text-xs text-muted">
                    {candidate.missingEvidence.length} required skill
                    {candidate.missingEvidence.length === 1 ? '' : 's'} with no resume evidence
                  </p>

                  <Link
                    to={`/analyses/${candidate.analysisId}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-primary-600 px-4 text-sm font-medium text-white transition-colors hover:bg-primary-700"
                  >
                    View full report
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>How to read this comparison</CardTitle>
              <CardDescription>
                Ranking is by overall match score only — a decision-support signal, never a
                verdict.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2 text-sm leading-relaxed text-muted">
                <li>
                  Candidates are ordered by overall match score; ties or small differences do not
                  indicate a meaningful gap.
                </li>
                <li>
                  Category bars show where each candidate is stronger — required-skills coverage
                  usually matters most.
                </li>
                <li>
                  Skills with no resume evidence are not proof the candidate lacks them — check the
                  full report and the resume itself.
                </li>
                <li>All data in this build is simulated for demonstration purposes.</li>
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}