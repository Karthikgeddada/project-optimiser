/**
 * Central HTTP client for the Project Optimiser backend.
 *
 * - Base URL comes from VITE_API_BASE_URL.
 * - Every request carries the Supabase access token when a session exists.
 * - Backend errors are normalised to ApiError with a readable message.
 */

import { supabase } from '../../lib/supabase'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE' | 'PATCH'
  /** JSON body (will be serialized) or FormData for uploads. */
  body?: unknown
  signal?: AbortSignal
}

async function authHeader(): Promise<Record<string, string>> {
  if (!supabase) return {}
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options
  const headers = await authHeader()
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
  }

  const init: RequestInit = {
    method,
    signal,
    headers: Object.keys(headers).length > 0 ? headers : undefined
  }
  if (body !== undefined) {
    init.body = body instanceof FormData ? body : JSON.stringify(body)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, init)

  if (!response.ok) {
    let detail = response.statusText
    try {
      const errorBody = (await response.json()) as {
        error?: { message?: string }
        detail?: string
        message?: string
      }
      detail = errorBody.error?.message ?? errorBody.detail ?? errorBody.message ?? detail
    } catch {
      // keep statusText as the message
    }
    throw new ApiError(response.status, detail)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}
