/**
 * Live implementation of the OptimiserApi interface, backed by the
 * FastAPI backend + Supabase Auth.
 *
 * - Identity always comes from the verified Supabase session; the token is
 *   attached automatically by the HTTP client.
 * - OpenRouter and service-role keys stay on the backend.
 */

import { requireSupabase } from '../../lib/supabase'
import type {
  Analysis,
  AuthUser,
  Candidate,
  DashboardStats,
  Job,
  Paginated
} from '../../types'
import type {
  ListAnalysesParams,
  ListCandidatesParams,
  ListJobsParams,
  LoginCredentials,
  OptimiserApi,
  RegisterCredentials,
  StartAnalysisInput
} from '../types'
import { endpoints } from './endpoints'

function mapSupabaseUser(user: {
  id: string
  email?: string
  user_metadata?: Record<string, unknown>
}): AuthUser {
  const email = user.email ?? ''
  const metadataName = typeof user.user_metadata?.name === 'string' ? user.user_metadata.name : ''
  return {
    id: user.id,
    email,
    name: metadataName || email.split('@')[0]
  }
}

export const liveApi: OptimiserApi = {
  // ---------- Auth (Supabase Auth) ----------

  async login({ email, password }: LoginCredentials): Promise<AuthUser> {
    const supabase = requireSupabase()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error || !data.user) {
      throw new Error(error?.message ?? 'Invalid email or password.')
    }
    return mapSupabaseUser(data.user)
  },

  async register({ name, email, password }: RegisterCredentials): Promise<AuthUser> {
    const supabase = requireSupabase()
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } }
    })
    if (error || !data.user) {
      throw new Error(error?.message ?? 'Registration failed.')
    }
    if (!data.session) {
      throw new Error(
        'Account created. Check your email to confirm the address, then sign in.'
      )
    }
    return mapSupabaseUser(data.user)
  },

  async logout(): Promise<void> {
    await requireSupabase().auth.signOut()
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const supabase = requireSupabase()
    const redirectTo = `${window.location.origin}/login`
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    if (error) throw new Error(error.message)
    return { message: 'Password reset email sent. Check your inbox.' }
  },

  async getCurrentUser(): Promise<AuthUser | null> {
    const supabase = requireSupabase()
    const { data } = await supabase.auth.getSession()
    return data.session?.user ? mapSupabaseUser(data.session.user) : null
  },

  // ---------- Uploads ----------

  uploadJobDescription: (file: File) => endpoints.uploadJobDescription(file),
  createJobFromText: (text: string) => endpoints.createJobFromText(text),
  uploadResume: (file: File) => endpoints.uploadResume(file),
  deleteResume: async (resumeId: string) => {
    await endpoints.deleteResume(resumeId)
  },
  deleteJob: async (jobId: string) => {
    await endpoints.deleteJob(jobId)
  },

  // ---------- Analyses ----------

  startAnalysis: async (input: StartAnalysisInput) => endpoints.startAnalysis(input),

  getAnalysis: (analysisId: string) => endpoints.getAnalysis(analysisId),

  cancelAnalysis: async (analysisId: string): Promise<Analysis> => {
    // The backend returns {id, status}; refetch the full record for the UI.
    await endpoints.cancelAnalysis(analysisId)
    return endpoints.getAnalysis(analysisId)
  },

  listAnalyses: async (params?: ListAnalysesParams): Promise<Paginated<Analysis>> =>
    endpoints.listAnalyses({
      search: params?.search,
      status: params?.status,
      page: params?.page,
      pageSize: params?.pageSize
    }),

  // ---------- Jobs & candidates ----------

  listJobs: async (params?: ListJobsParams): Promise<Job[]> =>
    endpoints.listJobs({ search: params?.search, status: params?.status }),

  getJob: (jobId: string) => endpoints.getJob(jobId),

  listCandidates: async (params?: ListCandidatesParams): Promise<Candidate[]> =>
    endpoints.listCandidates({ search: params?.search, jobId: params?.jobId }),

  compareCandidates: (jobId: string) => endpoints.compareCandidates(jobId),

  // ---------- Misc ----------

  async getDashboardStats(): Promise<DashboardStats> {
    // Derived from the existing list endpoints (no dedicated stats table).
    const [jobs, candidates, completedPage] = await Promise.all([
      endpoints.listJobs({ status: 'active' }),
      endpoints.listCandidates({}),
      endpoints.listAnalyses({ status: 'completed', page: 1, pageSize: 50 })
    ])
    const scores = completedPage.items
      .map((analysis) => analysis.result?.overallScore)
      .filter((score): score is number => typeof score === 'number')
    return {
      jobsAnalysed: jobs.length,
      resumesProcessed: candidates.length,
      analysesCompleted: completedPage.total,
      averageMatchScore:
        scores.length > 0
          ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10
          : null
    }
  },

  async health() {
    const status = await endpoints.health()
    return { status: status.status, mode: 'live' as const }
  }
}
