import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState, ErrorBanner, WorkspaceSkeleton } from '../components/ui/StateViews';
import type { BlockerSeverity } from '../types/clubsync';
import {
  computeEventProgress,
  computeTaskVelocity,
  evaluateEventHealth,
  formatDeadlineMeta,
  formatRelativeTimestamp,
  formatShortDate,
  getBlockerStatusTone,
  getDaysUntil,
  getEventStatusTone,
  getPriorityTone,
  getSeverityTone,
  getTodayDateKey,
} from '../utils/formatters';

export function DashboardPage() {
  const {
    currentUser,
    settings,
    events,
    tasks,
    blockers,
    members,
    activities,
    isLoading,
    loadError,
    retryLoad,
    updateTask,
    updateBlockerStatus,
  } = useWorkspace();
  const navigate = useNavigate();
  const [chartWindow, setChartWindow] = useState<'week' | 'month'>('week');
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);
  const [resolvingBlockerId, setResolvingBlockerId] = useState<string | null>(null);

  const todayKey = getTodayDateKey();

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const eventById = useMemo(
    () => new Map(events.map((e) => [e.id, e])),
    [events]
  );

  const taskById = useMemo(
    () => new Map(tasks.map((t) => [t.id, t])),
    [tasks]
  );

  const kpis = useMemo(() => {
    let activeTasks = 0;
    let inProgressTasks = 0;
    let completedTasks = 0;
    let overdueTasks = 0;

    for (const task of tasks) {
      if (task.status === 'Completed') {
        completedTasks += 1;
      } else {
        activeTasks += 1;
        if (task.status === 'In Progress') inProgressTasks += 1;
        if (task.deadline && task.deadline < todayKey) overdueTasks += 1;
      }
    }

    let activeBlockers = 0;
    let criticalBlockers = 0;
    for (const blocker of blockers) {
      if (blocker.status !== 'Resolved') {
        activeBlockers += 1;
        if (blocker.severity === 'Critical') criticalBlockers += 1;
      }
    }

    let upcomingEvents = 0;
    for (const evt of events) {
      if (evt.status !== 'Completed') upcomingEvents += 1;
    }

    return {
      totalEvents: events.length,
      upcomingEvents,
      activeTasks,
      inProgressTasks,
      completedTasks,
      overdueTasks,
      activeBlockers,
      criticalBlockers,
    };
  }, [blockers, events, tasks, todayKey]);

  const alerts = useMemo(() => {
    const overdueTasks = tasks
      .filter((t) => t.status !== 'Completed' && Boolean(t.deadline) && t.deadline < todayKey)
      .sort((a, b) => a.deadline.localeCompare(b.deadline));

    const criticalBlockers = blockers
      .filter((b) => b.status !== 'Resolved' && b.severity === 'Critical')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const atRiskEvents = events
      .filter((e) => {
        const h = evaluateEventHealth(e, tasks, blockers, todayKey).health;
        return h === 'At Risk' || h === 'Critical';
      })
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

    const approachingTasks = tasks
      .filter((t) => {
        if (t.status === 'Completed' || !t.deadline) return false;
        const days = getDaysUntil(t.deadline);
        return days >= 0 && days <= 3;
      })
      .sort((a, b) => a.deadline.localeCompare(b.deadline));

    return {
      overdueTasks,
      criticalBlockers,
      atRiskEvents,
      approachingTasks,
      totalAlertCount:
        overdueTasks.length +
        criticalBlockers.length +
        atRiskEvents.length +
        approachingTasks.length,
    };
  }, [blockers, events, tasks, todayKey]);

  const unresolvedBlockers = useMemo(() => {
    const severityRank: Record<BlockerSeverity, number> = {
      Critical: 0,
      High: 1,
      Medium: 2,
      Low: 3,
    };
    return blockers
      .filter((b) => b.status !== 'Resolved')
      .sort((a, b) => {
        const sevDiff = severityRank[a.severity] - severityRank[b.severity];
        if (sevDiff !== 0) return sevDiff;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [blockers]);

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'Completed' && Boolean(t.deadline) && t.deadline >= todayKey)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 5);
  }, [tasks, todayKey]);

  const eventHealthCards = useMemo(() => {
    const statusPriority = (status: string) => {
      if (status === 'Critical') return 0;
      if (status === 'At Risk') return 1;
      if (status === 'On Track' || status === 'Planning') return 2;
      return 3;
    };
    return [...events]
      .sort((a, b) => {
        const rankDiff = statusPriority(a.status) - statusPriority(b.status);
        if (rankDiff !== 0) return rankDiff;
        return a.eventDate.localeCompare(b.eventDate);
      })
      .map((evt) => {
        const progress = computeEventProgress(evt.id, tasks);
        return {
          event: evt,
          lead: memberById.get(evt.leadId),
          progress,
          health: evaluateEventHealth(evt, tasks, blockers, todayKey),
          pendingTasksCount: progress.todo + progress.inProgress,
        };
      });
  }, [blockers, events, memberById, tasks, todayKey]);

  const chartData = useMemo(
    () => computeTaskVelocity(tasks, chartWindow),
    [chartWindow, tasks]
  );

  const recentActivities = useMemo(() => activities.slice(0, 10), [activities]);

  const handleQuickComplete = async (taskId: string) => {
    setCompletingTaskId(taskId);
    await updateTask(taskId, { status: 'Completed' });
    setCompletingTaskId(null);
  };

  const handleQuickResolveBlocker = async (blockerId: string) => {
    setResolvingBlockerId(blockerId);
    await updateBlockerStatus(blockerId, 'Resolved', 'Resolved directly from dashboard.');
    setResolvingBlockerId(null);
  };

  if (isLoading) {
    return <WorkspaceSkeleton />;
  }

  if (loadError) {
    return <ErrorBanner message={loadError} onRetry={() => void retryLoad()} />;
  }

  const firstName = currentUser.fullName.split(' ')[0];

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#FAF7FA] tracking-tight text-balance">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[#A8A0AA]">
            {settings.clubName} · {settings.academicTerm} · {settings.weeklySyncSchedule}
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm text-[#A8A0AA]">
          <Link
            to="/app/tasks"
            className="font-medium text-[#F472B6] hover:text-[#F9A8D4] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            Open task board
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* 5 KPI Stat Cards */}
      <section
        aria-label="Workspace summary"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
      >
        <button
          type="button"
          onClick={() => navigate('/app/events')}
          className="text-left glass-panel glass-panel-hover rounded-lg p-5"
        >
          <p className="text-sm font-medium text-[#A8A0AA]">Total Events</p>
          <p className="mt-2 text-3xl font-bold font-display text-[#FAF7FA] tabular-nums">
            {kpis.totalEvents}
          </p>
          <p className="mt-2 text-xs text-[#A8A0AA] tabular-nums">
            {kpis.upcomingEvents} active on calendar
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/app/tasks')}
          className="text-left glass-panel glass-panel-hover rounded-lg p-5"
        >
          <p className="text-sm font-medium text-[#A8A0AA]">Active Tasks</p>
          <p className="mt-2 text-3xl font-bold font-display text-[#FAF7FA] tabular-nums">
            {kpis.activeTasks}
          </p>
          <p className="mt-2 text-xs text-[#A8A0AA] tabular-nums">
            {kpis.inProgressTasks} currently in progress
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/app/tasks')}
          className="text-left glass-panel glass-panel-hover rounded-lg p-5"
        >
          <p className="text-sm font-medium text-[#A8A0AA]">Completed Tasks</p>
          <p className="mt-2 text-3xl font-bold font-display text-[#FAF7FA] tabular-nums">
            {kpis.completedTasks}
          </p>
          <p className="mt-2 text-xs text-emerald-400 tabular-nums">
            {tasks.length > 0
              ? `${Math.round((kpis.completedTasks / tasks.length) * 100)}% completion rate`
              : 'No tasks logged yet'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/app/tasks')}
          className="text-left glass-panel rounded-lg p-5 hover:border-rose-500/50 transition-colors"
        >
          <p className="text-sm font-medium text-[#A8A0AA]">Overdue Tasks</p>
          <p
            className={`mt-2 text-3xl font-bold font-display tabular-nums ${
              kpis.overdueTasks > 0 ? 'text-rose-400' : 'text-[#FAF7FA]'
            }`}
          >
            {kpis.overdueTasks}
          </p>
          <p
            className={`mt-2 text-xs tabular-nums ${
              kpis.overdueTasks > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {kpis.overdueTasks > 0 ? 'Past scheduled deadline' : 'All deadlines on track'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/app/blockers')}
          className="text-left glass-panel rounded-lg p-5 hover:border-rose-500/50 transition-colors sm:col-span-2 lg:col-span-1"
        >
          <p className="text-sm font-medium text-[#A8A0AA]">Active Blockers</p>
          <p
            className={`mt-2 text-3xl font-bold font-display tabular-nums ${
              kpis.activeBlockers > 0 ? 'text-rose-400' : 'text-[#FAF7FA]'
            }`}
          >
            {kpis.activeBlockers}
          </p>
          <p className="mt-2 text-xs text-[#A8A0AA] tabular-nums">
            {kpis.criticalBlockers > 0
              ? `${kpis.criticalBlockers} critical awaiting clearance`
              : 'No critical escalations'}
          </p>
        </button>
      </section>

      {/* Operational Alerts + Prominent Unresolved Blockers */}
      <section aria-label="Operational alerts and unresolved blockers" className="space-y-4">
        <div className="glass-panel rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#FAF7FA]">
                Operational Alerts
                {alerts.totalAlertCount > 0 && (
                  <span className="ml-2 text-xs font-mono font-semibold text-rose-400 tabular-nums">
                    ({alerts.totalAlertCount} active)
                  </span>
                )}
              </h2>
              <p className="mt-0.5 text-xs text-[#A8A0AA]">
                Real-time signals for overdue deliverables, critical blockers, at-risk events, and approaching deadlines
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {/* Overdue Tasks Alert */}
            <Link
              to="/app/tasks"
              className={`p-4 rounded-lg border transition-colors ${
                alerts.overdueTasks.length > 0
                  ? 'bg-rose-500/10 border-rose-500/30 hover:border-rose-400/50'
                  : 'bg-[#151016]/85 border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FAF7FA]">
                  <AlertCircle
                    className={`h-3.5 w-3.5 ${
                      alerts.overdueTasks.length > 0 ? 'text-rose-400' : 'text-[#A8A0AA]'
                    }`}
                  />
                  Overdue Tasks
                </span>
                <span
                  className={`text-sm font-mono font-bold tabular-nums ${
                    alerts.overdueTasks.length > 0 ? 'text-rose-400' : 'text-[#A8A0AA]'
                  }`}
                >
                  {alerts.overdueTasks.length}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#A8A0AA] truncate">
                {alerts.overdueTasks[0]
                  ? alerts.overdueTasks[0].title
                  : 'No overdue tasks right now'}
              </p>
            </Link>

            {/* Critical Blockers Alert */}
            <Link
              to="/app/blockers"
              className={`p-4 rounded-lg border transition-colors ${
                alerts.criticalBlockers.length > 0
                  ? 'bg-rose-500/10 border-rose-500/30 hover:border-rose-400/50'
                  : 'bg-[#151016]/85 border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FAF7FA]">
                  <ShieldAlert
                    className={`h-3.5 w-3.5 ${
                      alerts.criticalBlockers.length > 0 ? 'text-rose-400' : 'text-[#A8A0AA]'
                    }`}
                  />
                  Critical Blockers
                </span>
                <span
                  className={`text-sm font-mono font-bold tabular-nums ${
                    alerts.criticalBlockers.length > 0 ? 'text-rose-400' : 'text-[#A8A0AA]'
                  }`}
                >
                  {alerts.criticalBlockers.length}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#A8A0AA] truncate">
                {alerts.criticalBlockers[0]
                  ? alerts.criticalBlockers[0].title
                  : 'No critical blockers open'}
              </p>
            </Link>

            {/* Events at Risk Alert */}
            <Link
              to="/app/events"
              className={`p-4 rounded-lg border transition-colors ${
                alerts.atRiskEvents.length > 0
                  ? 'bg-amber-500/10 border-amber-500/30 hover:border-amber-400/50'
                  : 'bg-[#151016]/85 border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FAF7FA]">
                  <AlertTriangle
                    className={`h-3.5 w-3.5 ${
                      alerts.atRiskEvents.length > 0 ? 'text-amber-400' : 'text-[#A8A0AA]'
                    }`}
                  />
                  Events at Risk
                </span>
                <span
                  className={`text-sm font-mono font-bold tabular-nums ${
                    alerts.atRiskEvents.length > 0 ? 'text-amber-400' : 'text-[#A8A0AA]'
                  }`}
                >
                  {alerts.atRiskEvents.length}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#A8A0AA] truncate">
                {alerts.atRiskEvents[0]
                  ? `${alerts.atRiskEvents[0].name} (${alerts.atRiskEvents[0].status})`
                  : 'All active events on track'}
              </p>
            </Link>

            {/* Approaching Deadlines Alert */}
            <Link
              to="/app/tasks"
              className={`p-4 rounded-lg border transition-colors ${
                alerts.approachingTasks.length > 0
                  ? 'bg-amber-500/10 border-amber-500/30 hover:border-amber-400/50'
                  : 'bg-[#151016]/85 border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FAF7FA]">
                  <CalendarClock
                    className={`h-3.5 w-3.5 ${
                      alerts.approachingTasks.length > 0 ? 'text-amber-400' : 'text-[#A8A0AA]'
                    }`}
                  />
                  Approaching (3d)
                </span>
                <span
                  className={`text-sm font-mono font-bold tabular-nums ${
                    alerts.approachingTasks.length > 0 ? 'text-amber-400' : 'text-[#A8A0AA]'
                  }`}
                >
                  {alerts.approachingTasks.length}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#A8A0AA] truncate">
                {alerts.approachingTasks[0]
                  ? `${alerts.approachingTasks[0].title}`
                  : 'No tasks due in the next 3 days'}
              </p>
            </Link>
          </div>

          {/* Unresolved Blockers List */}
          <div className="pt-4 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                {unresolvedBlockers.length > 0 ? (
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                )}
                <h3 className="text-sm font-semibold text-[#FAF7FA]">
                  Unresolved Blockers ({unresolvedBlockers.length})
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  to="/app/blockers?create=1"
                  className="text-xs font-medium text-[#A8A0AA] hover:text-[#FAF7FA] whitespace-nowrap transition-colors"
                >
                  Report blocker
                </Link>
                <Link
                  to="/app/blockers"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#F472B6] hover:text-[#F9A8D4] whitespace-nowrap transition-colors"
                >
                  Manage all
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {unresolvedBlockers.length === 0 ? (
              <p className="text-xs text-[#A8A0AA]">
                No active blockers. Your team is on track!
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {unresolvedBlockers.slice(0, 4).map((blocker) => {
                  const relatedEvent = eventById.get(blocker.eventId);
                  const relatedTask = taskById.get(blocker.taskId);
                  const reporter = memberById.get(blocker.reportedById);
                  return (
                    <div
                      key={blocker.id}
                      className="p-4 rounded-lg border border-white/10 bg-[#151016]/85 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-semibold ${getBlockerStatusTone(blocker.status)}`}
                            >
                              {blocker.status}
                            </span>
                            <span aria-hidden="true" className="text-white/20">
                              ·
                            </span>
                            <span className={getSeverityTone(blocker.severity)}>
                              {blocker.severity}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-[#A8A0AA] tabular-nums">
                            {formatRelativeTimestamp(blocker.createdAt)}
                          </span>
                        </div>

                        <h4 className="mt-1.5 text-sm font-semibold text-[#FAF7FA] line-clamp-1">
                          {blocker.title}
                        </h4>
                        <p className="mt-1 text-xs text-[#A8A0AA] line-clamp-2 leading-relaxed">
                          {blocker.description}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 flex items-center gap-2">
                          <Avatar
                            name={reporter?.fullName ?? 'Member'}
                            src={reporter?.avatarUrl}
                            size="xs"
                          />
                          <div className="min-w-0 truncate text-[11px] text-[#A8A0AA]">
                            {relatedEvent ? (
                              <Link
                                to={`/app/events/${relatedEvent.id}`}
                                className="font-medium text-[#F472B6] hover:text-[#F9A8D4] transition-colors"
                              >
                                {relatedEvent.name}
                              </Link>
                            ) : (
                              <span>{relatedTask?.title ?? 'Unlinked task'}</span>
                            )}
                            <span> · {reporter?.fullName ?? 'Unknown'}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={resolvingBlockerId === blocker.id}
                          onClick={() => void handleQuickResolveBlocker(blocker.id)}
                          className="px-2.5 py-1 text-[11px] font-medium text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          {resolvingBlockerId === blocker.id ? 'Saving...' : 'Resolve'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Chart + Upcoming Deadlines */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Weekly Task Progress Chart */}
        <div className="lg:col-span-7 min-w-0 glass-panel rounded-lg p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-semibold text-[#FAF7FA]">Task Progress Velocity</h2>
              <p className="mt-0.5 text-xs text-[#A8A0AA]">
                Completed deliverables compared against newly created tasks
              </p>
            </div>
            <div
              role="group"
              aria-label="Chart timeframe"
              className="inline-flex items-center p-1 bg-[#151016] border border-white/10 rounded-lg"
            >
              <button
                type="button"
                onClick={() => setChartWindow('week')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartWindow === 'week'
                    ? 'bg-[#EC4899] text-white'
                    : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
                }`}
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => setChartWindow('month')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartWindow === 'month'
                    ? 'bg-[#EC4899] text-white'
                    : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
                }`}
              >
                Last 4 Weeks
              </button>
            </div>
          </div>

          <div className="flex items-center gap-6 text-xs text-[#A8A0AA] mb-4">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#EC4899]" aria-hidden="true" />
              Completed Tasks
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#A8A0AA]" aria-hidden="true" />
              Tasks Created
            </span>
          </div>

          <div className="h-64 w-full mt-auto min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="clubsyncCompletedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EC4899" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#EC4899" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.08)" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#A8A0AA', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  tick={{ fill: '#A8A0AA', fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151016',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    color: '#FAF7FA',
                    fontSize: '12px',
                    padding: '10px 12px',
                  }}
                  itemStyle={{ color: '#FAF7FA' }}
                  labelStyle={{ color: '#F9A8D4', fontWeight: 600, marginBottom: '4px' }}
                />
                <Area
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke="#A8A0AA"
                  strokeWidth={2}
                  fill="transparent"
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#EC4899"
                  strokeWidth={2.5}
                  fill="url(#clubsyncCompletedFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Upcoming Deadlines (Next 5) */}
        <div className="lg:col-span-5 min-w-0 glass-panel rounded-lg p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#FAF7FA]">Upcoming Deadlines</h2>
              <p className="mt-0.5 text-xs text-[#A8A0AA]">
                Next five upcoming task deadlines
              </p>
            </div>
            <Link
              to="/app/tasks"
              className="text-xs font-medium text-[#F472B6] hover:text-[#F9A8D4] whitespace-nowrap shrink-0 transition-colors"
            >
              View all
            </Link>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#A8A0AA]">
              {tasks.length === 0
                ? 'No tasks yet. Start by creating your first task.'
                : 'No upcoming deadlines scheduled.'}
            </div>
          ) : (
            <ul className="divide-y divide-white/10 -mx-2 flex-1">
              {upcomingDeadlines.map((task) => {
                const assignee = memberById.get(task.assigneeId);
                const event = eventById.get(task.eventId);
                const due = formatDeadlineMeta(task.deadline, task.status);
                return (
                  <li
                    key={task.id}
                    className="py-3 px-2 flex items-start justify-between gap-3 hover:bg-white/[0.03] rounded-lg transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#FAF7FA] truncate">{task.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#A8A0AA]">
                        <span className={due.toneClass}>{due.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className={getPriorityTone(task.priority)}>{task.priority}</span>
                        {event && (
                          <>
                            <span aria-hidden="true">·</span>
                            <Link
                              to={`/app/events/${event.id}`}
                              className="hover:text-[#F472B6] truncate max-w-[140px] transition-colors"
                            >
                              {event.name}
                            </Link>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {assignee && (
                        <Avatar name={assignee.fullName} src={assignee.avatarUrl} size="xs" />
                      )}
                      <button
                        type="button"
                        disabled={completingTaskId === task.id}
                        onClick={() => void handleQuickComplete(task.id)}
                        title="Mark task completed"
                        aria-label={`Mark "${task.title}" completed`}
                        className="h-8 w-8 rounded-lg border border-white/10 bg-[#151016] text-[#A8A0AA] hover:text-emerald-400 hover:border-emerald-500/40 hover:bg-emerald-500/10 flex items-center justify-center transition-colors disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Event Health Cards + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Event Health */}
        <div className="lg:col-span-7 min-w-0 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#FAF7FA]">Event Health</h2>
              <p className="mt-0.5 text-xs text-[#A8A0AA]">
                Live health status, task completion, overdue items, and open blockers for every club event
              </p>
            </div>
            <Link
              to="/app/events"
              className="text-xs font-medium text-[#F472B6] hover:text-[#F9A8D4] whitespace-nowrap shrink-0 transition-colors"
            >
              Manage events
            </Link>
          </div>

          {eventHealthCards.length === 0 ? (
            <EmptyState
              title="No events yet. Create your first event to get started."
              description="Create your next workshop, hackathon, or demo day to coordinate tasks and leads."
              actionLabel="Create Event"
              onAction={() => navigate('/app/events?create=1')}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {eventHealthCards.map(({ event: evt, lead, progress, health, pendingTasksCount }) => (
                  <Link
                    key={evt.id}
                    to={`/app/events/${evt.id}`}
                    className="group glass-panel glass-panel-hover rounded-lg p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`font-semibold ${getEventStatusTone(health.health)}`}>
                          {health.health}
                        </span>
                        <span className="text-[#A8A0AA] font-mono tabular-nums">
                          {formatShortDate(evt.eventDate)}
                        </span>
                      </div>

                      <h3 className="mt-2 text-base font-semibold text-[#FAF7FA] group-hover:text-[#F472B6] transition-colors">
                        {evt.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#A8A0AA] truncate">{evt.venue}</p>
                    </div>

                    <div className="mt-4 space-y-3">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-[#A8A0AA]">Progress</span>
                          <span className="font-mono font-semibold text-[#F9A8D4] tabular-nums">
                            {progress.percentage}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              health.health === 'Critical'
                                ? 'bg-rose-500'
                                : health.health === 'At Risk'
                                  ? 'bg-amber-400'
                                  : health.health === 'Completed'
                                    ? 'bg-emerald-400'
                                    : 'bg-[#EC4899]'
                            }`}
                            style={{ width: `${progress.percentage}%` }}
                          />
                        </div>
                      </div>

                      {/* Event Metrics Breakdown */}
                      <div className="grid grid-cols-4 gap-1.5 py-2.5 px-2 rounded-lg bg-[#151016]/85 border border-white/10 text-center tabular-nums">
                        <div>
                          <p className="text-xs font-mono font-semibold text-emerald-400">
                            {progress.completed}
                          </p>
                          <p className="text-[10px] text-[#A8A0AA]">Done</p>
                        </div>
                        <div>
                          <p className="text-xs font-mono font-semibold text-[#FAF7FA]">
                            {pendingTasksCount}
                          </p>
                          <p className="text-[10px] text-[#A8A0AA]">Pending</p>
                        </div>
                        <div>
                          <p
                            className={`text-xs font-mono font-semibold ${
                              health.overdueTasksCount > 0 ? 'text-rose-400' : 'text-[#A8A0AA]'
                            }`}
                          >
                            {health.overdueTasksCount}
                          </p>
                          <p className="text-[10px] text-[#A8A0AA]">Overdue</p>
                        </div>
                        <div>
                          <p
                            className={`text-xs font-mono font-semibold ${
                              health.unresolvedBlockersCount > 0
                                ? 'text-rose-400'
                                : 'text-[#A8A0AA]'
                            }`}
                          >
                            {health.unresolvedBlockersCount}
                          </p>
                          <p className="text-[10px] text-[#A8A0AA]">Blockers</p>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 text-[#A8A0AA] min-w-0">
                          {lead && (
                            <Avatar name={lead.fullName} src={lead.avatarUrl} size="xs" />
                          )}
                          <span className="truncate text-[#FAF7FA]/90">{lead?.fullName ?? 'Unassigned'}</span>
                        </span>
                        <span className="text-[11px] text-[#A8A0AA] truncate max-w-[140px]">
                          {health.reason}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
            </div>
          )}
        </div>

        {/* Recent Activity Feed (Latest 10) */}
        <div className="lg:col-span-5 min-w-0 glass-panel rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#FAF7FA]">Recent Activity</h2>
              <p className="mt-0.5 text-xs text-[#A8A0AA]">
                Latest {recentActivities.length} actions across club members
              </p>
            </div>
          </div>

          {recentActivities.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#A8A0AA]">No activity recorded yet.</p>
          ) : (
            <ol className="divide-y divide-white/10">
              {recentActivities.map((act) => {
                const actor = memberById.get(act.actorId);
                return (
                  <li key={act.id} className="py-3 first:pt-1 last:pb-1 flex items-start gap-3">
                    <Avatar
                      name={actor?.fullName ?? 'Club Member'}
                      src={actor?.avatarUrl}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-[#FAF7FA]/90 leading-snug">
                        <span className="font-medium text-[#FAF7FA]">
                          {actor?.fullName ?? 'Club Member'}
                        </span>{' '}
                        <span className="text-[#A8A0AA]">{act.summary}</span>
                      </p>
                      <p className="mt-1 text-xs text-[#A8A0AA] font-mono tabular-nums">
                        {formatRelativeTimestamp(act.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}
