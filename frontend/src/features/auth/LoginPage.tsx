import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, FileSearch, ListChecks, Lock, Mail, Scale, User } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput
} from '../../schemas'
import { Button } from '../../components/ui/button'
import { Card, CardContent } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Label } from '../../components/ui/label'

type Mode = 'login' | 'register' | 'forgot'

const PRODUCT_POINTS = [
  {
    icon: FileSearch,
    title: 'Upload once, compare fairly',
    text: 'Add a job description and any number of resumes — every candidate is scored against the same requirements.'
  },
  {
    icon: Scale,
    title: 'Evidence over impressions',
    text: 'Each skill is marked as demonstrated, related or not evidenced in the resume — nothing is assumed.'
  },
  {
    icon: CheckCircle2,
    title: 'Decision support, not decisions',
    text: 'Match scores guide recruiter attention; they never make the hiring call.'
  }
]

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="text-xs text-danger">{message}</p>
}

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [authError, setAuthError] = useState<string | null>(null)
  const [forgotSent, setForgotSent] = useState<string | null>(null)
  const { login, register: registerUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const loginForm = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' }
  })
  const registerForm = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' }
  })
  const forgotForm = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' }
  })

  const handleLogin = loginForm.handleSubmit(async (values) => {
    setAuthError(null)
    try {
      await login(values.email, values.password)
      navigate(from, { replace: true })
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Sign-in failed. Please try again.')
    }
  })

  const handleRegister = registerForm.handleSubmit(async (values) => {
    setAuthError(null)
    try {
      await registerUser(values.name, values.email, values.password)
      navigate(from, { replace: true })
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Registration failed. Please try again.')
    }
  })

  const handleForgot = forgotForm.handleSubmit(async (values) => {
    setAuthError(null)
    try {
      // Mock service — the real backend will send an actual reset email.
      const { api } = await import('../../services')
      const { message } = await api.forgotPassword(values.email)
      setForgotSent(message)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not process the request.')
    }
  })

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between bg-primary-600 p-10 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white/15">
            <ListChecks className="h-5 w-5" aria-hidden />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight">Project Optimiser</p>
            <p className="text-[11px] leading-tight text-white/70">Resume · Job matching</p>
          </div>
        </div>

        <div className="max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">
            Resume-to-role matching, done properly.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/80">
            Project Optimiser helps recruiters evaluate resumes against job descriptions with
            evidence-based match reports — built to support decisions, never to make them.
          </p>
          <ul className="mt-8 flex flex-col gap-5">
            {PRODUCT_POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white/15">
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </div>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-white/70">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-white/60">
          Decision-support tool for recruitment teams. Scores are indicative, never a hiring verdict.
        </p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          {/* Mobile brand */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-600 text-white">
              <ListChecks className="h-5 w-5" aria-hidden />
            </div>
            <p className="text-sm font-semibold text-foreground">Project Optimiser</p>
          </div>

          <Card>
            <CardContent className="p-8">
              {mode === 'login' ? (
                <>
                  <h2 className="text-xl font-semibold text-foreground">Welcome back</h2>
                  <p className="mt-1 text-sm text-muted">Sign in to your recruiter workspace.</p>

                  <form onSubmit={handleLogin} className="mt-6 flex flex-col gap-4" noValidate>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="login-email">Email</Label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                        <Input
                          id="login-email"
                          type="email"
                          placeholder="you@company.com"
                          autoComplete="email"
                          className="pl-9"
                          {...loginForm.register('email')}
                        />
                      </div>
                      <FieldError message={loginForm.formState.errors.email?.message} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="login-password">Password</Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                        <Input
                          id="login-password"
                          type="password"
                          placeholder="••••••••"
                          autoComplete="current-password"
                          className="pl-9"
                          {...loginForm.register('password')}
                        />
                      </div>
                      <FieldError message={loginForm.formState.errors.password?.message} />
                    </div>

                    {authError ? <p className="text-sm text-danger">{authError}</p> : null}

                    <Button type="submit" size="lg" disabled={loginForm.formState.isSubmitting}>
                      {loginForm.formState.isSubmitting ? 'Signing in…' : 'Sign in'}
                    </Button>
                  </form>

                  <div className="mt-4 flex items-center justify-between text-sm">
                    <button
                      type="button"
                      className="text-primary-600 hover:underline"
                      onClick={() => {
                        setMode('forgot')
                        setAuthError(null)
                      }}
                    >
                      Forgot password?
                    </button>
                    <button
                      type="button"
                      className="font-medium text-primary-600 hover:underline"
                      onClick={() => {
                        setMode('register')
                        setAuthError(null)
                      }}
                    >
                      Create account
                    </button>
                  </div>
                </>
              ) : mode === 'register' ? (
                <>
                  <h2 className="text-xl font-semibold text-foreground">Create your account</h2>
                  <p className="mt-1 text-sm text-muted">Set up a recruiter workspace in seconds.</p>

                  <form onSubmit={handleRegister} className="mt-6 flex flex-col gap-4" noValidate>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="register-name">Full name</Label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                        <Input
                          id="register-name"
                          placeholder="Alex Morgan"
                          autoComplete="name"
                          className="pl-9"
                          {...registerForm.register('name')}
                        />
                      </div>
                      <FieldError message={registerForm.formState.errors.name?.message} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="register-email">Email</Label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                        <Input
                          id="register-email"
                          type="email"
                          placeholder="you@company.com"
                          autoComplete="email"
                          className="pl-9"
                          {...registerForm.register('email')}
                        />
                      </div>
                      <FieldError message={registerForm.formState.errors.email?.message} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="register-password">Password</Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                        <Input
                          id="register-password"
                          type="password"
                          placeholder="At least 8 characters"
                          autoComplete="new-password"
                          className="pl-9"
                          {...registerForm.register('password')}
                        />
                      </div>
                      <FieldError message={registerForm.formState.errors.password?.message} />
                    </div>

                    {authError ? <p className="text-sm text-danger">{authError}</p> : null}

                    <Button type="submit" size="lg" disabled={registerForm.formState.isSubmitting}>
                      {registerForm.formState.isSubmitting ? 'Creating account…' : 'Create account'}
                    </Button>
                  </form>

                  <p className="mt-4 text-sm text-muted">
                    Already have an account?{' '}
                    <button
                      type="button"
                      className="font-medium text-primary-600 hover:underline"
                      onClick={() => {
                        setMode('login')
                        setAuthError(null)
                      }}
                    >
                      Sign in
                    </button>
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-xl font-semibold text-foreground">Reset your password</h2>
                  <p className="mt-1 text-sm text-muted">
                    Enter your email and we will send you a reset link.
                  </p>

                  <form onSubmit={handleForgot} className="mt-6 flex flex-col gap-4" noValidate>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="forgot-email">Email</Label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                        <Input
                          id="forgot-email"
                          type="email"
                          placeholder="you@company.com"
                          autoComplete="email"
                          className="pl-9"
                          {...forgotForm.register('email')}
                        />
                      </div>
                      <FieldError message={forgotForm.formState.errors.email?.message} />
                    </div>

                    {authError ? <p className="text-sm text-danger">{authError}</p> : null}
                    {forgotSent ? (
                      <p className="rounded-[10px] bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                        {forgotSent}
                      </p>
                    ) : null}

                    <Button type="submit" size="lg" disabled={forgotForm.formState.isSubmitting}>
                      {forgotForm.formState.isSubmitting ? 'Sending…' : 'Send reset link'}
                    </Button>
                  </form>

                  <p className="mt-4 text-sm text-muted">
                    <button
                      type="button"
                      className="font-medium text-primary-600 hover:underline"
                      onClick={() => {
                        setMode('login')
                        setAuthError(null)
                        setForgotSent(null)
                      }}
                    >
                      Back to sign in
                    </button>
                  </p>
                </>
              )}

              <p className="mt-6 rounded-[10px] bg-primary-50/70 px-3 py-2 text-xs leading-relaxed text-muted">
                Demo build note: authentication is simulated with a mock service — any valid
                email and an 8+ character password will sign you in. Supabase authentication will
                replace it in the next stage without changing this interface.
              </p>
            </CardContent>
          </Card>

          <p className="mt-6 text-center text-xs text-muted">
            By continuing you agree to use match reports as decision support only.{' '}
            <Link to="/login" className="text-primary-600 hover:underline">
              Learn more
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}