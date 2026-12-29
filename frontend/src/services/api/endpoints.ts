/**
 * Typed wrappers for the future Project Optimiser REST API.
 *
 * These functions are NOT used yet — the app runs on the mock service
 * (services/mock). They exist so that Prompt 2 can implement the real
 * `OptimiserApi` interface (services/types.ts) on top of them with minimal
 * new code, matching these planned endpoints:
 *
 *   POST   /api/v1/jobs/upload
 *   POST   /api/v1/resumes/upload
 *   POST   /api/v1/analyses
 *   GET    /api/v1/analyses/{analysis_id}
 *   GET    /api/v1/analyses
 *   GET    /api/v1/jobs
 *   GET    /api/v1/candidates
 *   GET    /api/v1/jobs/{job_id}/candidates
 *   DELETE /api/v1/resumes/{resume_id}
 *   GET    /api/v1/health
 */

import { apiRequest } from './client'
import type {
  Analysis,
  Candidate,
  Job,
  Paginated,
  UploadedResume
} from '../../types'
import type { StartAnalysisInput, StartedAnalysis } from '../types'

export const endpoints = {
  health: () => apiRequest<{ status: string }>('/api/v1/health'),

  uploadJobDescription: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return apiRequest<Job>('/api/v1/jobs/upload', { method: 'POST', body: form })
  },

  uploadResume: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return apiRequest<UploadedResume>('/api/v1/resumes/upload', {
      method: 'POST',
      body: form
    })
  },

  deleteResume: (resumeId: string) =>
    apiRequest<void>(`/api/v1/resumes/${resumeId}`, { method: 'DELETE' }),

  startAnalysis: (input: StartAnalysisInput) =>
    apiRequest<{ analyses: StartedAnalysis[] }>('/api/v1/analyses', {
      method: 'POST',
      body: input
    }),

  getAnalysis: (analysisId: string) =>
    apiRequest<Analysis>(`/api/v1/analyses/${analysisId}`),

  listAnalyses: (params?: { search?: string; status?: string; page?: number; pageSize?: number }) => {
    const query = new URLSearchParams()
    if (params?.search) query.set('search', params.search)
    if (params?.status && params.status !== 'all') query.set('status', params.status)
    if (params?.page) query.set('page', String(params.page))
    if (params?.pageSize) query.set('page_size', String(params.pageSize))
    const qs = query.toString()
    return apiRequest<Paginated<Analysis>>(`/api/v1/analyses${qs ? `?${qs}` : ''}`)
  },

  listJobs: (params?: { search?: string; status?: string }) => {
    const query = new URLSearchParams()
    if (params?.search) query.set('search', params.search)
    if (params?.status && params.status !== 'all') query.set('status', params.status)
    const qs = query.toString()
    return apiRequest<Job[]>(`/api/v1/jobs${qs ? `?${qs}` : ''}`)
  },

  getJob: (jobId: string) => apiRequest<Job>(`/api/v1/jobs/${jobId}`),

  listCandidates: (params?: { search?: string; jobId?: string }) => {
    const query = new URLSearchParams()
    if (params?.search) query.set('search', params.search)
    if (params?.jobId) query.set('job_id', params.jobId)
    const qs = query.toString()
    return apiRequest<Candidate[]>(`/api/v1/candidates${qs ? `?${qs}` : ''}`)
  },

  listJobCandidates: (jobId: string) =>
    apiRequest<Candidate[]>(`/api/v1/jobs/${jobId}/candidates`)
}