/**
 * Mock implementation of the OptimiserApi service interface.
 *
 * - Uploads, analyses, jobs, candidates and history are simulated with a
 *   localStorage-backed store seeded with fictional demo data.
 * - The scan workflow advances through STAGES based on elapsed time, so
 *   progress survives page reloads and mirrors future status polling.
 * - No page component imports mock data directly; everything goes
 *   through this service.
 */

import type {
  Analysis,
  AnalysisProgress,
  AuthUser,
  Candidate,
  CompareCandidate,
  DashboardStats,
  Job,
  Paginated,
  UploadedResume
} from '../../types'
import { validateDocumentFile } from '../../schemas'
import type {
  ListAnalysesParams,
  ListCandidatesParams,
  ListJobsParams,
  LoginCredentials,
  OptimiserApi,
  RegisterCredentials,
  StartedAnalysis
} from '../types'
import {
  CANDIDATE_PROFILES,
  NEW_JOB_POOL,
  SCAN_DURATION_MS,
  SEED_JOBS,
  SEED_PLAN,
  STAGE_WEIGHTS,
  STAGES
} from './data'
import { generateAnalysisResult } from './generate'

// ---------- Helpers ----------

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function jitter(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function pickProfile(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return CANDIDATE_PROFILES[hash % CANDIDATE_PROFILES.length]
}

function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'User'
  const parts = local.split(/[._-]/).filter(Boolean)
  return parts.map((p) => p[0].toUpperCase() + p.slice(1)).join(' ') || 'New User'
}

// ---------- Mock store ----------

interface ProcessingRecord {
  startedAt: number
  durationMs: number
  candidateSeed: string
  profileIndex: number
}

interface MockDb {
  jobs: Job[]
  resumes: UploadedResume[]
  candidates: Candidate[]
  analyses: Analysis[]
  processing: Record<string, ProcessingRecord>
  /** Registered demo accounts, keyed by lowercase email. */
  users: Record<string, { name: string; password: string }>
}

const DB_KEY = 'po-mock-db-v1'
const AUTH_KEY = 'po-auth-user'

function seedDb(): MockDb {
  const candidates: Candidate[] = []
  const analyses: Analysis[] = []

  SEED_PLAN.forEach((entry, index) => {
    const job = SEED_JOBS.find((j) => j.id === entry.jobId)
    const profile = CANDIDATE_PROFILES[entry.profileIndex]
    if (!job || !profile) return

    const candidateId = `cand_seed_${index}`
    const analysisId = `an_seed_${index}`
    const createdAt = new Date(Date.now() - entry.daysAgo * 86_400_000).toISOString()

    candidates.push({
      id: candidateId,
      name: profile.name,
      resumeId: `res_seed_${index}`,
      resumeFileName: profile.resumeFileName,
      jobId: entry.jobId,
      matchScore: null,
      analysisId,
      analysisStatus: entry.status === 'completed' ? 'completed' : 'cancelled'
    })

    const result =
      entry.status === 'completed' ? generateAnalysisResult({ ...job, resumesAnalysed: 0 }, candidateId, profile) : null

    if (result && entry.status === 'completed') {
      const candidate = candidates[candidates.length - 1]
      candidate.matchScore = result.overallScore
    }

    analyses.push({
      id: analysisId,
      jobId: entry.jobId,
      jobTitle: job.title,
      company: job.company,
      candidateId,
      candidateName: profile.name,
      resumeFileName: profile.resumeFileName,
      status: entry.status,
      createdAt,
      completedAt: entry.status === 'completed' ? createdAt : null,
      progress: null,
      result,
      errorMessage: null
    })
  })

  const jobs: Job[] = SEED_JOBS.map((job) => ({
    ...job,
    resumesAnalysed: candidates.filter((c) => c.jobId === job.id).length
  }))

  return { jobs, resumes: [], candidates, analyses, processing: {}, users: {} }
}

function loadDb(): MockDb {
  if (typeof window === 'undefined') return seedDb()
  try {
    const raw = window.localStorage.getItem(DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as MockDb
      if (parsed && Array.isArray(parsed.jobs) && Array.isArray(parsed.analyses)) return parsed
    }
  } catch {
    // corrupted store — reseed
  }
  const db = seedDb()
  saveDb(db)
  return db
}

function saveDb(db: MockDb): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    // storage full or unavailable — keep working in memory
  }
}

let db: MockDb | null = null
function store(): MockDb {
  if (!db) db = loadDb()
  return db
}

// ---------- Analysis lifecycle ----------

function stageIndexForPercent(percent: number): number {
  let cumulative = 0
  for (let i = 0; i < STAGE_WEIGHTS.length; i++) {
    cumulative += STAGE_WEIGHTS[i]
    if (percent < cumulative) return i
  }
  return STAGE_WEIGHTS.length - 1
}

