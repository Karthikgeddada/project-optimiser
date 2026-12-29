import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Briefcase,
  ChevronsLeft,
  ChevronsRight,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  ScanSearch,
  Settings,
  Users,
  X
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { initials } from '../../lib/utils'
import { cn } from '../../lib/utils'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/analysis/new', label: 'New Analysis', icon: ScanSearch },
  { to: '/jobs', label: 'Jobs', icon: Briefcase },
  { to: '/candidates', label: 'Candidates', icon: Users },
  { to: '/analyses', label: 'Analysis History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings }
]

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary-600 text-white shadow-sm">
        <ListChecks className="h-5 w-5" aria-hidden />
      </div>
      {!collapsed && (
        <div className="whitespace-nowrap">
          <p className="text-sm font-semibold leading-tight text-foreground">Project Optimiser</p>
          <p className="text-[11px] leading-tight text-muted">Resume · Job matching</p>
        </div>
      )}
    </div>
  )
}

function NavLinks({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-1 px-3 py-4">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          title={collapsed ? label : undefined}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm transition-colors',
              collapsed && 'justify-center px-2',
              isActive
                ? 'bg-primary-50 font-medium text-primary-700'
                : 'text-muted hover:bg-neutral-100 hover:text-foreground'
            )
          }
        >
          <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
          {!collapsed && <span className="truncate">{label}</span>}
        </NavLink>
      ))}
    </nav>
  )
}

export default function AppLayout() {
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  // Close the mobile sidebar whenever the route changes.
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const sidebarWidth = collapsed ? 'lg:w-20' : 'lg:w-64'

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur lg:hidden">
        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-[10px] text-foreground hover:bg-neutral-100"
          aria-label="Open navigation"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>
        <Brand collapsed={false} />
        <div className="w-10" aria-hidden />
      </header>

      {/* Mobile overlay sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/30"
            aria-hidden
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col border-r border-line bg-surface shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <Brand collapsed={false} />
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-[10px] text-muted hover:bg-neutral-100"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <NavLinks collapsed={false} onNavigate={() => setMobileOpen(false)} />
            <UserBlock />
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex',
          sidebarWidth
        )}
      >
        <div className={cn('flex h-14 items-center border-b border-line', collapsed ? 'justify-center px-2' : 'px-4')}>
          <Brand collapsed={collapsed} />
        </div>
        <NavLinks collapsed={collapsed} />
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="mx-3 mb-2 hidden items-center gap-2 rounded-[10px] px-3 py-2 text-xs text-muted hover:bg-neutral-100 lg:flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight className="mx-auto h-4 w-4" aria-hidden /> : (
            <>
              <ChevronsLeft className="h-4 w-4" aria-hidden />
              <span>Collapse</span>
            </>
          )}
        </button>
        <UserBlock collapsed={collapsed} />
      </aside>

      {/* Main content */}
      <main className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-20' : 'lg:pl-64')}>
        <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-8">
          <Outlet />
        </div>
      </main>
    </div>
  )

  function UserBlock({ collapsed: sidebarCollapsed = false }: { collapsed?: boolean }) {
    if (!user) return null
    return (
      <div className={cn('border-t border-line p-3', sidebarCollapsed && 'px-2')}>
        <div className={cn('flex items-center gap-3', sidebarCollapsed && 'justify-center')}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-600 text-xs font-semibold text-white">
            {initials(user.name)}
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-muted hover:bg-red-50 hover:text-danger"
          >
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    )
  }
}