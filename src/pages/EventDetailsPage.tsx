import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar } from '../components/ui/Avatar';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorBanner, WorkspaceSkeleton } from '../components/ui/StateViews';
import type {
  BlockerSeverity,
  EventStatus,
  TaskPriority,
  TaskStatus,
} from '../types/clubsync';
import {
  computeEventProgress,
  evaluateEventHealth,
  formatCurrency,
  formatDeadlineMeta,
  formatRelativeTimestamp,
  formatShortDate,
  getBlockerStatusTone,
  getEventStatusTone,
  getPriorityTone,
  getSeverityTone,
} from '../utils/formatters';

export function EventDetailsPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const {
    events,
    tasks,
    blockers,
    members,
    activities,
    currentUser,
    isLoading,
    loadError,
    retryLoad,
    updateEvent,
    deleteEvent,
    createTask,
    updateTask,
    reportBlocker,
    updateBlockerStatus,
  } = useWorkspace();

  const event = useMemo(() => events.find((e) => e.id === eventId), [eventId, events]);
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const linkedTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.eventId === eventId)
        .sort((a, b) => a.deadline.localeCompare(b.deadline)),
    [eventId, tasks]
  );

  const linkedBlockers = useMemo(() => {
    const taskIdSet = new Set(linkedTasks.map((t) => t.id));
    return blockers.filter(
      (b) => b.eventId === eventId || (Boolean(b.taskId) && taskIdSet.has(b.taskId))
    );
  }, [blockers, eventId, linkedTasks]);

  const eventActivities = useMemo(
    () => activities.filter((a) => a.eventId === eventId),
    [activities, eventId]
  );

  const teamAssignments = useMemo(() => {
    if (!event) return [];
    const memberIds = new Set<string>();
    if (event.leadId) memberIds.add(event.leadId);
    linkedTasks.forEach((t) => {
      if (t.assigneeId) memberIds.add(t.assigneeId);
    });

    return Array.from(memberIds)
      .map((id) => {
        const member = memberById.get(id);
        if (!member) return null;
        const memberEventTasks = linkedTasks.filter((t) => t.assigneeId === id);
        return {
          member,
          isLead: id === event.leadId,
          totalTasks: memberEventTasks.length,
          completedTasks: memberEventTasks.filter((t) => t.status === 'Completed').length,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort((a, b) => Number(b.isLead) - Number(a.isLead) || b.totalTasks - a.totalTasks);
  }, [event, linkedTasks, memberById]);

  // Edit Event modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    eventDate: '',
    venue: '',
    status: 'Planning' as EventStatus,
    leadId: '',
    expectedAttendees: '50',
    budgetAllocated: '0',
    description: '',
  });
  const [editError, setEditError] = useState<string | null>(null);

  // Add Task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assigneeId: '',
    priority: 'Medium' as TaskPriority,
    deadline: '',
  });
  const [taskError, setTaskError] = useState<string | null>(null);

  // Report Blocker modal state
  const [blockerModalOpen, setBlockerModalOpen] = useState(false);
  const [blockerForm, setBlockerForm] = useState({
    title: '',
    description: '',
    taskId: '',
    severity: 'Medium' as BlockerSeverity,
  });
  const [blockerError, setBlockerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (isLoading) return <WorkspaceSkeleton />;
  if (loadError) return <ErrorBanner message={loadError} onRetry={() => void retryLoad()} />;

  if (!event) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-5 w-5" />}
        title="Event not found"
        description="This event may have been removed or the URL is no longer valid."
        actionLabel="Back to Events"
        onAction={() => navigate('/app/events')}
      />
    );
  }

  const progress = computeEventProgress(event.id, tasks);
  const eventHealth = evaluateEventHealth(event, tasks, blockers);
  const lead = memberById.get(event.leadId);
  const openBlockersCount = linkedBlockers.filter((b) => b.status !== 'Resolved').length;

  const openEditModal = () => {
    setEditForm({
      name: event.name,
      eventDate: event.eventDate,
      venue: event.venue,
      status: event.status,
      leadId: event.leadId,
      expectedAttendees: String(event.expectedAttendees),
      budgetAllocated: String(event.budgetAllocated),
      description: event.description,
    });
    setEditError(null);
    setEditOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    if (editForm.name.trim().length < 3) {
      setEditError('Event name must be at least 3 characters.');
      return;
    }
    if (!editForm.eventDate || editForm.venue.trim().length < 2) {
      setEditError('Event date and location are required.');
      return;
    }
    if (!editForm.leadId && members.length > 0) {
      setEditError('Assign a team lead.');
      return;
    }
    if (editForm.description.trim().length < 10) {
      setEditError('Description must be at least 10 characters.');
      return;
    }
    setIsSubmitting(true);
    const res = await updateEvent(event.id, {
      name: editForm.name.trim(),
      eventDate: editForm.eventDate,
      venue: editForm.venue.trim(),
      status: editForm.status,
      leadId: editForm.leadId,
      expectedAttendees: Math.max(1, Number(editForm.expectedAttendees) || 1),
      budgetAllocated: Math.max(0, Number(editForm.budgetAllocated) || 0),
      description: editForm.description.trim(),
    });
    setIsSubmitting(false);
    if (!res.ok) {
      setEditError(res.error ?? 'Failed to update event.');
      return;
    }
    setEditOpen(false);
  };

  const handleCreateLinkedTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskError(null);
    if (taskForm.title.trim().length < 3) {
      setTaskError('Task title must be at least 3 characters.');
      return;
    }
    if ((members.length > 0 && !taskForm.assigneeId) || !taskForm.deadline) {
      setTaskError(
        members.length > 0 ? 'Assign a member and select a deadline.' : 'Select a deadline.'
      );
      return;
    }
    setIsSubmitting(true);
    const res = await createTask({
      title: taskForm.title.trim(),
      description: taskForm.description.trim(),
      eventId: event.id,
      assigneeId: taskForm.assigneeId,
      status: 'To Do',
      priority: taskForm.priority,
      deadline: taskForm.deadline,
    });
    setIsSubmitting(false);
    if (!res.ok) {
      setTaskError(res.error ?? 'Could not create task.');
      return;
    }
    setTaskModalOpen(false);
  };

  const handleReportLinkedBlocker = async (e: React.FormEvent) => {
    e.preventDefault();
    setBlockerError(null);
    if (blockerForm.title.trim().length < 4 || blockerForm.description.trim().length < 10) {
      setBlockerError('Enter a clear title (4+ chars) and description (10+ chars).');
      return;
    }
    if (!blockerForm.taskId) {
      setBlockerError('Select a linked task for this blocker.');
      return;
    }
    setIsSubmitting(true);
    const res = await reportBlocker({
      title: blockerForm.title.trim(),
      description: blockerForm.description.trim(),
      taskId: blockerForm.taskId,
      eventId: event.id,
      reportedById: currentUser.id,
      severity: blockerForm.severity,
    });
    setIsSubmitting(false);
    if (!res.ok) {
      setBlockerError(res.error ?? 'Could not report blocker.');
      return;
    }
    setBlockerModalOpen(false);
  };

  const handleDeleteEvent = async () => {
    setDeleteError(null);
    setIsSubmitting(true);
    const res = await deleteEvent(event.id);
    setIsSubmitting(false);
    if (!res.ok) {
      setDeleteError(res.error ?? 'Could not delete event.');
      return;
    }
    setConfirmDeleteOpen(false);
    setEditOpen(false);
    navigate('/app/events');
  };

  return (
    <div className="space-y-6">
      {/* Back Nav */}
      <div>
        <Link
          to="/app/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>
      </div>

      {/* Event Header Card */}
      <section className="glass-panel rounded-xl p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              <span className={`font-semibold ${getEventStatusTone(event.status)}`}>
                {event.status}
              </span>
              {event.status !== 'Completed' && (
                <>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span className="text-[#A8A0AA]">{eventHealth.reason}</span>
                </>
              )}
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span className="font-mono text-[#FAF7FA]/85 tabular-nums">
                {formatShortDate(event.eventDate)}
              </span>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span className="text-[#A8A0AA]">{event.venue}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#FAF7FA] tracking-tight text-balance">
              {event.name}
            </h1>
            <p className="text-sm text-[#A8A0AA] max-w-3xl leading-relaxed">{event.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              aria-label="Update event status"
              value={event.status}
              onChange={(e) =>
                void updateEvent(event.id, { status: e.target.value as EventStatus })
              }
              className="px-3 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] font-medium focus:border-[#EC4899] focus:outline-none"
            >
              <option value="On Track">On Track</option>
              <option value="At Risk">At Risk</option>
              <option value="Critical">Critical</option>
              <option value="Planning">Planning</option>
              <option value="Completed">Completed</option>
            </select>

            <button
              type="button"
              onClick={openEditModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#FAF7FA] glass-btn-secondary rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Edit3 className="h-4 w-4" />
              Edit Event
            </button>
          </div>
        </div>

        {/* Metrics & Progress Strip */}
        <div className="pt-5 border-t border-white/10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#FAF7FA]/90">Overall Delivery Progress</span>
              <span className="font-mono font-semibold text-[#FAF7FA] tabular-nums">
                {progress.percentage}% ({progress.completed}/{progress.total} tasks)
              </span>
            </div>
            <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  event.status === 'Critical'
                    ? 'bg-rose-500'
                    : event.status === 'At Risk'
                      ? 'bg-amber-400'
                      : event.status === 'Completed'
                        ? 'bg-emerald-400'
                        : 'bg-[#EC4899]'
                }`}
                style={{ width: `${progress.percentage}%` }}
              />
            </div>
            <div className="flex items-center gap-4 text-xs text-[#A8A0AA] tabular-nums">
              <span>{progress.todo} To Do</span>
              <span>{progress.inProgress} In Progress</span>
              <span>{progress.completed} Completed</span>
            </div>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#A8A0AA]">Team Lead</p>
              <p className="mt-1 font-medium text-[#FAF7FA] truncate">
                {lead?.fullName ?? 'Unassigned'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#A8A0AA]">Expected Attendees</p>
              <p className="mt-1 font-mono font-semibold text-[#FAF7FA] tabular-nums">
                {event.expectedAttendees}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#A8A0AA]">Allocated Budget</p>
              <p className="mt-1 font-mono font-semibold text-[#FAF7FA] tabular-nums">
                {formatCurrency(event.budgetAllocated)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#A8A0AA]">Active Blockers</p>
              <p
                className={`mt-1 font-mono font-semibold tabular-nums ${
                  openBlockersCount > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {openBlockersCount}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Linked Tasks + Event Blockers */}
        <div className="lg:col-span-8 min-w-0 space-y-6">
          {/* Linked Tasks */}
          <section className="glass-panel rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#FAF7FA]">Linked Tasks</h2>
                <p className="text-xs text-[#A8A0AA]">
                  Update task status inline as deliverables progress
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTaskForm({
                    title: '',
                    description: '',
                    assigneeId: event.leadId || members[0]?.id || '',
                    priority: 'Medium',
                    deadline: event.eventDate,
                  });
                  setTaskError(null);
                  setTaskModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Task
              </button>
            </div>

            {linkedTasks.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#A8A0AA]">
                No tasks linked to this event yet. Add the first deliverable to start tracking progress.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-xs font-medium text-[#A8A0AA]">
                      <th className="py-3 pl-6 pr-3">Task</th>
                      <th className="py-3 px-3">Owner</th>
                      <th className="py-3 px-3">Deadline</th>
                      <th className="py-3 pl-3 pr-6 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-sm">
                    {linkedTasks.map((task) => {
                      const assignee = memberById.get(task.assigneeId);
                      const due = formatDeadlineMeta(task.deadline, task.status);
                      return (
                        <tr key={task.id} className="hover:bg-white/[0.03] transition-colors">
                          <td className="py-3.5 pl-6 pr-3">
                            <p className="font-medium text-[#FAF7FA]">{task.title}</p>
                            <p className={`mt-0.5 text-xs ${getPriorityTone(task.priority)}`}>
                              {task.priority} priority
                            </p>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <Avatar
                                name={assignee?.fullName ?? 'Unassigned'}
                                src={assignee?.avatarUrl}
                                size="xs"
                              />
                              <span className="text-xs text-[#FAF7FA]/85">
                                {assignee?.fullName ?? 'Unassigned'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span className={`text-xs font-mono tabular-nums ${due.toneClass}`}>
                              {due.label}
                            </span>
                          </td>
                          <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                            <select
                              aria-label={`Status for ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                void updateTask(task.id, {
                                  status: e.target.value as TaskStatus,
                                })
                              }
                              className="px-2.5 py-1 text-xs bg-[#151016] border border-white/10 rounded-md text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
                            >
                              <option value="To Do">To Do</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Linked Blockers */}
          <section className="glass-panel rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#FAF7FA]">Blockers</h2>
                <p className="text-xs text-[#A8A0AA]">Risks and approvals affecting this event</p>
              </div>
              <button
                type="button"
                disabled={linkedTasks.length === 0}
                onClick={() => {
                  setBlockerForm({
                    title: '',
                    description: '',
                    taskId: linkedTasks[0]?.id ?? '',
                    severity: 'Medium',
                  });
                  setBlockerError(null);
                  setBlockerModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FAF7FA] glass-btn-secondary rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Report Blocker
              </button>
            </div>

            {linkedBlockers.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#A8A0AA]">
                No blockers logged for this event.
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {linkedBlockers.map((blocker) => {
                  const reporter = memberById.get(blocker.reportedById);
                  return (
                    <div
                      key={blocker.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs">
                          <span
                            className={`font-semibold ${getBlockerStatusTone(blocker.status)}`}
                          >
                            {blocker.status}
                          </span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className={getSeverityTone(blocker.severity)}>
                            {blocker.severity} severity
                          </span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="text-[#A8A0AA]">
                            Reported by {reporter?.fullName ?? 'Unknown'}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-[#FAF7FA]">{blocker.title}</h3>
                        <p className="text-xs text-[#A8A0AA] leading-relaxed">
                          {blocker.description}
                        </p>
                        {blocker.resolutionNote && (
                          <p className="text-xs text-[#A8A0AA]">
                            <span className="font-medium text-[#FAF7FA]">Note:</span>{' '}
                            {blocker.resolutionNote}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {blocker.status !== 'Resolved' ? (
                          <button
                            type="button"
                            onClick={() =>
                              void updateBlockerStatus(
                                blocker.id,
                                'Resolved',
                                'Marked resolved from event details.'
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Resolve
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void updateBlockerStatus(blocker.id, 'Open')}
                            className="px-3 py-1.5 text-xs font-medium text-[#FAF7FA] glass-btn-secondary rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Team Assignments + Activity Timeline */}
        <div className="lg:col-span-4 min-w-0 space-y-6">
          {/* Team Assignments */}
          <section className="glass-panel rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#FAF7FA]">Team Assignments</h2>
            <p className="mt-0.5 text-xs text-[#A8A0AA]">
              Members actively coordinating this event
            </p>

            {teamAssignments.length === 0 ? (
              <p className="mt-4 text-sm text-[#A8A0AA]">No members assigned yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-white/10">
                {teamAssignments.map(({ member, isLead, totalTasks, completedTasks }) => (
                  <li
                    key={member.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={member.fullName} src={member.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#FAF7FA] truncate">
                          {member.fullName}
                        </p>
                        <p className="text-xs text-[#A8A0AA] truncate">
                          {isLead ? 'Event Lead' : member.role}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-[#FAF7FA]/85 tabular-nums shrink-0">
                      {completedTasks}/{totalTasks} done
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Upcoming Deadlines */}
          <section className="glass-panel rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#FAF7FA]">Deadlines</h2>
            <p className="mt-0.5 text-xs text-[#A8A0AA]">
              Upcoming deliverables for this event
            </p>

            {linkedTasks.filter((t) => t.status !== 'Completed').length === 0 ? (
              <p className="mt-4 text-sm text-[#A8A0AA]">
                No pending task deadlines for this event.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-white/10">
                {linkedTasks
                  .filter((t) => t.status !== 'Completed')
                  .slice(0, 5)
                  .map((task) => {
                    const due = formatDeadlineMeta(task.deadline, task.status);
                    const assignee = memberById.get(task.assigneeId);
                    return (
                      <li
                        key={task.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#FAF7FA] truncate">
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#A8A0AA] truncate">
                            {assignee?.fullName ?? 'Unassigned'}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${due.toneClass}`}
                        >
                          {due.label}
                        </span>
                      </li>
                    );
                  })}
              </ul>
            )}
          </section>

          {/* Activity Timeline */}
          <section className="glass-panel rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#FAF7FA]">Activity Timeline</h2>
            <p className="mt-0.5 text-xs text-[#A8A0AA]">Chronological updates for this event</p>

            {eventActivities.length === 0 ? (
              <p className="mt-4 text-sm text-[#A8A0AA]">
                Updates will appear here as tasks and blockers change.
              </p>
            ) : (
              <ol className="mt-4 divide-y divide-white/10">
                {eventActivities.map((act) => {
                  const actor = memberById.get(act.actorId);
                  return (
                    <li key={act.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-2.5">
                      <Avatar
                        name={actor?.fullName ?? 'Club Member'}
                        src={actor?.avatarUrl}
                        size="xs"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-[#A8A0AA] leading-relaxed">
                          <span className="font-semibold text-[#FAF7FA]">
                            {actor?.fullName ?? 'Club Member'}
                          </span>{' '}
                          {act.summary}
                        </p>
                        <p className="mt-1 text-[11px] font-mono text-[#A8A0AA]/70 tabular-nums">
                          {formatRelativeTimestamp(act.createdAt)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </div>

      {/* Edit Event Modal */}
      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Event"
        subtitle="Update event logistics, team lead, or status."
      >
        <form onSubmit={handleSaveEvent} className="space-y-4" noValidate>
          {editError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {editError}
            </div>
          )}

          <div>
            <label htmlFor="edit-evt-name" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Event name
            </label>
            <input
              id="edit-evt-name"
              type="text"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-evt-date" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Date
              </label>
              <input
                id="edit-evt-date"
                type="date"
                value={editForm.eventDate}
                onChange={(e) => setEditForm({ ...editForm, eventDate: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="edit-evt-status" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Event status
              </label>
              <select
                id="edit-evt-status"
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value as EventStatus })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="On Track">On Track</option>
                <option value="At Risk">At Risk</option>
                <option value="Critical">Critical</option>
                <option value="Planning">Planning</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-evt-lead" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Team lead
              </label>
              <select
                id="edit-evt-lead"
                value={editForm.leadId}
                onChange={(e) => setEditForm({ ...editForm, leadId: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="">
                  {members.length === 0 ? 'Unassigned (no members yet)' : 'Select team lead'}
                </option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-evt-venue" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Location
              </label>
              <input
                id="edit-evt-venue"
                type="text"
                value={editForm.venue}
                onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-evt-att" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Expected attendees
              </label>
              <input
                id="edit-evt-att"
                type="number"
                min={1}
                value={editForm.expectedAttendees}
                onChange={(e) => setEditForm({ ...editForm, expectedAttendees: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] tabular-nums focus:border-[#EC4899] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="edit-evt-budget" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Budget (USD)
              </label>
              <input
                id="edit-evt-budget"
                type="number"
                min={0}
                value={editForm.budgetAllocated}
                onChange={(e) => setEditForm({ ...editForm, budgetAllocated: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] tabular-nums focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-evt-desc" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Description
            </label>
            <textarea
              id="edit-evt-desc"
              rows={3}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none resize-none"
            />
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setDeleteError(null);
                setConfirmDeleteOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-rose-400 hover:bg-rose-500/15 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Add Linked Task Modal */}
      <Modal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Add Task to Event"
        subtitle={event.name}
      >
        <form onSubmit={handleCreateLinkedTask} className="space-y-4" noValidate>
          {taskError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {taskError}
            </div>
          )}

          <div>
            <label htmlFor="evt-task-title" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Task title
            </label>
            <input
              id="evt-task-title"
              type="text"
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              placeholder="e.g., Coordinate mentor sign-in table"
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="evt-task-owner" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Assigned member
              </label>
              <select
                id="evt-task-owner"
                value={taskForm.assigneeId}
                onChange={(e) => setTaskForm({ ...taskForm, assigneeId: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="">
                  {members.length === 0 ? 'Unassigned (no members yet)' : 'Unassigned'}
                </option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="evt-task-deadline" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Deadline
              </label>
              <input
                id="evt-task-deadline"
                type="date"
                value={taskForm.deadline}
                onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="evt-task-priority" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Priority
            </label>
            <select
              id="evt-task-priority"
              value={taskForm.priority}
              onChange={(e) =>
                setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })
              }
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div>
            <label htmlFor="evt-task-desc" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Notes
            </label>
            <textarea
              id="evt-task-desc"
              rows={2}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none resize-none"
            />
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSubmitting ? 'Adding...' : 'Add Task'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Report Linked Blocker Modal */}
      <Modal
        isOpen={blockerModalOpen}
        onClose={() => setBlockerModalOpen(false)}
        title="Report Event Blocker"
        subtitle={event.name}
      >
        <form onSubmit={handleReportLinkedBlocker} className="space-y-4" noValidate>
          {blockerError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {blockerError}
            </div>
          )}

          <div>
            <label htmlFor="evt-blk-title" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Blocker summary
            </label>
            <input
              id="evt-blk-title"
              type="text"
              value={blockerForm.title}
              onChange={(e) => setBlockerForm({ ...blockerForm, title: e.target.value })}
              placeholder="e.g., Missing projector HDMI coupler"
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="evt-blk-task" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Affected task
              </label>
              <select
                id="evt-blk-task"
                value={blockerForm.taskId}
                onChange={(e) => setBlockerForm({ ...blockerForm, taskId: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                {linkedTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="evt-blk-sev" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Severity
              </label>
              <select
                id="evt-blk-sev"
                value={blockerForm.severity}
                onChange={(e) =>
                  setBlockerForm({ ...blockerForm, severity: e.target.value as BlockerSeverity })
                }
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="evt-blk-desc" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Description
            </label>
            <textarea
              id="evt-blk-desc"
              rows={3}
              value={blockerForm.description}
              onChange={(e) => setBlockerForm({ ...blockerForm, description: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none resize-none"
            />
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setBlockerModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSubmitting ? 'Reporting...' : 'Report Blocker'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDeleteEvent()}
        title="Delete Event"
        description={`Delete "${event.name}"? This will also permanently remove ${linkedTasks.length} associated ${
          linkedTasks.length === 1 ? 'task' : 'tasks'
        } and ${linkedBlockers.length} associated ${
          linkedBlockers.length === 1 ? 'blocker' : 'blockers'
        }${
          openBlockersCount > 0 ? ` (${openBlockersCount} currently open)` : ''
        }.`}
        confirmLabel="Delete Event"
        isBusy={isSubmitting}
        error={deleteError}
      />
    </div>
  );
}
