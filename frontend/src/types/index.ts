/**
 * Domain types shared across the application.
 * These mirror the payloads the real backend will return (see services/api).
 */

// ---------- Jobs ----------

export type JobStatus = 'active' | 'archived'

export interface Job {
  id: string
  title: string
  company: string
  fileName: string
  sizeBytes: number
  uploadedAt: string // ISO date string
  status: JobStatus
  description: string
  requiredSkills: string[]
  preferredSkills: string[]
  /** Number of resumes analysed against this job. */
  resumesAnalysed: number
}

// ---------- Resumes ----------

export interface UploadedResume {
  id: string
  fileName: string
  sizeBytes: number
  uploadedAt: string
}

// ---------- Candidates ----------

export type CandidateAnalysisStatus =
  | 'not_analysed'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled'

export interface Candidate {
  id: string
  name: string
  resumeId: string
  resumeFileName: string
  jobId: string | null
  matchScore: number | null
  analysisId: string | null
  analysisStatus: CandidateAnalysisStatus
}

// ---------- Analyses ----------

export type AnalysisStatus = 'processing' | 'completed' | 'failed' | 'cancelled'

export interface AnalysisStage {
  key: string
  label: string
  description: string
}

export interface AnalysisProgress {
  percent: number
  stageIndex: number
  currentStage: string
}

export type SkillEvidence = 'demonstrated' | 'related' | 'not_demonstrated'

export interface SkillMatch {
  skill: string
  required: boolean
  status: SkillEvidence
  evidence: string | null
}

export interface ScoreBreakdown {
  requiredSkills: number
  preferredSkills: number
  relevantExperience: number
  projectRelevance: number
  education: number
}

export interface EvidenceItem {
  claim: string
  source: string
}

export interface AnalysisResult {
  overallScore: number
  interpretation: string
  breakdown: ScoreBreakdown
  skills: SkillMatch[]
  relevantExperience: {
    years: number
    summary: string
    alignment: string
  }
  projectAlignment: string
  educationAlignment: string
  strengths: string[]
  improvements: string[]
  evidence: EvidenceItem[]
  recommendations: string[]
  /** True only for results produced by the demo/mock service. */
  isMockData: boolean
}

export interface Analysis {
  id: string
  jobId: string
  jobTitle: string
  company: string
  candidateId: string
  candidateName: string
  resumeFileName: string
  status: AnalysisStatus
  createdAt: string
  completedAt: string | null
  progress: AnalysisProgress | null
  result: AnalysisResult | null
  errorMessage: string | null
}

// ---------- Comparison ----------

export interface CompareCandidate {
  candidateId: string
  candidateName: string
  resumeFileName: string
  /** Analysis to open for the full report. */
  analysisId: string
  overallScore: number
  requiredSkillsCoverage: number
  preferredSkillsCoverage: number
  relevantExperience: number
  projectRelevance: number
  education: number
  missingEvidence: string[]
  strengths: string[]
}

// ---------- Auth ----------

export interface AuthUser {
  id: string
  name: string
  email: string
}

// ---------- Misc ----------

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface DashboardStats {
  jobsAnalysed: number
  resumesProcessed: number
  analysesCompleted: number
  averageMatchScore: number | null
}