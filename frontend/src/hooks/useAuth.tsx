/**
 * Authentication context.
 *
 * MOCK AUTHENTICATION: this provider talks to the mock service only.
 * Real Supabase authentication will replace the mock login/register/
 * logout calls in Prompt 2 without any component changes, because every
 * consumer uses this hook rather than the service directly.
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { api } from '../services'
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = window.localStorage.getItem(AUTH_KEY)
      return raw ? (JSON.parse(raw) as AuthUser) : null
    } catch {
      return null
    }
  })
  const [isInitializing] = useState(false)

  const login = useCallback(async (email: string, password: string) => {
    const nextUser = await api.login({ email, password })
    setUser(nextUser)
  }, [])

  const register = useCallback(async (name: string, email: string, password: string) => {
    const nextUser = await api.register({ name, email, password })
    setUser(nextUser)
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