function progressFor(processing: ProcessingRecord): AnalysisProgress {
  const percent = Math.min(99, Math.floor((Date.now() - processing.startedAt) / processing.durationMs * 100))
  const stageIndex = stageIndexForPercent(percent)
  return {
    percent,
    stageIndex,
    currentStage: STAGES[stageIndex]?.key ?? 'validating'
  }
}

/** Resolve a processing analysis against elapsed time; mutates the store. */
function resolveAnalysis(analysis: Analysis): Analysis {
  if (analysis.status !== 'processing') return analysis

  const processing = store().processing[analysis.id]
  if (!processing) {
    // No processing record (e.g. cleared storage) — treat as cancelled.
    analysis.status = 'cancelled'
    analysis.errorMessage = 'Processing state was lost before completion.'
    return analysis
  }

  const elapsed = Date.now() - processing.startedAt
  if (elapsed < processing.durationMs) {
    analysis.progress = progressFor(processing)
    return analysis
  }

  // Completed
  const s = store()
  const job = s.jobs.find((j) => j.id === analysis.jobId)
  const profile = CANDIDATE_PROFILES[processing.profileIndex]
  if (!job || !profile) {
    analysis.status = 'failed'
    analysis.errorMessage = 'Mock job or candidate data was removed during processing.'
    return analysis
  }

  const result = generateAnalysisResult(job, processing.candidateSeed, profile)
  analysis.status = 'completed'
  analysis.completedAt = new Date().toISOString()
  analysis.progress = { percent: 100, stageIndex: STAGES.length - 1, currentStage: 'validation' }
  analysis.result = result
  delete s.processing[analysis.id]

  const candidate = s.candidates.find((c) => c.id === analysis.candidateId)
  if (candidate) {
    candidate.matchScore = result.overallScore
    candidate.analysisStatus = 'completed'
  }
  saveDb(s)
  return analysis
}

function findAnalysis(id: string): Analysis {
  const analysis = store().analyses.find((a) => a.id === id)
  if (!analysis) throw new Error(`Analysis ${id} was not found.`)
  return resolveAnalysis(analysis)
}

// ---------- Mock API implementation ----------

