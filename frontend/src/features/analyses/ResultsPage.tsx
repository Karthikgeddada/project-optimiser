import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Briefcase,
  CircleDashed,
  FileText,
  GraduationCap,
  Lightbulb,
  Quote,
  ScanSearch,
  ThumbsUp,
  TrendingUp
} from 'lucide-react'
import { useAnalysis } from '../../hooks/useQueries'
import { ScoreRing } from '../../components/common/ScoreRing'
import { Badge } from '../../components/ui/badge'
import { Card, CardContent } from '../../components/ui/card'
import { LoadingState, ErrorState } from '../../components/common/StateViews'
import {
  ScoreBreakdownChart,
  SectionCard,
  SkillLegend,
  SkillTag
} from './resultComponents'
import { formatDateTime } from '../../lib/utils'

export default function ResultsPage() {
  const { analysisId } = useParams<{ analysisId: string }>()
  const { data: analysis, isPending, isError, error, refetch } = useAnalysis(analysisId ?? '')

  if (isPending) {
    return <LoadingState label="Loading analysis…" />
  }
  if (isError || !analysis) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Analysis not found.'}
        onRetry={() => void refetch()}
      />
    )
  }

  if (analysis.status === 'processing') {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
          <ScanSearch className="h-8 w-8 text-primary-600" aria-hidden />
          <div>
            <p className="font-medium text-foreground">This analysis is still running</p>
            <p className="mt-1 text-sm text-muted">
              {analysis.progress?.percent ?? 0}% complete — track it on the processing page.
            </p>
          </div>
          <Link
            to={`/processing?ids=${analysis.id}`}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary-600 px-4 text-sm font-medium text-white hover:bg-primary-700"
          >
            View progress
          </Link>
        </CardContent>
      </Card>
    )
  }

  if (analysis.status !== 'completed' || !analysis.result) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
          <CircleDashed className="h-8 w-8 text-muted" aria-hidden />
          <p className="font-medium text-foreground">
            This analysis was {analysis.status} — no report is available.
          </p>
          <Link to="/analyses" className="text-sm font-medium text-primary-600 hover:underline">
            Back to analysis history
          </Link>
        </CardContent>
      </Card>
    )
  }

  const { result, candidateName, resumeFileName, jobTitle, company, createdAt } = analysis
  const matching = result.skills.filter((s) => s.status === 'demonstrated')
  const missing = result.skills.filter((s) => s.status === 'related')
  const notDemonstrated = result.skills.filter((s) => s.status === 'not_demonstrated')

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <Link
          to="/analyses"
          className="inline-flex w-fit items-center gap-1.5 text-sm text-muted transition-colors hover:text-primary-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Analysis history
        </Link>

        <Card>
          <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
            <ScoreRing score={result.overallScore} caption="match score" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold text-foreground">{candidateName}</h1>
                {result.isMockData && <Badge variant="outline">demo data</Badge>}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" aria-hidden />
                  {resumeFileName}
                </span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5" aria-hidden />
                  {jobTitle} at {company}
                </span>
                <span aria-hidden>·</span>
                <span>{formatDateTime(createdAt)}</span>
              </p>
              <p className="mt-3 max-w-2xl rounded-[10px] bg-primary-50/60 px-3 py-2 text-sm leading-relaxed text-foreground">
                <span className="font-medium">{result.interpretation}</span> This score is
                decision support for recruiters — it is not a hiring recommendation.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Score breakdown */}
      <SectionCard title="Score breakdown by category" icon={TrendingUp}>
        <ScoreBreakdownChart breakdown={result.breakdown} />
        <p className="mt-2 text-xs text-muted">
          Weighted: required skills 40% · preferred 15% · experience 20% · projects 15% · education 10%.
        </p>
      </SectionCard>

      {/* Skills */}
      <SectionCard title="Skills evidence" icon={BadgeCheck}>
        <div className="mb-4">
          <SkillLegend />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              Matching skills — demonstrated ({matching.length})
            </p>
            <ul className="flex flex-col gap-2">
              {matching.map((skill) => (
                <SkillTag key={skill.skill} match={skill} />
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Partially matching — related experience only ({missing.length})
              </p>
              <ul className="flex flex-col gap-2">
                {missing.map((skill) => (
                  <SkillTag key={skill.skill} match={skill} />
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                No evidence found ({notDemonstrated.length})
              </p>
              <ul className="flex flex-col gap-2">
                {notDemonstrated.map((skill) => (
                  <SkillTag key={skill.skill} match={skill} />
                ))}
              </ul>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Experience, projects, education */}
      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard title="Relevant experience" icon={Briefcase}>
          <p className="text-sm font-medium text-foreground">
            {result.relevantExperience.years} year{result.relevantExperience.years === 1 ? '' : 's'} of
            relevant experience
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {result.relevantExperience.summary}
          </p>
          <p className="mt-2 rounded-[10px] bg-primary-50/60 px-3 py-2 text-xs leading-relaxed text-muted">
            {result.relevantExperience.alignment}
          </p>
        </SectionCard>
        <SectionCard title="Project alignment" icon={ScanSearch}>
          <p className="text-sm leading-relaxed text-foreground">{result.projectAlignment}</p>
        </SectionCard>
        <SectionCard title="Education alignment" icon={GraduationCap}>
          <p className="text-sm leading-relaxed text-foreground">{result.educationAlignment}</p>
        </SectionCard>
      </div>

      {/* Strengths / improvements */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Strengths" icon={ThumbsUp}>
          <ul className="flex flex-col gap-2.5">
            {result.strengths.map((strength) => (
              <li key={strength} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground">
                <ThumbsUp className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                {strength}
              </li>
            ))}
          </ul>
        </SectionCard>
        <SectionCard title="Suggested improvements" icon={Lightbulb}>
          <ul className="flex flex-col gap-2.5">
            {result.improvements.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      {/* Resume evidence */}
      <SectionCard title="Resume evidence highlights" icon={Quote}>
        <ul className="divide-y divide-line">
          {result.evidence.map((item) => (
            <li key={item.claim} className="py-3 first:pt-0 last:pb-0">
              <p className="text-sm font-medium leading-relaxed text-foreground">{item.claim}</p>
              <p className="mt-1 text-xs text-muted">Source: {item.source}</p>
            </li>
          ))}
        </ul>
      </SectionCard>

      {/* Recommendations */}
      <SectionCard title="Recommendations for the recruiter" icon={BookOpen}>
        <ol className="flex flex-col gap-2.5">
          {result.recommendations.map((rec, index) => (
            <li key={rec} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-medium text-primary-700">
                {index + 1}
              </span>
              {rec}
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-[10px] bg-neutral-100 px-3 py-2.5 text-xs leading-relaxed text-muted">
          This report was generated from simulated data for this demo build. Every “no evidence
          found” note describes what the resume shows — it never means the candidate lacks the
          skill. Always review the source resume before making a hiring decision.
        </p>
      </SectionCard>
    </div>
  )
}