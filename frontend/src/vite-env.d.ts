/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Project Optimiser FastAPI backend. */
  readonly VITE_API_BASE_URL?: string
  /** Supabase project URL + anon key (safe for the browser). */
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Set to "true" to run the app on the in-browser mock service. */
  readonly VITE_USE_MOCK_API?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
