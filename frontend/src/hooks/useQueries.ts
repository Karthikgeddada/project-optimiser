/**
 * TanStack Query hooks — the only data-access layer used by pages.
 * Swap the service behind `api` (services/index.ts) and every hook keeps
 * working unchanged.
 */

import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { api } from '../services'
import type {
  Analysis,
  Candidate,
  CompareCandidate,
  DashboardStats,
  Job,
  Paginated
} from '../types'
import type { ListAnalysesParams } from '../services/types'

export function useDashboardStats(): UseQueryResult<DashboardStats, Error> {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.getDashboardStats()
  })
}

export function useJobs(params?: { search?: string; status?: 'all' | 'active' | 'archived' }): UseQueryResult<Job[], Error> {
  return useQuery({
    queryKey: ['jobs', params?.search ?? '', params?.status ?? 'all'],
    queryFn: () => api.listJobs(params)
  })
}

export function useJob(jobId: string | undefined): UseQueryResult<Job, Error> {
  return useQuery({
    queryKey: ['job', jobId],
    queryFn: () => api.getJob(jobId as string),
    enabled: Boolean(jobId)
  })
}

export function useCandidates(
  params?: { search?: string; jobId?: string }
): UseQueryResult<Candidate[], Error> {
  return useQuery({
    queryKey: ['candidates', params?.search ?? '', params?.jobId ?? ''],
    queryFn: () => api.listCandidates(params)
  })
}

export function useAnalyses(params: ListAnalysesParams): UseQueryResult<Paginated<Analysis>, Error> {
  return useQuery({
    queryKey: [
      'analyses',
      params.search ?? '',
      params.status ?? 'all',
      params.page ?? 1,
      params.pageSize ?? 20
    ],
    queryFn: () => api.listAnalyses(params)
  })
}

/**
 * Analysis polling hook — while the analysis is processing it refetches
 * frequently; once finished it stops. This mirrors the future backend
 * status-polling contract.
 */
export function useAnalysis(analysisId: string | undefined): UseQueryResult<Analysis, Error> {
  return useQuery({
    queryKey: ['analysis', analysisId],
    queryFn: () => api.getAnalysis(analysisId as string),
    enabled: Boolean(analysisId),
    refetchInterval: (query) =>
      query.state.data?.status === 'processing' ? 800 : false
  })
}

export function useComparison(
  jobId: string | undefined
): UseQueryResult<CompareCandidate[], Error> {
  return useQuery({
    queryKey: ['comparison', jobId],
    queryFn: () => api.compareCandidates(jobId as string),
    enabled: Boolean(jobId)
  })
}