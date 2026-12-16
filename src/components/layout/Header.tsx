import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  CheckCheck,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  WifiOff,
} from 'lucide-react';
import { USE_MOCKS } from '@/api/client';
import { useHeaderAlerts, useResolveAlert } from '@/features/dashboard/hooks';
import { useCan } from '@/hooks/useCan';
import { useUIStore, type HeaderNotification } from '@/stores/useUIStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { ROLE_LABELS } from '@/config/permissions';
import { DEMO_ROLES_ENABLED } from '@/config/features';
import type { UserRole } from '@/types';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';
import { formatShortDate } from '@/lib/format';
import { cn } from '@/lib/cn';

const ROLES: UserRole[] = ['admin', 'fleet_manager', 'dispatcher', 'driver'];

export function Header() {
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);
  const globalSearch = useUIStore((s) => s.globalSearch);
  const setGlobalSearch = useUIStore((s) => s.setGlobalSearch);
  const mockNotifications = useUIStore((s) => s.notifications);
  const readAlertIds = useUIStore((s) => s.readAlertIds);
  const markNotificationRead = useUIStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useUIStore((s) => s.markAllNotificationsRead);
  const simulateApiError = useUIStore((s) => s.simulateApiError);
  const setSimulateApiError = useUIStore((s) => s.setSimulateApiError);
  const addToast = useUIStore((s) => s.addToast);

  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const switchRole = useAuthStore((s) => s.switchRole);
  const logout = useAuthStore((s) => s.logout);
  const canViewDashboard = useCan('dashboard.view');

  const alertsQuery = useHeaderAlerts(!USE_MOCKS && isAuthenticated && canViewDashboard, 10);
  const resolveAlertMutation = useResolveAlert();
  const [resolvingAll, setResolvingAll] = useState(false);

  const notifications: HeaderNotification[] = useMemo(() => {
    if (USE_MOCKS) {
      return mockNotifications;
    }
    return (alertsQuery.data ?? []).map((a) => ({
      id: a.id,
      title: a.title,
      message: a.description,
      time: formatShortDate(a.createdAt),
      severity: a.severity,
      read: a.read || readAlertIds.includes(a.id),
      link:
        a.category === 'maintenance'
          ? '/maintenance'
          : a.category === 'fuel'
            ? '/fuel'
            : a.category === 'document'
              ? '/fleet'
              : '/transportations',
    }));
  }, [mockNotifications, alertsQuery.data, readAlertIds]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleResolveSingle = (notifId: string, title: string) => {
    markNotificationRead(notifId);
    if (USE_MOCKS) {
      addToast({
        title: 'Alert dismissed',
        description: title,
        variant: 'info',
      });
      return;
    }

    resolveAlertMutation.mutate(notifId, {
      onSuccess: () => {
        addToast({
          title: 'Alert resolved',
          description: `${title} persisted as resolved across all sessions.`,
          variant: 'success',
        });
      },
      onError: (err) => {
        addToast({
          title: 'Failed to resolve alert',
          description: err instanceof Error ? err.message : 'Please retry.',
          variant: 'error',
        });
      },
    });
  };

  const handleResolveAll = async () => {
    const ids = notifications.filter((n) => !n.read).map((n) => n.id);
    if (ids.length === 0) return;

    markAllNotificationsRead(ids);
    if (USE_MOCKS) return;

    setResolvingAll(true);
    try {
      await Promise.all(ids.map((id) => resolveAlertMutation.mutateAsync(id)));
      addToast({
        title: 'All alerts resolved',
        description: `Resolved ${ids.length} open alert${ids.length === 1 ? '' : 's'}.`,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Some alerts could not be resolved',
        description: err instanceof Error ? err.message : 'Please retry.',
        variant: 'error',
      });
    } finally {
      setResolvingAll(false);
    }
  };

  useKeyboardShortcut({ key: 'k', metaOrCtrl: true }, (e) => {
    e.preventDefault();
    searchInputRef.current?.focus();
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleRoleSwitch = async (role: UserRole) => {
    if (!DEMO_ROLES_ENABLED) return;
    try {
      await switchRole(role);
      setUserMenuOpen(false);
      addToast({
        title: `Switched role to ${ROLE_LABELS[role]}`,
        description: 'Navigation and action permissions updated immediately.',
        variant: 'info',
      });
    } catch (err) {
      addToast({
        title: 'Role switch failed',
        description:
          err instanceof Error ? err.message : 'Unable to authenticate seeded role account.',
        variant: 'error',
      });
    }
  };

  return (
    <header className="flex items-center justify-between gap-3 border-b border-border/80 px-4 py-3.5 sm:px-6">
      {/* Left: Mobile drawer button + Brand */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-subtle text-ink transition-colors hover:bg-brand-100 hover:text-brand-700 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link to="/app" className="group flex items-center gap-2.5 focus:outline-none">
          <img
            src="/Waygrid.jpeg"
            alt="Waygrid logo"
            width={40}
            height={40}
            className="h-10 w-10 rounded-2xl object-cover shadow-pill transition-transform group-hover:scale-105"
          />
          <div className="leading-none">
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold tracking-tight text-ink">Waygrid</span>
              <span
                title="Operations Live"
                className="inline-block h-2 w-2 rounded-full bg-lime-400 ring-2 ring-lime-400/30"
              />
            </div>
            <span className="hidden text-[11px] font-medium text-muted sm:block">
              Fleet &amp; Logistics OS
            </span>
          </div>
        </Link>
      </div>

      {/* Center: Global Search */}
      <div className="hidden flex-1 max-w-md md:block">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && globalSearch.trim()) {
                navigate(`/fleet?q=${encodeURIComponent(globalSearch.trim())}`);
              }
            }}
            placeholder="Search trucks, shipments, drivers..."
            aria-label="Global search"
            className="haulora-input rounded-full bg-subtle/80 pl-10 pr-14 py-2 text-sm border-transparent focus:bg-card"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-semibold text-muted">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        {/* Demo quick-role switcher (dev / explicitly enabled only) */}
        {DEMO_ROLES_ENABLED && user && (
          <div className="hidden xl:flex items-center gap-1 rounded-full border border-border bg-subtle p-1">
            {ROLES.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => handleRoleSwitch(role)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all',
                  user.role === role
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-muted hover:text-ink',
                )}
              >
                {ROLE_LABELS[role]}
              </button>
            ))}
          </div>
        )}

        {/* Theme toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-subtle text-ink transition-colors hover:bg-brand-100 hover:text-brand-700 dark:hover:bg-brand-950/60 dark:hover:text-brand-300"
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        {/* Notifications popover */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={notifOpen}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-subtle text-ink transition-colors hover:bg-brand-100 hover:text-brand-700 dark:hover:bg-brand-950/60 dark:hover:text-brand-300"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="animate-fade-in absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-2xl border border-border bg-card shadow-shell overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-ink">Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={unreadCount === 0 || resolvingAll}
                  onClick={() => void handleResolveAll()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400 disabled:opacity-40"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  {resolvingAll ? 'Resolving...' : 'Resolve all'}
                </button>
              </div>

              <ul className="max-h-80 divide-y divide-border overflow-y-auto scrollbar-thin">
                {notifications.length === 0 ? (
                  <li className="px-4 py-6 text-center text-xs text-muted">
                    No active notifications.
                  </li>
                ) : (
                  notifications.map((notif) => (
                    <li
                      key={notif.id}
                      className={cn(
                        'flex items-start gap-2 px-4 py-3 transition-colors hover:bg-subtle/70',
                        !notif.read && 'bg-brand-50/40 dark:bg-brand-950/20',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          markNotificationRead(notif.id);
                          setNotifOpen(false);
                          if (notif.link) navigate(notif.link);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-ink">{notif.title}</p>
                          <span className="shrink-0 text-[10px] text-muted">{notif.time}</span>
                        </div>
                        <p className="mt-1 text-xs text-muted">{notif.message}</p>
                      </button>

                      {!notif.read && (
                        <button
                          type="button"
                          disabled={resolveAlertMutation.isPending}
                          onClick={() => handleResolveSingle(notif.id, notif.title)}
                          title="Resolve & dismiss alert"
                          aria-label={`Resolve ${notif.title}`}
                          className="mt-0.5 shrink-0 rounded-lg border border-border bg-card p-1 text-muted transition-colors hover:border-lime-500 hover:bg-lime-50 hover:text-lime-700 dark:hover:bg-lime-950/50 dark:hover:text-lime-300 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>

        {/* User Menu */}
        <div ref={userMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setUserMenuOpen((o) => !o)}
            aria-expanded={userMenuOpen}
            aria-label="User menu"
            className="flex items-center gap-2.5 rounded-full border border-border bg-subtle py-1 pl-1 pr-3 transition-colors hover:border-brand-300"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
              {user?.avatarInitials ?? 'HL'}
            </div>
            <div className="hidden text-left sm:block leading-tight">
              <p className="text-xs font-semibold text-ink">{user?.name ?? 'Guest'}</p>
              <p className="text-[10px] font-medium text-muted">
                {user ? ROLE_LABELS[user.role] : 'Signed out'}
              </p>
            </div>
          </button>

          {userMenuOpen && (
            <div className="animate-fade-in absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-border bg-card p-2 shadow-shell">
              {user && (
                <div className="border-b border-border px-3 py-2.5">
                  <p className="text-sm font-semibold text-ink">{user.name}</p>
                  <p className="text-xs text-muted truncate">{user.email}</p>
                </div>
              )}

              {DEMO_ROLES_ENABLED && (
                <div className="border-b border-border py-2">
                  <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Switch Demo Role (RBAC)
                  </p>
                  <div className="space-y-0.5">
                    {ROLES.map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => handleRoleSwitch(role)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs font-medium transition-colors',
                          user?.role === role
                            ? 'bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-200'
                            : 'text-ink hover:bg-subtle',
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
                          {ROLE_LABELS[role]}
                        </span>
                        {user?.role === role && (
                          <span className="h-2 w-2 rounded-full bg-lime-500" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {USE_MOCKS && (
                <div className="border-b border-border py-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSimulateApiError(!simulateApiError);
                      addToast({
                        title: !simulateApiError
                          ? 'API Error Simulation Enabled'
                          : 'API Error Simulation Disabled',
                        description: !simulateApiError
                          ? 'Mock API queries will return errors to verify error states.'
                          : 'Normal mock API responses restored.',
                        variant: !simulateApiError ? 'warning' : 'success',
                      });
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-subtle"
                  >
                    <span className="flex items-center gap-2">
                      <WifiOff className="h-3.5 w-3.5 text-amber-500" />
                      Simulate API Error
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                        simulateApiError
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-subtle text-muted',
                      )}
                    >
                      {simulateApiError ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    void logout().then(() => {
                      setUserMenuOpen(false);
                      navigate('/login');
                    });
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
