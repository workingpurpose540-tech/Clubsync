import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  GripVertical,
  MapPin,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  computeEventProgress,
  formatCurrency,
  formatRelativeTimestamp,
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
import type { ClubTask, TaskStatus } from '../../types/clubsync';

const KANBAN_COLUMNS: TaskStatus[] = ['To Do', 'In Progress', 'Completed'];

const FALLBACK_KANBAN_TASKS: ClubTask[] = [
  {
    id: 'demo-tsk-1',
    title: 'Send mentor pairing schedule to alumni panelists',
    description: 'Match 24 student portfolios with alumni reviewers.',
    eventId: 'showcase-evt-2',
    assigneeId: '',
    status: 'To Do',
    priority: 'Medium',
    deadline: '2026-12-21',
    createdAt: '2026-12-06T12:15:00Z',
  },
  {
    id: 'demo-tsk-2',
    title: 'Collect demo power and floor-space specs',
    description: 'Survey all 12 showcase teams for outlet and booth layout.',
    eventId: 'showcase-evt-1',
    assigneeId: '',
    status: 'In Progress',
    priority: 'High',
    deadline: '2026-12-18',
    createdAt: '2026-12-05T09:30:00Z',
  },
  {
    id: 'demo-tsk-3',
    title: 'Confirm faculty keynote speaker bio and slides',
    description: 'Verify presentation deck and microphone check.',
    eventId: 'showcase-evt-1',
    assigneeId: '',
    status: 'Completed',
    priority: 'Low',
    deadline: '2026-12-07',
    createdAt: '2026-12-01T14:00:00Z',
    completedAt: '2026-12-07T17:10:00Z',
  },
];

