/**
 * Service switch for the whole application.
 *
 * - liveApi: FastAPI backend + Supabase Auth (default).
 * - mockApi: in-browser demo service, still handy for local UI work;
 *   enable it with VITE_USE_MOCK_API=true.
 */

import { liveApi } from './api/liveApi'
import { mockApi } from './mock/mockApi'
import type { OptimiserApi } from './types'

export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === 'true'

export const api: OptimiserApi = USE_MOCK_API ? mockApi : liveApi

export type { OptimiserApi } from './types'
