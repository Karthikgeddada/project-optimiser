/**
 * Authentication context.
 *
 * Mock mode (VITE_USE_MOCK_API=true): the previous in-browser auth.
 * Live mode (default): Supabase Auth - the session is resolved once on
 * mount and kept fresh through onAuthStateChange. Components are
 * unchanged: they consume this hook, never the services directly.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, USE_MOCK_API } from '../services'
import { supabase } from '../lib/supabase'
import type { AuthUser } from '../types'

interface AuthContextValue {
  user: AuthUser | null
  isInitializing: boolean
  login(email: string, password: string): Promise<void>
  register(name: string, email: string, password: string): Promise<void>
  logout(): Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const AUTH_KEY = 'po-auth-user'

function readMockUser(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(AUTH_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    USE_MOCK_API ? readMockUser() : null
  )
  const [isInitializing, setIsInitializing] = useState(!USE_MOCK_API)

  // Live mode: resolve the session once, then follow auth state changes.
  useEffect(() => {
    if (USE_MOCK_API || !supabase) {
      setIsInitializing(false)
      return
    }
    let active = true

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      if (data.session?.user) {
        const email = data.session.user.email ?? ''
        const metadataName =
          typeof data.session.user.user_metadata?.name === 'string'
            ? data.session.user.user_metadata.name
            : ''
        setUser({
          id: data.session.user.id,
          email,
          name: metadataName || email.split('@')[0]
        })
      } else {
        setUser(null)
      }
      setIsInitializing(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      if (session?.user) {
        const email = session.user.email ?? ''
        const metadataName =
          typeof session.user.user_metadata?.name === 'string'
            ? session.user.user_metadata.name
            : ''
        setUser({
          id: session.user.id,
          email,
          name: metadataName || email.split('@')[0]
        })
      } else {
        setUser(null)
      }
      setIsInitializing(false)
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const nextUser = await api.login({ email, password })
    if (USE_MOCK_API) setUser(nextUser)
    // Live mode: onAuthStateChange sets the user from the session.
  }, [])

  const register = useCallback(async (name: string, email: string, password: string) => {
    const nextUser = await api.register({ name, email, password })
    if (USE_MOCK_API) setUser(nextUser)
  }, [])

  const logout = useCallback(async () => {
    await api.logout()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, isInitializing, login, register, logout }),
    [user, isInitializing, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
