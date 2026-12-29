import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Bell, Info, LogOut, User } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { profileSchema, type ProfileInput } from '../../schemas'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Label } from '../../components/ui/label'

const NOTIFICATION_PREFS = [
  {
    key: 'analysisComplete',
    label: 'Analysis completed',
    description: 'Notify me when a resume scan finishes.'
  },
  {
    key: 'analysisFailed',
    label: 'Analysis failed',
    description: 'Notify me when a scan fails so I can retry it.'
  },
  {
    key: 'weeklyDigest',
    label: 'Weekly summary',
    description: 'A weekly digest of analyses and average match scores.'
  }
] as const

type NotificationKey = (typeof NOTIFICATION_PREFS)[number]['key']

export default function SettingsPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<Record<NotificationKey, boolean>>({
    analysisComplete: true,
    analysisFailed: true,
    weeklyDigest: false
  })

  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    values: { name: user?.name ?? '', email: user?.email ?? '' }
  })

  const onSubmit = form.handleSubmit(async () => {
    // Mock service — the real backend persists this via PATCH /api/v1/me.
    await new Promise((resolve) => setTimeout(resolve, 350))
    setSavedMessage('Profile saved (mock service — no data leaves this browser).')
  })

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Settings</h1>
        <p className="mt-0.5 text-sm text-muted">Profile, account and notification preferences.</p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-primary-600" aria-hidden />
            Profile
          </CardTitle>
          <CardDescription>How your name appears across the workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex max-w-md flex-col gap-4" noValidate>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-name">Full name</Label>
              <Input id="settings-name" {...form.register('name')} />
              {form.formState.errors.name ? (
                <p className="text-xs text-danger">{form.formState.errors.name.message}</p>
              ) : null}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-email">Email</Label>
              <Input id="settings-email" type="email" {...form.register('email')} />
              {form.formState.errors.email ? (
                <p className="text-xs text-danger">{form.formState.errors.email.message}</p>
              ) : null}
              <p className="text-xs text-muted">
                Changing your email requires re-verification once real authentication is connected.
              </p>
            </div>
            {savedMessage ? (
              <p className="rounded-[10px] bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                {savedMessage}
              </p>
            ) : null}
            <Button type="submit" disabled={form.formState.isSubmitting} className="w-fit">
              Save changes
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary-600" aria-hidden />
            Notifications
          </CardTitle>
          <CardDescription>Email notifications (simulated in this build).</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-line">
            {NOTIFICATION_PREFS.map((pref) => (
              <li key={pref.key} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium text-foreground">{pref.label}</p>
                  <p className="mt-0.5 text-xs text-muted">{pref.description}</p>
                </div>
                <label className="relative inline-flex cursor-pointer items-center">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={notifications[pref.key]}
                    onChange={(event) =>
                      setNotifications((prev) => ({ ...prev, [pref.key]: event.target.checked }))
                    }
                    aria-label={pref.label}
                  />
                  <span
                    className="h-6 w-11 rounded-full bg-neutral-200 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:bg-primary-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-300"
                    aria-hidden
                  />
                </label>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* About + sign out */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="h-4 w-4 text-primary-600" aria-hidden />
            About this build
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Project Optimiser frontend demo (v0.1.0). All data is generated by a local mock
            service and never leaves your browser. Authentication, uploads, scanning and
            reporting are simulated; Supabase and the analysis API will be connected in the next
            stage without changing this interface.
          </p>
          <Button variant="destructive" className="w-fit" onClick={() => void logout().then(() => navigate('/login'))}>
            <LogOut className="h-4 w-4" aria-hidden />
            Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}