export const mockApi: OptimiserApi = {
  // ----- Auth -----

  async login({ email, password }: LoginCredentials): Promise<AuthUser> {
    await delay(jitter(400, 800))
    const s = store()
    const key = email.toLowerCase()
    const registered = s.users[key]
    if (registered && registered.password !== password) {
      throw new Error('Incorrect email or password.')
    }
    const user: AuthUser = {
      id: 'user_demo',
      email,
      name: registered?.name ?? nameFromEmail(email)
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTH_KEY, JSON.stringify(user))
    }
    return user
  },

  async register({ name, email, password }: RegisterCredentials): Promise<AuthUser> {
    await delay(jitter(500, 900))
    const s = store()
    const key = email.toLowerCase()
    if (s.users[key]) throw new Error('An account with this email already exists.')
    s.users[key] = { name, password }
    saveDb(s)
    const user: AuthUser = { id: 'user_demo', email, name }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTH_KEY, JSON.stringify(user))
    }
    return user
  },

  async logout(): Promise<void> {
    await delay(150)
    if (typeof window !== 'undefined') window.localStorage.removeItem(AUTH_KEY)
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    await delay(jitter(600, 1000))
    return {
      message: `Simulated: in this frontend-only build, a reset link for ${email} would be emailed by the real backend.`
    }
  },

  async getCurrentUser(): Promise<AuthUser | null> {
    if (typeof window === 'undefined') return null
    try {
      const raw = window.localStorage.getItem(AUTH_KEY)
      return raw ? (JSON.parse(raw) as AuthUser) : null
    } catch {
      return null
    }
  },

  // ----- Uploads -----

  async uploadJobDescription(file: File): Promise<Job> {
    const validationError = validateDocumentFile(file)
    if (validationError) throw new Error(validationError)
    await delay(jitter(900, 1600))

    const template = NEW_JOB_POOL[Math.floor(Math.random() * NEW_JOB_POOL.length)]
    if (!template) throw new Error('No job template available.')

    const s = store()
    const job: Job = {
      id: genId('job'),
      title: template.title,
      company: template.company,
      fileName: file.name,
      sizeBytes: file.size,
      uploadedAt: new Date().toISOString(),
      status: 'active',
      description: template.description,
      requiredSkills: template.requiredSkills,
      preferredSkills: template.preferredSkills,
      resumesAnalysed: 0
    }
    s.jobs.unshift(job)
    saveDb(s)
    return job
  },

  async createJobFromText(text: string): Promise<Job> {
    const trimmed = text.trim()
    if (trimmed.length < 100) {
      throw new Error('Paste at least 100 characters of the job description.')
    }
    await delay(jitter(600, 1100))

    // Demo stand-in for the backend's AI structuring: skills come from a
    // random template; the title is derived from the first non-empty line.
    const template = NEW_JOB_POOL[Math.floor(Math.random() * NEW_JOB_POOL.length)]
    const firstLine = trimmed
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean)
    const title = (firstLine || 'Pasted job description').slice(0, 80)

    const s = store()
    const job: Job = {
      id: genId('job'),
      title,
      company: template?.company ?? '',
      fileName: 'pasted-job-description.txt',
      sizeBytes: new Blob([trimmed]).size,
      uploadedAt: new Date().toISOString(),
      status: 'active',
      description: trimmed.slice(0, 400),
      requiredSkills: template?.requiredSkills ?? [],
      preferredSkills: template?.preferredSkills ?? [],
      resumesAnalysed: 0
    }
    s.jobs.unshift(job)
    saveDb(s)
    return job
  },

  async uploadResume(file: File): Promise<UploadedResume> {
    const validationError = validateDocumentFile(file)
    if (validationError) throw new Error(validationError)
    await delay(jitter(900, 1600))

    const resume: UploadedResume = {
      id: genId('res'),
      fileName: file.name,
      sizeBytes: file.size,
      uploadedAt: new Date().toISOString()
    }
    const s = store()
    s.resumes.push(resume)
    saveDb(s)
    return resume
  },

  async deleteResume(resumeId: string): Promise<void> {
    await delay(jitter(200, 400))
    const s = store()
    s.resumes = s.resumes.filter((r) => r.id !== resumeId)
    saveDb(s)
  },

  async deleteJob(jobId: string): Promise<void> {
    await delay(jitter(200, 400))
    const s = store()
    s.jobs = s.jobs.filter((j) => j.id !== jobId)
    s.candidates = s.candidates.filter((c) => c.jobId !== jobId)
    s.analyses = s.analyses.filter((a) => a.jobId !== jobId)
    for (const id of Object.keys(s.processing)) {
      if (s.analyses.every((a) => a.id !== id)) delete s.processing[id]
    }
    saveDb(s)
  },

  // ----- Analyses -----

  async startAnalysis({ jobId, resumeIds }): Promise<{ analyses: StartedAnalysis[] }> {
    await delay(jitter(400, 700))
    const s = store()
    const job = s.jobs.find((j) => j.id === jobId)
    if (!job) throw new Error('The selected job description no longer exists.')
    if (resumeIds.length === 0) throw new Error('Select at least one resume before scanning.')

    const started: StartedAnalysis[] = []
    for (const resumeId of resumeIds) {
      const resume = s.resumes.find((r) => r.id === resumeId)
      if (!resume) continue
      const profileIndex = CANDIDATE_PROFILES.indexOf(pickProfile(resumeId))
      const profile = CANDIDATE_PROFILES[profileIndex]
      if (!profile) continue

      const candidateId = genId('cand')
      const analysisId = genId('an')
      const now = Date.now()

      s.candidates.push({
        id: candidateId,
        name: profile.name,
        resumeId: resume.id,
        resumeFileName: resume.fileName,
        jobId,
        matchScore: null,
        analysisId,
        analysisStatus: 'processing'
      })
      s.analyses.unshift({
        id: analysisId,
        jobId,
        jobTitle: job.title,
        company: job.company,
        candidateId,
        candidateName: profile.name,
        resumeFileName: resume.fileName,
        status: 'processing',
        createdAt: new Date(now).toISOString(),
        completedAt: null,
        progress: { percent: 0, stageIndex: 0, currentStage: 'validating' },
        result: null,
        errorMessage: null
      })
      s.processing[analysisId] = {
        startedAt: now,
        durationMs: jitter(SCAN_DURATION_MS.min, SCAN_DURATION_MS.max),
        candidateSeed: resumeId,
        profileIndex
      }
      job.resumesAnalysed += 1
      started.push({ id: analysisId, candidateId, candidateName: profile.name })
    }

    saveDb(s)
    return { analyses: started }
  },

  async getAnalysis(analysisId: string): Promise<Analysis> {
    await delay(jitter(120, 300))
    return { ...findAnalysis(analysisId) }
  },

  async cancelAnalysis(analysisId: string): Promise<Analysis> {
    await delay(jitter(150, 350))
    const analysis = findAnalysis(analysisId)
    if (analysis.status !== 'processing') return { ...analysis }

    const s = store()
    analysis.status = 'cancelled'
    analysis.progress = null
    analysis.errorMessage = 'Cancelled by the recruiter.'
    delete s.processing[analysisId]
    const candidate = s.candidates.find((c) => c.id === analysis.candidateId)
    if (candidate) candidate.analysisStatus = 'cancelled'
    const job = s.jobs.find((j) => j.id === analysis.jobId)
    if (job && job.resumesAnalysed > 0) job.resumesAnalysed -= 1
    saveDb(s)
    return { ...analysis }
  },

  async listAnalyses(params?: ListAnalysesParams): Promise<Paginated<Analysis>> {
    await delay(jitter(200, 500))
    resolveAllProcessing()
    const s = store()

    let items = [...s.analyses].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )

    const search = params?.search?.trim().toLowerCase()
    if (search) {
      items = items.filter(
        (a) =>
          a.jobTitle.toLowerCase().includes(search) ||
          a.candidateName.toLowerCase().includes(search) ||
          a.resumeFileName.toLowerCase().includes(search) ||
          a.company.toLowerCase().includes(search)
      )
    }
    const status = params?.status
    if (status && status !== 'all') {
      items = items.filter((a) => a.status === status)
    }

    const page = Math.max(1, params?.page ?? 1)
    const pageSize = Math.max(1, params?.pageSize ?? 20)
    const total = items.length
    const start = (page - 1) * pageSize
    return {
      items: items.slice(start, start + pageSize).map((a) => ({ ...a })),
      total,
      page,
      pageSize
    }
  },

  // ----- Jobs & candidates -----

  async listJobs(params?: ListJobsParams): Promise<Job[]> {
    await delay(jitter(200, 450))
    const s = store()
    let items = [...s.jobs].sort(
      (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
    )
    const search = params?.search?.trim().toLowerCase()
    if (search) {
      items = items.filter(
        (j) =>
          j.title.toLowerCase().includes(search) ||
          j.company.toLowerCase().includes(search) ||
          j.fileName.toLowerCase().includes(search)
      )
    }
    const status = params?.status
    if (status && status !== 'all') {
      items = items.filter((j) => j.status === status)
    }
    return items.map((j) => ({ ...j }))
  },

  async getJob(jobId: string): Promise<Job> {
    await delay(jitter(150, 350))
    const s = store()
    const job = s.jobs.find((j) => j.id === jobId)
    if (!job) throw new Error(`Job ${jobId} was not found.`)
    return { ...job }
  },

  async listCandidates(params?: ListCandidatesParams): Promise<Candidate[]> {
    await delay(jitter(200, 450))
    resolveAllProcessing()
    const s = store()
    let items = [...s.candidates].sort((a, b) => a.name.localeCompare(b.name))
    const search = params?.search?.trim().toLowerCase()
    if (search) {
      items = items.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.resumeFileName.toLowerCase().includes(search)
      )
    }
    if (params?.jobId) {
      items = items.filter((c) => c.jobId === params.jobId)
    }
    return items.map((c) => ({ ...c }))
  },

  async compareCandidates(jobId: string): Promise<CompareCandidate[]> {
    await delay(jitter(250, 500))
    resolveAllProcessing()
    const s = store()
    return s.candidates
      .filter((c) => c.jobId === jobId && c.analysisId)
      .map((c) => {
        const analysis = s.analyses.find((a) => a.id === c.analysisId)
        const result = analysis?.status === 'completed' ? analysis.result : null
        if (!result) return null
        return {
          candidateId: c.id,
          candidateName: c.name,
          resumeFileName: c.resumeFileName,
          analysisId: c.analysisId as string,
          overallScore: result.overallScore,
          requiredSkillsCoverage: result.breakdown.requiredSkills,
          preferredSkillsCoverage: result.breakdown.preferredSkills,
          relevantExperience: result.breakdown.relevantExperience,
          projectRelevance: result.breakdown.projectRelevance,
          education: result.breakdown.education,
          missingEvidence: result.skills
            .filter((sk) => sk.required && sk.status === 'not_demonstrated')
            .map((sk) => sk.skill),
          strengths: result.strengths
        } satisfies CompareCandidate
      })
      .filter((c): c is CompareCandidate => c !== null)
      .sort((a, b) => b.overallScore - a.overallScore)
  },

  // ----- Misc -----

  async getDashboardStats(): Promise<DashboardStats> {
    await delay(jitter(200, 400))
    resolveAllProcessing()
    const s = store()
    const completed = s.analyses.filter((a) => a.status === 'completed' && a.result)
    const average = completed.length
      ? Math.round(
          completed.reduce((sum, a) => sum + (a.result?.overallScore ?? 0), 0) / completed.length
        )
      : null
    return {
      jobsAnalysed: s.jobs.length,
      resumesProcessed: s.candidates.length,
      analysesCompleted: completed.length,
      averageMatchScore: average
    }
  },

  async health(): Promise<{ status: string; mode: 'mock' | 'live' }> {
    return { status: 'ok', mode: 'mock' }
  }
}

/** Resolve every processing analysis (used before reads). */
function resolveAllProcessing(): void {
  const s = store()
  for (const analysis of s.analyses) {
    if (analysis.status === 'processing') resolveAnalysis(analysis)
  }
}