export function FeatureShowcase() {
  const shouldReduceMotion = useReducedMotion();
  const {
    events,
    tasks,
    members,
    activities,
    updateTask,
  } = useWorkspace();

  // 01: Event Planning selector
  const showcaseEvents = useMemo(() => {
    if (events.length > 0) return events.slice(0, 4);
    return [
      {
        id: 'showcase-evt-1',
        name: 'Winter Demo Day & Expo',
        description:
          'End-of-term showcase where twelve student build teams present autonomous rovers, web tools, and hardware prototypes.',
        eventDate: '2027-01-14',
        venue: 'Main Auditorium & Mezzanine',
        status: 'On Track' as const,
        leadId: members[0]?.id ?? '',
        expectedAttendees: 320,
        budgetAllocated: 4200,
        createdAt: '2026-12-01T16:45:00Z',
      },
      {
        id: 'showcase-evt-2',
        name: 'Alumni Product Design Critique',
        description:
          'Evening portfolio review and systems critique session with six alumni product designers.',
        eventDate: '2026-12-28',
        venue: 'Design Commons Studio 3',
        status: 'Planning' as const,
        leadId: members[2]?.id ?? members[0]?.id ?? '',
        expectedAttendees: 90,
        budgetAllocated: 950,
        createdAt: '2026-11-26T09:15:00Z',
      },
    ];
  }, [events, members]);

  const [selectedEventId, setSelectedEventId] = useState<string>(showcaseEvents[0]?.id ?? '');
  const activeEvent =
    showcaseEvents.find((e) => e.id === selectedEventId) ?? showcaseEvents[0];

  const activeEventProgress = useMemo(() => {
    if (!activeEvent) return { completed: 0, total: 0, percentage: 0 };
    if (events.some((e) => e.id === activeEvent.id)) {
      return computeEventProgress(activeEvent.id, tasks);
    }
    return { completed: 6, total: 8, percentage: 75 };
  }, [activeEvent, events, tasks]);

  const activeEventLead = useMemo(
    () => members.find((m) => m.id === activeEvent?.leadId) ?? members[0],
    [activeEvent?.leadId, members]
  );

  // 02: Task Coordination Kanban
  const usingLiveTasks = tasks.length > 0;
  const [fallbackTasks, setFallbackTasks] = useState<ClubTask[]>(FALLBACK_KANBAN_TASKS);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const visibleKanbanTasks = useMemo(
    () => (usingLiveTasks ? tasks.slice(0, 6) : fallbackTasks),
    [fallbackTasks, tasks, usingLiveTasks]
  );

  const moveKanbanTask = async (taskId: string, nextStatus: TaskStatus) => {
    if (usingLiveTasks) {
      await updateTask(taskId, { status: nextStatus });
      return;
    }
    setFallbackTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: nextStatus,
              completedAt: nextStatus === 'Completed' ? new Date().toISOString() : undefined,
            }
          : t
      )
    );
  };

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const memberTaskStats = useMemo(() => {
    const stats = new Map<string, { total: number; completed: number }>();
    for (const task of tasks) {
      if (!task.assigneeId) continue;
      const current = stats.get(task.assigneeId) ?? { total: 0, completed: 0 };
      current.total += 1;
      if (task.status === 'Completed') current.completed += 1;
      stats.set(task.assigneeId, current);
    }
    return stats;
  }, [tasks]);

  // 03: Team Collaboration ledger
  const showcaseMembers = useMemo(() => members.slice(0, 5), [members]);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    showcaseMembers[0]?.id ?? ''
  );
  const activeMember =
    showcaseMembers.find((m) => m.id === selectedMemberId) ?? showcaseMembers[0];

  const activeMemberActivities = useMemo(() => {
    if (!activeMember) return [];
    return activities.filter((a) => a.actorId === activeMember.id).slice(0, 3);
  }, [activeMember, activities]);

  // 04: Event Health deterministic simulator
  const [hasOverdueTasks, setHasOverdueTasks] = useState(false);
  const [hasUnresolvedBlocker, setHasUnresolvedBlocker] = useState(false);
  const [multipleCriticalBlockers, setMultipleCriticalBlockers] = useState(false);
  const [pastEventDeadline, setPastEventDeadline] = useState(false);

  const simulatedHealth = useMemo(() => {
    if (pastEventDeadline || multipleCriticalBlockers) {
      return {
        status: 'Critical' as const,
        reason: pastEventDeadline
          ? 'Event deadline has passed before completion'
          : 'Multiple critical blockers unresolved',
        progress: 62,
        tone: 'text-rose-400',
        border: 'border-rose-500/40',
        bar: 'bg-rose-500',
      };
    }
    if (hasOverdueTasks || hasUnresolvedBlocker) {
      const reasons: string[] = [];
      if (hasOverdueTasks) reasons.push('1 overdue task');
      if (hasUnresolvedBlocker) reasons.push('1 unresolved blocker');
      return {
        status: 'At Risk' as const,
        reason: reasons.join(' · '),
        progress: 74,
        tone: 'text-amber-300',
        border: 'border-amber-400/40',
        bar: 'bg-amber-400',
      };
    }
    return {
      status: 'On Track' as const,
      reason: 'No overdue tasks or unresolved blockers',
      progress: 90,
      tone: 'text-emerald-400',
      border: 'border-emerald-500/40',
      bar: 'bg-[#EC4899]',
    };
  }, [hasOverdueTasks, hasUnresolvedBlocker, multipleCriticalBlockers, pastEventDeadline]);

  return (
    <div id="features" className="bg-[#0F0A10]">
      {/* SECTION 01: EVENT PLANNING (Asymmetric Ledger + Glass Brief) */}
      <RevealSection className="border-b border-white/10 py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-[#F472B6] tracking-wide">
              Core capabilities
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#FAF7FA] text-balance">
              Built around how student organizations plan, coordinate, and ship.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-2">
                <span className="text-xs font-mono text-[#F472B6]">01. Event Planning</span>
                <h3 className="font-display text-2xl font-bold text-[#FAF7FA] tracking-tight">
                  Every schedule, venue, and lead in one ledger.
                </h3>
                <p className="text-sm text-[#A8A0AA] leading-relaxed">
                  Switch between upcoming club events to inspect readiness, budget allocation, and
                  accountable leads.
                </p>
              </div>

              <div className="border border-white/10 rounded-lg divide-y divide-white/10 bg-[#151016]">
                {showcaseEvents.map((evt) => {
                  const isSelected = activeEvent?.id === evt.id;
                  const pct = events.some((e) => e.id === evt.id)
                    ? computeEventProgress(evt.id, tasks).percentage
                    : 75;
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => setSelectedEventId(evt.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors flex items-center justify-between gap-4 ${
                        isSelected
                          ? 'bg-white/[0.06] text-[#FAF7FA]'
                          : 'hover:bg-white/[0.03] text-[#A8A0AA]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            isSelected ? 'text-[#FAF7FA]' : 'text-[#FAF7FA]/80'
                          }`}
                        >
                          {evt.name}
                        </p>
                        <p className="mt-0.5 text-xs font-mono text-[#A8A0AA] tabular-nums">
                          {formatShortDate(evt.eventDate)} · {evt.status}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                          isSelected ? 'text-[#EC4899]' : 'text-[#A8A0AA]'
                        }`}
                      >
                        {pct}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-xl glass-panel glass-panel-hover p-6 sm:p-8">
                <AnimatePresence mode="wait">
                  {activeEvent && (
                    <motion.div
                      key={activeEvent.id}
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.2, ease: CLUBSYNC_EASE }}
                      className="space-y-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-white/10">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2 text-xs text-[#A8A0AA]">
                            <span className="font-semibold text-[#F472B6]">
                              {activeEvent.status}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatShortDate(activeEvent.eventDate)}
                            </span>
                          </div>
                          <h4 className="font-display text-xl font-bold text-[#FAF7FA]">
                            {activeEvent.name}
                          </h4>
                        </div>
                        <Link
                          to="/app/events"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F472B6] hover:text-[#F9A8D4] whitespace-nowrap"
                        >
                          Manage in Events
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      <p className="text-sm text-[#A8A0AA] leading-relaxed">
                        {activeEvent.description}
                      </p>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#A8A0AA]">Task completion progress</span>
                          <span className="font-mono font-semibold text-[#F9A8D4] tabular-nums">
                            {activeEventProgress.completed}/{activeEventProgress.total} complete ·{' '}
                            {activeEventProgress.percentage}%
                          </span>
                        </div>
                        <AnimatedProgressBar
                          percentage={activeEventProgress.percentage}
                          trackClassName="bg-white/10"
                          barClassName="bg-[#EC4899]"
                          heightClassName="h-2"
                        />
                      </div>

                      <div className="pt-5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                        <div>
                          <p className="text-[#A8A0AA]">Venue</p>
                          <p className="mt-1 font-medium text-[#FAF7FA] flex items-center gap-1.5 truncate">
                            <MapPin className="h-3.5 w-3.5 text-[#F472B6] shrink-0" />
                            <span className="truncate">{activeEvent.venue}</span>
                          </p>
                        </div>
                        <div>
                          <p className="text-[#A8A0AA]">Budget &amp; Scale</p>
                          <p className="mt-1 font-mono font-medium text-[#FAF7FA] tabular-nums">
                            {formatCurrency(activeEvent.budgetAllocated)} ·{' '}
                            {activeEvent.expectedAttendees} guests
                          </p>
                        </div>
                        {activeEventLead && (
                          <div>
                            <p className="text-[#A8A0AA]">Event Lead</p>
                            <div className="mt-1 flex items-center gap-2">
                              <Avatar
                                name={activeEventLead.fullName}
                                src={activeEventLead.avatarUrl}
                                size="xs"
                              />
                              <span className="font-medium text-[#FAF7FA] truncate">
                                {activeEventLead.fullName}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* SECTION 02: TASK COORDINATION (Full-Width Kanban) */}
      <RevealSection className="bg-[#151016] border-b border-white/10 py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <span className="text-xs font-mono text-[#F472B6]">02. Task Coordination</span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FAF7FA] text-balance">
                From assigned deliverable to cleared event night.
              </h3>
              <p className="text-sm text-[#A8A0AA] leading-relaxed">
                Drag tasks across columns or advance them inline.
                {usingLiveTasks
                  ? ' Changes persist directly to your ClubSync workspace.'
                  : ' Interactive demonstration board.'}
              </p>
            </div>
            <Link
              to="/app/tasks"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#F472B6] hover:text-[#F9A8D4] whitespace-nowrap shrink-0"
            >
              Open full Kanban board
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <LayoutGroup id="feature-mini-kanban">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {KANBAN_COLUMNS.map((column) => {
                const colTasks = visibleKanbanTasks.filter((t) => t.status === column);
                const isOver = dragOverColumn === column;
                return (
                  <div
                    key={column}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverColumn !== column) setDragOverColumn(column);
                    }}
                    onDragLeave={() => {
                      if (dragOverColumn === column) setDragOverColumn(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const droppedId = e.dataTransfer.getData('text/plain') || draggedTaskId;
                      setDragOverColumn(null);
                      setDraggedTaskId(null);
                      if (droppedId) {
                        void moveKanbanTask(droppedId, column);
                      }
                    }}
                    className={`rounded-xl p-4 min-h-[260px] flex flex-col gap-3 transition-colors ${
                      isOver
                        ? 'bg-[#EC4899]/10 border border-[#EC4899]'
                        : 'glass-panel'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#FAF7FA] pb-2.5 border-b border-white/10">
                      <span>{column}</span>
                      <span className="font-mono text-[#F9A8D4] tabular-nums">
                        {colTasks.length}
                      </span>
                    </div>

                    <div className="space-y-2.5 flex-1">
                      {colTasks.map((task) => {
                        const assignee = memberById.get(task.assigneeId);
                        const nextStage = getNextTaskStatus(column);

                        return (
                          <div
                            key={task.id}
                            draggable
                            onDragStart={(e) => {
                              setDraggedTaskId(task.id);
                              e.dataTransfer.setData('text/plain', task.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggedTaskId(null);
                              setDragOverColumn(null);
                            }}
                          >
                            <motion.div
                              layout
                              layoutId={`showcase-task-${task.id}`}
                              transition={
                                shouldReduceMotion ? { duration: 0.01 } : CLUBSYNC_SPRING
                              }
                              whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                              className="rounded-lg bg-[#0F0A10]/90 border border-white/10 hover:border-[#EC4899]/55 p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing transition-colors"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-semibold text-[#FAF7FA] leading-snug">
                                  {task.title}
                                </p>
                                <GripVertical
                                  className="h-3.5 w-3.5 text-[#A8A0AA] shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                              </div>

                              <div className="flex items-center justify-between gap-2 text-[11px] text-[#A8A0AA]">
                                <span className="truncate">
                                  {assignee ? assignee.fullName.split(' ')[0] : 'Coordinator'} ·{' '}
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
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void moveKanbanTask(task.id, nextStage)}
                                  className="px-2 py-0.5 text-[10px] font-medium text-[#F9A8D4] hover:text-white bg-white/[0.045] hover:bg-[#EC4899] border border-white/10 hover:border-transparent rounded transition-colors whitespace-nowrap shrink-0"
                                >
                                  Move to {nextStage}
                                </button>
                              </div>
                            </motion.div>
                          </div>
                        );
                      })}

                      {colTasks.length === 0 && (
                        <div className="h-24 rounded-lg border border-dashed border-white/15 flex items-center justify-center text-xs text-[#A8A0AA]">
                          Drop task here
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </LayoutGroup>
        </div>
      </RevealSection>

      {/* SECTION 03: TEAM COLLABORATION (Dense Workload Matrix + Glass Feed) */}
      <RevealSection className="bg-[#0F0A10] border-b border-white/10 py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <span className="text-xs font-mono text-[#F472B6]">03. Team Collaboration</span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FAF7FA] text-balance">
                Clear officer ownership and balanced semester workload.
              </h3>
            </div>
            <Link
              to="/app/team"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#F472B6] hover:text-[#F9A8D4] whitespace-nowrap shrink-0"
            >
              View team directory
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {showcaseMembers.length === 0 ? (
            <div className="rounded-xl glass-panel p-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#FAF7FA]">
                No club members added yet. Add officers and members to track roles and workload.
              </p>
              <Link
                to="/app/team?create=1"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors"
              >
                Add Club Member
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 8 Columns: Workload Table */}
              <div className="lg:col-span-8 rounded-xl glass-panel overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between text-xs text-[#A8A0AA]">
                  <span className="font-semibold text-[#FAF7FA]">Member workload allocation</span>
                  <span>Select any officer to inspect recent activity</span>
                </div>

                <div className="divide-y divide-white/10">
                  {showcaseMembers.map((member) => {
                    const stats = memberTaskStats.get(member.id) ?? { total: 0, completed: 0 };
                    const completedCount = stats.completed;
                    const pendingCount = stats.total - completedCount;
                    const workloadPct =
                      stats.total === 0
                        ? 15
                        : Math.min(100, Math.round((stats.total / 4) * 100));
                    const isFocused = activeMember?.id === member.id;

                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => setSelectedMemberId(member.id)}
                        className={`w-full text-left px-5 py-4 transition-colors grid grid-cols-1 sm:grid-cols-12 gap-4 items-center ${
                          isFocused ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="sm:col-span-5 flex items-center gap-3 min-w-0">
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

                        <div className="sm:col-span-4 space-y-1.5">
                          <AnimatedProgressBar
                            percentage={workloadPct}
                            trackClassName="bg-white/10"
                            barClassName={isFocused ? 'bg-[#EC4899]' : 'bg-white/25'}
                            heightClassName="h-1.5"
                          />
                        </div>

                        <div className="sm:col-span-3 flex items-center justify-between sm:justify-end gap-3 text-xs font-mono tabular-nums">
                          <span className="text-[#A8A0AA]">{pendingCount} pending</span>
                          <span className={isFocused ? 'text-[#F472B6]' : 'text-[#FAF7FA]'}>
                            {completedCount} done
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 4 Columns: Active Member Focus */}
              <div className="lg:col-span-4 rounded-xl glass-panel p-6 space-y-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F472B6]">
                  <Users className="h-4 w-4" />
                  <span>Officer activity log</span>
                </div>

                {activeMember && (
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeMember.id}
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: CLUBSYNC_EASE }}
                      className="space-y-4"
                    >
                      <div className="flex items-center gap-3 pb-4 border-b border-white/10">
                        <Avatar
                          name={activeMember.fullName}
                          src={activeMember.avatarUrl}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#FAF7FA] truncate">
                            {activeMember.fullName}
                          </p>
                          <p className="text-xs text-[#A8A0AA] truncate">
                            {activeMember.role} · {activeMember.department}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {activeMemberActivities.map((act) => (
                          <div
                            key={act.id}
                            className="p-3 rounded-lg bg-[#151016]/85 border border-white/10 space-y-1"
                          >
                            <p className="text-xs text-[#FAF7FA] leading-relaxed">
                              {act.summary}
                            </p>
                            <p className="text-[11px] font-mono text-[#A8A0AA] tabular-nums">
                              {formatRelativeTimestamp(act.createdAt)}
                            </p>
                          </div>
                        ))}
                        {activeMemberActivities.length === 0 && (
                          <p className="text-xs text-[#A8A0AA]">
                            Assigned to active deliverables in the current academic term.
                          </p>
                        )}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                )}
              </div>
            </div>
          )}
        </div>
      </RevealSection>

      {/* SECTION 04: CLUB MANAGEMENT & DETERMINISTIC EVENT HEALTH */}
      <RevealSection className="bg-[#151016] border-b border-white/10 py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <span className="text-xs font-mono text-[#F472B6]">
                04. Club Management &amp; Risk Engine
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FAF7FA] text-balance">
                Know the moment an event needs intervention.
              </h3>
              <p className="text-sm text-[#A8A0AA] leading-relaxed">
                ClubSync computes event health deterministically from overdue tasks, unresolved
                blockers, and scheduled dates. Toggle conditions below to preview how status
                responds automatically:
              </p>

              <div className="space-y-2.5 pt-1">
                <label className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg border border-white/10 hover:border-[#EC4899]/40 bg-[#0F0A10]/80 cursor-pointer transition-colors">
                  <span className="flex items-center gap-2.5 text-sm font-medium text-[#FAF7FA]">
                    <CalendarDays className="h-4 w-4 text-[#F472B6]" />
                    Simulate overdue task
                  </span>
                  <input
                    type="checkbox"
                    checked={hasOverdueTasks}
                    onChange={(e) => setHasOverdueTasks(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-[#0F0A10] accent-[#EC4899]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg border border-white/10 hover:border-[#EC4899]/40 bg-[#0F0A10]/80 cursor-pointer transition-colors">
                  <span className="flex items-center gap-2.5 text-sm font-medium text-[#FAF7FA]">
                    <AlertTriangle className="h-4 w-4 text-[#F472B6]" />
                    Simulate unresolved blocker
                  </span>
                  <input
                    type="checkbox"
                    checked={hasUnresolvedBlocker}
                    onChange={(e) => setHasUnresolvedBlocker(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-[#0F0A10] accent-[#EC4899]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg border border-white/10 hover:border-[#EC4899]/40 bg-[#0F0A10]/80 cursor-pointer transition-colors">
                  <span className="flex items-center gap-2.5 text-sm font-medium text-[#FAF7FA]">
                    <ShieldAlert className="h-4 w-4 text-[#F472B6]" />
                    Simulate multiple critical blockers
                  </span>
                  <input
                    type="checkbox"
                    checked={multipleCriticalBlockers}
                    onChange={(e) => setMultipleCriticalBlockers(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-[#0F0A10] accent-[#EC4899]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg border border-white/10 hover:border-[#EC4899]/40 bg-[#0F0A10]/80 cursor-pointer transition-colors">
                  <span className="flex items-center gap-2.5 text-sm font-medium text-[#FAF7FA]">
                    <ShieldAlert className="h-4 w-4 text-[#F472B6]" />
                    Simulate past event deadline
                  </span>
                  <input
                    type="checkbox"
                    checked={pastEventDeadline}
                    onChange={(e) => setPastEventDeadline(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-[#0F0A10] accent-[#EC4899]"
                  />
                </label>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl glass-panel p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
                  <div>
                    <p className="text-xs text-[#A8A0AA]">Deterministic event health engine</p>
                    <h4 className="mt-1 font-display text-xl font-bold text-[#FAF7FA]">
                      {showcaseEvents[0]?.name ?? 'Winter Demo Day & Expo'}
                    </h4>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={simulatedHealth.status}
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                      transition={{ duration: 0.16, ease: CLUBSYNC_EASE }}
                      className={`px-3 py-1 rounded-md border text-xs font-semibold ${simulatedHealth.tone} ${simulatedHealth.border} bg-[#0F0A10]/90`}
                    >
                      {simulatedHealth.status}
                    </motion.span>
                  </AnimatePresence>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#A8A0AA]">{simulatedHealth.reason}</span>
                    <span className="font-mono font-semibold text-[#F9A8D4] tabular-nums">
                      {simulatedHealth.progress}%
                    </span>
                  </div>
                  <AnimatedProgressBar
                    percentage={simulatedHealth.progress}
                    trackClassName="bg-white/10"
                    barClassName={simulatedHealth.bar}
                    heightClassName="h-2"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  {(
                    [
                      {
                        label: 'On Track',
                        active: simulatedHealth.status === 'On Track',
                        desc: '0 overdue · 0 blockers',
                        tone: 'text-emerald-400',
                      },
                      {
                        label: 'At Risk',
                        active: simulatedHealth.status === 'At Risk',
                        desc: 'Overdue or blocked',
                        tone: 'text-amber-300',
                      },
                      {
                        label: 'Critical',
                        active: simulatedHealth.status === 'Critical',
                        desc: 'Deadline passed',
                        tone: 'text-rose-400',
                      },
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.label}
                      className={`rounded-lg border p-3 transition-colors ${
                        item.active
                          ? 'bg-[#0F0A10]/90 border-[#EC4899]'
                          : 'bg-white/[0.025] border-white/10 opacity-55'
                      }`}
                    >
                      <p className={`text-xs font-semibold ${item.tone}`}>{item.label}</p>
                      <p className="mt-1 text-[11px] text-[#A8A0AA]">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </RevealSection>
    </div>
  );
}
