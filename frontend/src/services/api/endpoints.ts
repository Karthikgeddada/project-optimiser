/**
 * Typed wrappers for the Project Optimiser REST API (FastAPI backend).
 *
 *   GET    /api/v1/health
 *   GET    /api/v1/auth/me
 *   POST   /api/v1/jobs/upload          POST /api/v1/jobs/text (pasted plain text)
 *   GET /api/v1/jobs[?status=]
 *   GET    /api/v1/jobs/{job_id}        DELETE /api/v1/jobs/{job_id} (archive)
 *   POST   /api/v1/resumes/upload       GET /api/v1/resumes
 *   DELETE /api/v1/resumes/{resume_id}
 *   POST   /api/v1/analyses             (202; batch resume_ids)
 *   GET    /api/v1/analyses             GET /api/v1/analyses/{analysis_id}
 *   POST   /api/v1/analyses/{id}/cancel
 *   GET    /api/v1/candidates           GET /api/v1/jobs/{job_id}/candidates
 *   GET    /api/v1/jobs/{job_id}/comparison
 */

import { apiRequest } from './client'
import type {
  Analysis,
  Candidate,
  CompareCandidate,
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

  createJobFromText: (text: string) =>
    apiRequest<Job>('/api/v1/jobs/text', { method: 'POST', body: { text } }),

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

  deleteJob: (jobId: string) =>
    apiRequest<Job>(`/api/v1/jobs/${jobId}`, { method: 'DELETE' }),

  startAnalysis: (input: StartAnalysisInput) =>
    apiRequest<{ analyses: StartedAnalysis[] }>('/api/v1/analyses', {
      method: 'POST',
      body: { job_id: input.jobId, resume_ids: input.resumeIds }
    }),

  getAnalysis: (analysisId: string) =>
    apiRequest<Analysis>(`/api/v1/analyses/${analysisId}`),

  cancelAnalysis: (analysisId: string) =>
    apiRequest<{ id: string; status: string }>(
      `/api/v1/analyses/${analysisId}/cancel`,
      { method: 'POST' }
    ),

  listAnalyses: (params?: {
    search?: string
    status?: string
    page?: number
    pageSize?: number
  }) => {
    const query = new URLSearchParams()
    if (params?.search) query.set('search', params.search)
    if (params?.status && params.status !== 'all') query.set('status', params.status)
    if (params?.page) query.set('page', String(params.page))
    if (params?.pageSize) query.set('pageSize', String(params.pageSize))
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
    if (params?.jobId) query.set('jobId', params.jobId)
    const qs = query.toString()
    return apiRequest<Candidate[]>(`/api/v1/candidates${qs ? `?${qs}` : ''}`)
  },

  listJobCandidates: (jobId: string) =>
    apiRequest<Candidate[]>(`/api/v1/jobs/${jobId}/candidates`),

  compareCandidates: (jobId: string) =>
    apiRequest<CompareCandidate[]>(`/api/v1/jobs/${jobId}/comparison`)
}
