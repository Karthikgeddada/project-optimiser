import type {
  Analysis,
  AnalysisStatus,
  AuthUser,
  Candidate,
  CompareCandidate,
  DashboardStats,
  Job,
  Paginated,
  UploadedResume
} from '../types'

// ---------- Auth ----------

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterCredentials {
  name: string
  email: string
  password: string
}

// ---------- Analyses ----------

export interface StartAnalysisInput {
  jobId: string
  resumeIds: string[]
}

export interface StartedAnalysis {
  id: string
  candidateId: string
  candidateName: string
}

export interface ListAnalysesParams {
  search?: string
  status?: AnalysisStatus | 'all'
  page?: number
  pageSize?: number
}

export interface ListJobsParams {
  search?: string
  status?: Job['status'] | 'all'
}

export interface ListCandidatesParams {
  search?: string
  jobId?: string
}

/**
 * The single service interface used by the whole application.
 *
 * The mock implementation (services/mock) satisfies this interface today;
 * the real REST implementation (services/api, Prompt 2) must satisfy the
 * same interface, making the switch a one-line change in services/index.ts.
 */
export interface OptimiserApi {
  // Auth
  login(credentials: LoginCredentials): Promise<AuthUser>
  register(credentials: RegisterCredentials): Promise<AuthUser>
  logout(): Promise<void>
  forgotPassword(email: string): Promise<{ message: string }>
  getCurrentUser(): Promise<AuthUser | null>

  // Uploads
  uploadJobDescription(file: File): Promise<Job>
  /** Create a job description from pasted plain text (no file upload). */
  createJobFromText(text: string): Promise<Job>
  uploadResume(file: File): Promise<UploadedResume>
  deleteResume(resumeId: string): Promise<void>
  deleteJob(jobId: string): Promise<void>

  // Analyses
  startAnalysis(input: StartAnalysisInput): Promise<{ analyses: StartedAnalysis[] }>
  getAnalysis(analysisId: string): Promise<Analysis>
  cancelAnalysis(analysisId: string): Promise<Analysis>
  listAnalyses(params?: ListAnalysesParams): Promise<Paginated<Analysis>>

  // Jobs & candidates
  listJobs(params?: ListJobsParams): Promise<Job[]>
  getJob(jobId: string): Promise<Job>
  listCandidates(params?: ListCandidatesParams): Promise<Candidate[]>
  compareCandidates(jobId: string): Promise<CompareCandidate[]>

  // Misc
  getDashboardStats(): Promise<DashboardStats>
  health(): Promise<{ status: string; mode: 'mock' | 'live' }>
}