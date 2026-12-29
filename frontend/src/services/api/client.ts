/**
 * Central HTTP client for the future Project Optimiser backend.
 *
 * The base URL is configured through the VITE_API_BASE_URL environment
 * variable. This client is intentionally isolated: the mock service does
 * not use it, and every future real-API call goes through it.
 */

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
  method?: 'GET' | 'POST' | 'DELETE'
  /** JSON body (will be serialized) or FormData for uploads. */
  body?: unknown
  signal?: AbortSignal
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options

  const init: RequestInit = {
    method,
    signal,
    headers:
      body instanceof FormData
        ? undefined
        : body !== undefined
          ? { 'Content-Type': 'application/json' }
          : undefined
  }
  if (body !== undefined) {
    init.body = body instanceof FormData ? body : JSON.stringify(body)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, init)

  if (!response.ok) {
    let detail = response.statusText
    try {
      const errorBody = (await response.json()) as { detail?: string; message?: string }
      detail = errorBody.detail ?? errorBody.message ?? detail
    } catch {
      // keep statusText as the message
    }
    throw new ApiError(response.status, `API error ${response.status}: ${detail}`)
  }

  return (await response.json()) as T
}