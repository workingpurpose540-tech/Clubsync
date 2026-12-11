import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Avatar } from '../ui/Avatar';

function ClubSyncLogoMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="0.5"
        y="0.5"
        width="27"
        height="27"
        rx="6.5"
        fill="#151016"
        stroke="rgba(255,255,255,0.14)"
      />
      <path
        d="M8.5 14C8.5 10.9624 10.9624 8.5 14 8.5H19.5V11.75H14C12.7574 11.75 11.75 12.7574 11.75 14C11.75 15.2426 12.7574 16.25 14 16.25H19.5V19.5H14C10.9624 19.5 8.5 17.0376 8.5 14Z"
        fill="#FAF7FA"
      />
      <circle cx="18.25" cy="14" r="1.75" fill="#EC4899" />
    </svg>
  );
}

export function AppShell() {
  const {
    currentUser,
    settings,
    events,
    tasks,
    blockers,
    logout,
    toast,
    dismissToast,
  } = useWorkspace();
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openBlockersCount = useMemo(
    () => blockers.filter((b) => b.status !== 'Resolved').length,
    [blockers]
  );

  const activeTasksCount = useMemo(
    () => tasks.filter((t) => t.status !== 'Completed').length,
    [tasks]
  );

  const navItems = useMemo(
    () => [
      { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true, count: null },
      { to: '/app/events', label: 'Events', icon: CalendarDays, end: false, count: events.length },
      { to: '/app/tasks', label: 'Tasks', icon: CheckSquare, end: false, count: activeTasksCount },
      { to: '/app/team', label: 'Team', icon: Users, end: false, count: null },
      {
        to: '/app/blockers',
        label: 'Blockers',
        icon: AlertTriangle,
        end: false,
        count: openBlockersCount > 0 ? openBlockersCount : null,
      },
      { to: '/app/settings', label: 'Settings', icon: Settings, end: false, count: null },
    ],
    [activeTasksCount, events.length, openBlockersCount]
  );

  const headerContext = useMemo(() => {
    const path = location.pathname;
    if (path === '/app' || path === '/app/' || path === '/dashboard') {
      return {
        breadcrumbs: ['ClubSync', 'Dashboard'],
        ctaLabel: 'Create Event',
        ctaAction: () => navigate('/app/events?create=1'),
      };
    }
    if (path === '/app/events' || path === '/events') {
      return {
        breadcrumbs: ['ClubSync', 'Events'],
        ctaLabel: 'Create Event',
        ctaAction: () => navigate('/app/events?create=1'),
      };
    }
    if (path.startsWith('/app/events/') || path.startsWith('/events/')) {
      const id = path.replace(/^\/app\/events\//, '').replace(/^\/events\//, '');
      const event = events.find((e) => e.id === id);
      return {
        breadcrumbs: ['ClubSync', 'Events', event ? event.name : 'Event Details'],
        ctaLabel: 'Add Task',
        ctaAction: () => navigate(`/app/tasks?create=1&eventId=${encodeURIComponent(id)}`),
      };
    }
    if (path === '/app/tasks' || path === '/tasks') {
      return {
        breadcrumbs: ['ClubSync', 'Tasks'],
        ctaLabel: 'Add Task',
        ctaAction: () => navigate('/app/tasks?create=1'),
      };
    }
    if (path === '/app/team' || path === '/team') {
      return {
        breadcrumbs: ['ClubSync', 'Team'],
        ctaLabel: 'Add Member',
        ctaAction: () => navigate('/app/team?create=1'),
      };
    }
    if (path === '/app/blockers' || path === '/blockers') {
      return {
        breadcrumbs: ['ClubSync', 'Blockers'],
        ctaLabel: 'Report Blocker',
        ctaAction: () => navigate('/app/blockers?create=1'),
      };
    }
    if (path === '/app/settings' || path === '/settings') {
      return {
        breadcrumbs: ['ClubSync', 'Settings'],
        ctaLabel: 'View Events',
        ctaAction: () => navigate('/app/events'),
      };
    }
    return {
      breadcrumbs: ['ClubSync'],
      ctaLabel: 'Create Event',
      ctaAction: () => navigate('/app/events?create=1'),
    };
  }, [events, location.pathname, navigate]);

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    navigate('/auth');
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#151016] text-[#FAF7FA] select-none">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <NavLink
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-3 text-[#FAF7FA] whitespace-nowrap shrink-0"
        >
          <ClubSyncLogoMark />
          <span className="font-display text-lg font-bold tracking-tight">ClubSync</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden h-9 w-9 rounded-lg text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Club Workspace Label */}
      <div className="px-5 py-4 border-b border-white/10">
        <p className="text-xs text-[#A8A0AA] truncate">{settings.university}</p>
        <p className="mt-0.5 text-sm font-medium text-[#FAF7FA] truncate">
          {settings.clubName}
        </p>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Primary" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `group flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap border ${
                  isActive
                    ? 'bg-[#EC4899]/15 text-[#FAF7FA] border-[#EC4899]/45 shadow-[0_2px_14px_rgba(236,72,153,0.12)]'
                    : 'text-[#A8A0AA] border-transparent hover:text-[#FAF7FA] hover:bg-white/[0.045]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#F472B6]' : 'text-[#A8A0AA] group-hover:text-[#FAF7FA]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== null && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        item.label === 'Blockers'
                          ? 'text-rose-400'
                          : isActive
                            ? 'text-[#F9A8D4]'
                            : 'text-[#A8A0AA]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User Profile & Logout */}
      <div className="p-4 border-t border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <Avatar
            name={currentUser.fullName}
            src={currentUser.avatarUrl}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#FAF7FA] truncate">{currentUser.fullName}</p>
            <p className="text-xs text-[#A8A0AA] truncate">{currentUser.role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            aria-label="Log out"
            className="h-9 w-9 shrink-0 rounded-lg text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0F0A10] text-[#FAF7FA] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-white/10">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-[#0F0A10]/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full border-r border-white/10 z-10">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 h-16 glass-nav px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden h-10 w-10 -ml-2 rounded-lg text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              {headerContext.breadcrumbs.map((crumb, idx) => {
                const isLast = idx === headerContext.breadcrumbs.length - 1;
                return (
                  <React.Fragment key={`${crumb}-${idx}`}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-white/20 select-none">
                        /
                      </span>
                    )}
                    <span
                      className={`truncate ${
                        isLast ? 'font-semibold text-[#FAF7FA]' : 'text-[#A8A0AA] hidden sm:inline'
                      }`}
                    >
                      {crumb}
                    </span>
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={headerContext.ctaAction}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            {headerContext.ctaLabel}
          </button>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Transient Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.01 }
                : { type: 'spring', stiffness: 380, damping: 30 }
            }
            className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-5 sm:right-5 z-50 sm:max-w-md bg-[#151016]/95 backdrop-blur-xl text-[#FAF7FA] border border-white/10 rounded-xl shadow-[0_8px_32px_rgba(236,72,153,0.18)] px-4 py-3 flex items-center justify-between gap-4"
          >
            <p className="text-sm leading-snug text-[#FAF7FA]">{toast.message}</p>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="text-[#A8A0AA] hover:text-[#FAF7FA] shrink-0 p-1 rounded"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
