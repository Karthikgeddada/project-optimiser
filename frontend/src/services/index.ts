import { mockApi } from './mock/mockApi'
import type { OptimiserApi } from './types'

/**
 * The application currently runs entirely on the mock service so the
 * frontend can be built, demoed and deployed to Vercel without a backend.
 *
 * Prompt 2 will provide a real REST implementation of `OptimiserApi`
 * (see services/api/endpoints.ts). To switch, import it here and assign
 * it instead of `mockApi` — no component or hook changes are required.
 */
export const USE_MOCK_API = true

export const api: OptimiserApi = mockApi

export type { OptimiserApi } from './types'