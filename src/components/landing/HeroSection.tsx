import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Avatar } from '../ui/Avatar';
import {
  computeEventProgress,
  evaluateEventHealth,
  formatDeadlineMeta,
  formatRelativeTimestamp,
  formatShortDate,
  getNextTaskStatus,
} from '../../utils/formatters';
import {
  AnimatedProgressBar,
  CLUBSYNC_EASE,
  CLUBSYNC_SPRING,
} from '../motion/MotionPrimitives';
import type { TaskStatus } from '../../types/clubsync';

const MILESTONE_GATES = [
  { label: 'Venue & AV', threshold: 25 },
  { label: 'Run of show', threshold: 50 },
  { label: 'Staffing', threshold: 75 },
  { label: 'Ready', threshold: 100 },
] as const;

export function HeroSection() {
  const shouldReduceMotion = useReducedMotion();
  const {
    events,
    tasks,
    members,
    blockers,
    activities,
    updateTask,
    updateBlockerStatus,
  } = useWorkspace();

  const upcomingEvents = useMemo(
    () =>
      [...events]
        .filter((e) => e.status !== 'Completed')
        .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
        .slice(0, 3),
    [events]
  );

  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const activeEvent = useMemo(() => {
    if (upcomingEvents.length === 0) return events[0] ?? null;
    return upcomingEvents.find((e) => e.id === selectedEventId) ?? upcomingEvents[0];
  }, [events, selectedEventId, upcomingEvents]);

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const eventProgress = useMemo(() => {
    if (!activeEvent) {
      return { completed: 0, inProgress: 0, todo: 0, total: 0, percentage: 0 };
    }
    return computeEventProgress(activeEvent.id, tasks);
  }, [activeEvent, tasks]);

  const eventHealth = useMemo(() => {
    if (!activeEvent) return null;
    return evaluateEventHealth(activeEvent, tasks, blockers);
  }, [activeEvent, blockers, tasks]);

  const eventTasks = useMemo(() => {
    if (!activeEvent) return [];
    return tasks
      .filter((t) => t.eventId === activeEvent.id)
      .sort((a, b) => {
        const order = (s: TaskStatus) =>
          s === 'In Progress' ? 0 : s === 'To Do' ? 1 : 2;
        const diff = order(a.status) - order(b.status);
        return diff !== 0 ? diff : a.deadline.localeCompare(b.deadline);
      })
      .slice(0, 4);
  }, [activeEvent, tasks]);

  const activeBlocker = useMemo(() => {
    if (!activeEvent) return null;
    return (
      blockers.find((b) => b.eventId === activeEvent.id && b.status !== 'Resolved') ??
      blockers.find((b) => b.eventId === activeEvent.id) ??
      null
    );
  }, [activeEvent, blockers]);

  const recentActivity = useMemo(() => {
    const filtered = activeEvent
      ? activities.filter((a) => a.eventId === activeEvent.id)
      : activities;
    return (filtered.length > 0 ? filtered : activities).slice(0, 3);
  }, [activeEvent, activities]);

  const cycleTaskStatus = async (taskId: string, current: TaskStatus) => {
    await updateTask(taskId, { status: getNextTaskStatus(current) });
  };

  const scrollToPlatform = () => {
    const el = document.getElementById('product');
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const activeLead = activeEvent ? memberById.get(activeEvent.leadId) : undefined;
  const openBlockersCount = blockers.filter((b) => b.status !== 'Resolved').length;

  return (
    <section className="relative overflow-hidden bg-[#0F0A10] pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28 border-b border-white/10">
      {/* Subtle ambient pink overhead light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_62%_48%_at_55%_-12%,rgba(236,72,153,0.16),transparent)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-5 space-y-7">
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: CLUBSYNC_EASE }}
              className="text-xs font-semibold tracking-wide text-[#F472B6]"
            >
              Student organization operations
            </motion.p>

            <motion.h1
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.05, ease: CLUBSYNC_EASE }}
              className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-[#FAF7FA] leading-[1.06] text-balance"
            >
              Every club.{' '}
              <span className="text-[#EC4899]">One connected workspace.</span>
            </motion.h1>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: CLUBSYNC_EASE }}
              className="text-base sm:text-lg text-[#A8A0AA] leading-relaxed max-w-lg"
            >
              From the first planning meeting to event night, keep your officers, deliverables,
              deadlines, and campus approvals aligned without scattered chats.
            </motion.p>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18, ease: CLUBSYNC_EASE }}
              className="flex flex-wrap items-center gap-3.5 pt-1"
            >
              <motion.div
                whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                transition={{ duration: 0.16, ease: CLUBSYNC_EASE }}
              >
                <Link
                  to="/app"
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg whitespace-nowrap"
                >
                  Launch your workspace
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </motion.div>

              <motion.button
                type="button"
                onClick={scrollToPlatform}
                whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                transition={{ duration: 0.16, ease: CLUBSYNC_EASE }}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#FAF7FA] glass-btn-secondary rounded-lg transition-colors whitespace-nowrap"
              >
                Explore the platform
              </motion.button>
            </motion.div>

            {/* Operational Snapshot Strip */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.26, ease: CLUBSYNC_EASE }}
              className="pt-6 border-t border-white/10 grid grid-cols-3 gap-5 max-w-lg"
            >
              <div>
                <p className="text-xl font-display font-bold text-[#FAF7FA] tabular-nums">
                  {events.length}
                </p>
                <p className="mt-0.5 text-xs text-[#A8A0AA]">Active club events</p>
              </div>
              <div>
                <p className="text-xl font-display font-bold text-[#FAF7FA] tabular-nums">
                  {tasks.length}
                </p>
                <p className="mt-0.5 text-xs text-[#A8A0AA]">Tracked deliverables</p>
              </div>
              <div>
                <p className="text-xl font-display font-bold text-[#F9A8D4] tabular-nums">
                  {openBlockersCount}
                </p>
                <p className="mt-0.5 text-xs text-[#A8A0AA]">Open blockers</p>
              </div>
            </motion.div>
          </div>

          {/* Right Column: Glassmorphic Event Management Command Centre */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.12, ease: CLUBSYNC_EASE }}
            className="lg:col-span-7"
          >
            <div className="rounded-xl glass-panel overflow-hidden">
              {/* Console Top Bar */}
              <div className="px-4 sm:px-5 py-3 bg-[#151016]/85 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-medium text-[#FAF7FA]">
                    Command Centre
                  </span>
                  <span aria-hidden="true" className="text-white/20">
                    /
                  </span>
                  <span className="text-[#A8A0AA] truncate max-w-[210px]">
                    {activeEvent?.name ?? 'Club Workspace'}
                  </span>
                </div>
                <Link
                  to={activeEvent ? `/app/events/${activeEvent.id}` : '/app/events'}
                  className="text-xs font-medium text-[#F472B6] hover:text-[#F9A8D4] transition-colors whitespace-nowrap"
                >
                  Open event view →
                </Link>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                {/* Upcoming Events Selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#A8A0AA]">
                    <span>Upcoming events</span>
                    <span className="font-mono tabular-nums text-[#F9A8D4]">
                      {upcomingEvents.length} scheduled
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {upcomingEvents.map((evt) => {
                      const isSelected = activeEvent?.id === evt.id;
                      const pct = computeEventProgress(evt.id, tasks).percentage;
                      return (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={() => setSelectedEventId(evt.id)}
                          className={`relative text-left rounded-lg border px-3 py-2.5 transition-all ${
                            isSelected
                              ? 'bg-white/[0.08] border-[#EC4899]/70 shadow-[0_4px_18px_rgba(236,72,153,0.14)]'
                              : 'bg-[#151016]/75 border-white/10 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span
                              className={
                                evt.status === 'At Risk'
                                  ? 'text-amber-400 font-medium'
                                  : evt.status === 'Critical'
                                    ? 'text-rose-400 font-medium'
                                    : 'text-[#F472B6] font-medium'
                              }
                            >
                              {evt.status}
                            </span>
                            <span className="font-mono text-[#A8A0AA] tabular-nums">
                              {pct}%
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-semibold text-[#FAF7FA] truncate">
                            {evt.name}
                          </p>
                          <p className="mt-0.5 text-[11px] font-mono text-[#A8A0AA] tabular-nums">
                            {formatShortDate(evt.eventDate)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Event Overview + Milestone Readiness */}
                {activeEvent && (
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeEvent.id}
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: CLUBSYNC_EASE }}
                      className="rounded-lg bg-[#151016]/85 border border-white/10 p-4 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <h2 className="font-display text-base font-bold text-[#FAF7FA] truncate">
                            {activeEvent.name}
                          </h2>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A8A0AA]">
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                              <CalendarDays className="h-3.5 w-3.5 text-[#F472B6]" />
                              {formatShortDate(activeEvent.eventDate)}
                            </span>
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <MapPin className="h-3.5 w-3.5 text-[#F472B6] shrink-0" />
                              {activeEvent.venue}
                            </span>
                            {eventHealth && (
                              <span
                                className={
                                  eventHealth.health === 'Critical'
                                    ? 'text-rose-400 font-medium'
                                    : eventHealth.health === 'At Risk'
                                      ? 'text-amber-400 font-medium'
                                      : 'text-emerald-400 font-medium'
                                }
                              >
                                {eventHealth.health} · {eventHealth.reason}
                              </span>
                            )}
                          </div>
                        </div>

                        {activeLead && (
                          <div className="flex items-center gap-2 shrink-0">
                            <Avatar
                              name={activeLead.fullName}
                              src={activeLead.avatarUrl}
                              size="xs"
                            />
                            <span className="text-xs text-[#A8A0AA]">
                              {activeLead.fullName}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Event Progress + Milestone Checkpoints */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#A8A0AA]">
                            Milestone readiness ({eventProgress.completed}/{eventProgress.total}{' '}
                            deliverables)
                          </span>
                          <span className="font-mono font-semibold text-[#F9A8D4] tabular-nums">
                            {eventProgress.percentage}%
                          </span>
                        </div>
                        <AnimatedProgressBar
                          percentage={eventProgress.percentage}
                          trackClassName="bg-white/10"
                          barClassName="bg-[#EC4899]"
                          heightClassName="h-1.5"
                        />
                        <div className="grid grid-cols-4 gap-2 pt-1">
                          {MILESTONE_GATES.map((gate) => {
                            const reached = eventProgress.percentage >= gate.threshold;
                            return (
                              <div
                                key={gate.label}
                                className="flex items-center gap-1.5 text-[11px] truncate"
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                                    reached ? 'bg-[#EC4899]' : 'bg-white/20'
                                  }`}
                                />
                                <span
                                  className={`truncate ${
                                    reached ? 'text-[#FAF7FA]' : 'text-[#A8A0AA]'
                                  }`}
                                >
                                  {gate.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                )}

                {/* Task Status & Deadlines Table */}
                <div className="rounded-lg bg-[#151016]/85 border border-white/10 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#FAF7FA]">
                      Task status &amp; deadlines
                    </span>
                    <span className="text-[#A8A0AA]">Click status to cycle</span>
                  </div>

                  {eventTasks.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[#A8A0AA]">
                      No tasks linked to this event yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {eventTasks.map((task) => {
                        const assignee = memberById.get(task.assigneeId);
                        const due = formatDeadlineMeta(task.deadline, task.status);
                        return (
                          <div
                            key={task.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-xs font-medium truncate ${
                                  task.status === 'Completed'
                                    ? 'text-[#A8A0AA] line-through'
                                    : 'text-[#FAF7FA]'
                                }`}
                              >
                                {task.title}
                              </p>
                              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#A8A0AA]">
                                <span className="truncate">
                                  {assignee?.fullName ?? 'Unassigned'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Clock className="h-3 w-3 text-[#F472B6]" />
                                  {due.label}
                                </span>
                              </div>
                            </div>

                            <motion.button
                              type="button"
                              whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                              transition={CLUBSYNC_SPRING}
                              onClick={() => void cycleTaskStatus(task.id, task.status)}
                              className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                                task.status === 'Completed'
                                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                  : task.status === 'In Progress'
                                    ? 'bg-[#EC4899]/15 text-[#F9A8D4] border-[#EC4899]/45'
                                    : 'bg-white/[0.04] text-[#A8A0AA] border-white/10 hover:text-[#FAF7FA]'
                              }`}
                            >
                              {task.status}
                            </motion.button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Bottom Split: Team Activity + Blocker Monitor */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Team Activity */}
                  <div className="rounded-lg bg-[#151016]/85 border border-white/10 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#FAF7FA]">Team activity</span>
                      <Link
                        to="/app/team"
                        className="text-[11px] text-[#F472B6] hover:text-[#F9A8D4]"
                      >
                        Directory
                      </Link>
                    </div>
                    <ul className="space-y-2">
                      {recentActivity.map((act) => {
                        const actor = memberById.get(act.actorId);
                        return (
                          <li key={act.id} className="flex items-start gap-2 text-[11px]">
                            <Avatar
                              name={actor?.fullName ?? 'Member'}
                              src={actor?.avatarUrl}
                              size="xs"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[#FAF7FA] truncate">
                                <span className="font-medium">
                                  {actor?.fullName.split(' ')[0] ?? 'Member'}
                                </span>{' '}
                                <span className="text-[#A8A0AA]">{act.summary}</span>
                              </p>
                              <p className="font-mono text-[10px] text-[#A8A0AA] tabular-nums">
                                {formatRelativeTimestamp(act.createdAt)}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Active Blocker Status */}
                  <div className="rounded-lg bg-[#151016]/85 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#FAF7FA]">Blocker monitor</span>
                      <Link
                        to="/app/blockers"
                        className="text-[11px] text-[#F472B6] hover:text-[#F9A8D4]"
                      >
                        Queue
                      </Link>
                    </div>

                    {activeBlocker ? (
                      <div className="space-y-2.5">
                        <div className="flex items-start gap-2">
                          {activeBlocker.status === 'Resolved' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#FAF7FA] line-clamp-2">
                              {activeBlocker.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#A8A0AA]">
                              {activeBlocker.severity} severity · {activeBlocker.status}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void updateBlockerStatus(
                              activeBlocker.id,
                              activeBlocker.status === 'Resolved' ? 'Open' : 'Resolved'
                            )
                          }
                          className={`w-full py-1.5 px-3 text-xs font-medium rounded-md border transition-colors ${
                            activeBlocker.status === 'Resolved'
                              ? 'bg-white/[0.04] text-[#A8A0AA] border-white/10 hover:text-[#FAF7FA]'
                              : 'bg-[#EC4899]/15 text-[#F9A8D4] border-[#EC4899]/40 hover:bg-[#EC4899]/25'
                          }`}
                        >
                          {activeBlocker.status === 'Resolved'
                            ? 'Reopen blocker'
                            : 'Resolve blocker'}
                        </button>
                      </div>
                    ) : (
                      <div className="py-3 flex items-center gap-2 text-xs text-emerald-400">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>All event blockers cleared</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
