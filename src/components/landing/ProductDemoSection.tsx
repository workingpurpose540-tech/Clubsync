import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  RotateCcw,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  computeEventProgress,
  formatDeadlineMeta,
  formatShortDate,
  getNextTaskStatus,
} from '../../utils/formatters';
import { Avatar } from '../ui/Avatar';
import {
  AnimatedProgressBar,
  CLUBSYNC_EASE,
  CLUBSYNC_SPRING,
  RevealSection,
} from '../motion/MotionPrimitives';
import type { TaskStatus } from '../../types/clubsync';

type DemoTab = 'events' | 'tasks' | 'team' | 'blockers';

const TABS: { id: DemoTab; label: string; icon: typeof CalendarDays }[] = [
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'blockers', label: 'Blockers', icon: AlertTriangle },
];

export function ProductDemoSection() {
  const shouldReduceMotion = useReducedMotion();
  const {
    events,
    tasks,
    members,
    blockers,
    updateTask,
    updateBlockerStatus,
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<DemoTab>('events');
  const [selectedEventId, setSelectedEventId] = useState<string>('');

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const eventById = useMemo(
    () => new Map(events.map((e) => [e.id, e])),
    [events]
  );

  const memberTaskStats = useMemo(() => {
    const stats = new Map<string, { total: number; done: number }>();
    for (const task of tasks) {
      if (!task.assigneeId) continue;
      const current = stats.get(task.assigneeId) ?? { total: 0, done: 0 };
      current.total += 1;
      if (task.status === 'Completed') current.done += 1;
      stats.set(task.assigneeId, current);
    }
    return stats;
  }, [tasks]);

  const eventSummaries = useMemo(() => {
    const openBlockersByEvent = new Map<string, number>();
    for (const blocker of blockers) {
      if (blocker.status !== 'Resolved' && blocker.eventId) {
        openBlockersByEvent.set(
          blocker.eventId,
          (openBlockersByEvent.get(blocker.eventId) ?? 0) + 1
        );
      }
    }

    return events.map((evt) => ({
      event: evt,
      progress: computeEventProgress(evt.id, tasks),
      lead: memberById.get(evt.leadId),
      openBlockers: openBlockersByEvent.get(evt.id) ?? 0,
    }));
  }, [blockers, events, memberById, tasks]);

  const cycleTaskStatus = async (taskId: string, currentStatus: TaskStatus) => {
    await updateTask(taskId, { status: getNextTaskStatus(currentStatus) });
  };

  return (
    <RevealSection
      id="product"
      className="bg-[#151016] py-20 sm:py-24 border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-[#F472B6] tracking-wide">
              Interactive product preview
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#FAF7FA] text-balance">
              Inspect your live workspace before you even open the dashboard.
            </h2>
            <p className="text-[#A8A0AA] leading-relaxed">
              Switch across Events, Tasks, Team, and Blockers below. Every click updates your
              active ClubSync workspace data.
            </p>
          </div>

          {/* Animated Tab Bar */}
          <div
            role="tablist"
            aria-label="ClubSync interactive modules"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0F0A10] border border-white/10 self-start"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    isSelected ? 'text-white' : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="product-demo-active-tab"
                      transition={shouldReduceMotion ? { duration: 0.01 } : CLUBSYNC_SPRING}
                      className="absolute inset-0 rounded-md bg-[#EC4899] shadow-[0_2px_14px_rgba(236,72,153,0.35)]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace Demonstration Surface (Glass Panel) */}
        <div className="rounded-xl glass-panel text-[#FAF7FA] p-5 sm:p-7 min-h-[380px] flex flex-col justify-between">
          <AnimatePresence mode="wait">
            {activeTab === 'events' && (
              <motion.div
                key="panel-events"
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: CLUBSYNC_EASE }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#FAF7FA]">
                      Active Club Events ({events.length})
                    </h3>
                    <p className="text-xs text-[#A8A0AA]">
                      Select an event row to inspect progress or open its workspace view
                    </p>
                  </div>
                  <Link
                    to="/app/events"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg whitespace-nowrap shrink-0"
                  >
                    Open Events
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {eventSummaries.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-sm font-medium text-[#FAF7FA]">
                      No events yet. Create your first event to get started.
                    </p>
                    <Link
                      to="/app/events?create=1"
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] rounded-lg transition-colors"
                    >
                      Create first event
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg bg-[#0F0A10]/85">
                    {eventSummaries.map(({ event, progress, lead, openBlockers }) => {
                      const isExpanded = selectedEventId === event.id;
                      return (
                        <div
                          key={event.id}
                          onClick={() =>
                            setSelectedEventId((prev) => (prev === event.id ? '' : event.id))
                          }
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedEventId((prev) => (prev === event.id ? '' : event.id));
                            }
                          }}
                          className={`p-4 sm:px-5 cursor-pointer transition-colors ${
                            isExpanded ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                            <div className="md:col-span-5 min-w-0">
                              <div className="flex items-center gap-2 text-xs text-[#A8A0AA]">
                                <span
                                  className={
                                    event.status === 'On Track'
                                      ? 'text-emerald-400 font-semibold'
                                      : event.status === 'At Risk'
                                        ? 'text-amber-400 font-semibold'
                                        : event.status === 'Critical'
                                          ? 'text-rose-400 font-semibold'
                                          : 'text-[#F472B6] font-semibold'
                                  }
                                >
                                  {event.status}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatShortDate(event.eventDate)}
                                </span>
                              </div>
                              <h4 className="mt-1 font-display text-sm font-bold text-[#FAF7FA] truncate">
                                {event.name}
                              </h4>
                            </div>

                            <div className="md:col-span-4 space-y-1.5">
                              <div className="flex items-center justify-between text-xs text-[#A8A0AA] tabular-nums">
                                <span>
                                  {progress.completed}/{progress.total} tasks
                                </span>
                                <span className="font-mono font-semibold text-[#F9A8D4]">
                                  {progress.percentage}%
                                </span>
                              </div>
                              <AnimatedProgressBar
                                percentage={progress.percentage}
                                trackClassName="bg-white/10"
                                barClassName="bg-[#EC4899]"
                                heightClassName="h-1.5"
                              />
                            </div>

                            <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-4 text-xs text-[#A8A0AA]">
                              <span className="truncate">
                                {lead ? lead.fullName.split(' ')[0] : 'Unassigned'} ·{' '}
                                {openBlockers} blk
                              </span>
                              <Link
                                to={`/app/events/${event.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="text-[#F472B6] hover:text-[#F9A8D4] font-medium whitespace-nowrap"
                              >
                                Details →
                              </Link>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'tasks' && (
              <motion.div
                key="panel-tasks"
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: CLUBSYNC_EASE }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#FAF7FA]">
                      Workspace Tasks ({tasks.length})
                    </h3>
                    <p className="text-xs text-[#A8A0AA]">
                      Click any task status to cycle To Do → In Progress → Completed
                    </p>
                  </div>
                  <Link
                    to="/app/tasks"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg whitespace-nowrap shrink-0"
                  >
                    Open Tasks Board
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {tasks.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-sm font-medium text-[#FAF7FA]">
                      No tasks yet. Start by creating your first task.
                    </p>
                    <Link
                      to="/app/tasks?create=1"
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] rounded-lg transition-colors"
                    >
                      Create first task
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg bg-[#0F0A10]/85">
                    {tasks.slice(0, 6).map((task) => {
                      const assignee = memberById.get(task.assigneeId);
                      const event = eventById.get(task.eventId);
                      const deadlineMeta = formatDeadlineMeta(task.deadline, task.status);
                      return (
                        <div
                          key={task.id}
                          className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p
                              className={`text-sm font-semibold truncate ${
                                task.status === 'Completed'
                                  ? 'text-[#A8A0AA] line-through'
                                  : 'text-[#FAF7FA]'
                              }`}
                            >
                              {task.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#A8A0AA]">
                              <span>{event?.name ?? 'Club Operations'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{assignee?.fullName ?? 'Unassigned'}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  task.priority === 'High'
                                    ? 'text-rose-400'
                                    : task.priority === 'Medium'
                                      ? 'text-amber-400'
                                      : 'text-[#A8A0AA]'
                                }
                              >
                                {task.priority}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{deadlineMeta.label}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => void cycleTaskStatus(task.id, task.status)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                              task.status === 'Completed'
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                                : task.status === 'In Progress'
                                  ? 'bg-[#EC4899]/15 text-[#F9A8D4] border-[#EC4899]/45 hover:bg-[#EC4899]/25'
                                  : 'bg-white/[0.04] text-[#A8A0AA] border-white/10 hover:text-[#FAF7FA]'
                            }`}
                          >
                            {task.status}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'team' && (
              <motion.div
                key="panel-team"
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: CLUBSYNC_EASE }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#FAF7FA]">
                      Club Team Directory ({members.length})
                    </h3>
                    <p className="text-xs text-[#A8A0AA]">
                      Officer roles and live task workload across your organization
                    </p>
                  </div>
                  <Link
                    to="/app/team"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg whitespace-nowrap shrink-0"
                  >
                    Open Team
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {members.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-sm font-medium text-[#FAF7FA]">
                      No club members added yet. Add your first member to start tracking roles and workload.
                    </p>
                    <Link
                      to="/app/team?create=1"
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] rounded-lg transition-colors"
                    >
                      Add Club Member
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {members.slice(0, 8).map((member) => {
                      const stats = memberTaskStats.get(member.id) ?? { total: 0, done: 0 };
                      return (
                        <div
                          key={member.id}
                          className="rounded-lg bg-[#0F0A10]/85 border border-white/10 hover:border-[#EC4899]/35 p-4 space-y-3 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <Avatar
                              name={member.fullName}
                              src={member.avatarUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#FAF7FA] truncate">
                                {member.fullName}
                              </p>
                              <p className="text-xs text-[#A8A0AA] truncate">{member.role}</p>
                            </div>
                          </div>
                          <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-xs text-[#A8A0AA] font-mono tabular-nums">
                            <span>{stats.total} tasks</span>
                            <span className="text-[#F472B6]">{stats.done} done</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'blockers' && (
              <motion.div
                key="panel-blockers"
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: CLUBSYNC_EASE }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#FAF7FA]">
                      Blocker Queue ({blockers.length})
                    </h3>
                    <p className="text-xs text-[#A8A0AA]">
                      Resolve or reopen blockers directly and see linked event health adjust
                    </p>
                  </div>
                  <Link
                    to="/app/blockers"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg whitespace-nowrap shrink-0"
                  >
                    Open Blockers
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {blockers.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <CheckCircle2 className="h-7 w-7 text-emerald-400 mx-auto" />
                    <p className="text-sm font-medium text-[#FAF7FA]">
                      No active blockers. Your team is on track.
                    </p>
                    <Link
                      to="/app/blockers?create=1"
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] rounded-lg transition-colors"
                    >
                      Report a blocker
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg bg-[#0F0A10]/85">
                    {blockers.slice(0, 4).map((b) => {
                      const eventName = eventById.get(b.eventId)?.name ?? 'Club Event';
                      return (
                        <div
                          key={b.id}
                          className="p-4 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-[#FAF7FA] truncate">
                                {b.title}
                              </span>
                              <span aria-hidden="true" className="text-white/20">
                                ·
                              </span>
                              <span
                                className={
                                  b.severity === 'Critical'
                                    ? 'text-rose-400 font-semibold'
                                    : b.severity === 'High'
                                      ? 'text-orange-400'
                                      : 'text-amber-400'
                                }
                              >
                                {b.severity}
                              </span>
                            </div>
                            <p className="text-xs text-[#A8A0AA] truncate">
                              {eventName} · Status: {b.status}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              void updateBlockerStatus(
                                b.id,
                                b.status === 'Resolved' ? 'Open' : 'Resolved'
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                              b.status === 'Resolved'
                                ? 'bg-white/[0.04] text-[#A8A0AA] border-white/10 hover:text-[#FAF7FA]'
                                : 'bg-[#EC4899] hover:bg-[#DB2777] text-white border-transparent pink-glow-btn'
                            }`}
                          >
                            {b.status === 'Resolved' ? (
                              <>
                                <RotateCcw className="h-3.5 w-3.5" />
                                Reopen
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Mark Resolved
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </RevealSection>
  );
}
