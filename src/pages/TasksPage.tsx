import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckSquare,
  Edit3,
  Plus,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar } from '../components/ui/Avatar';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorBanner, WorkspaceSkeleton } from '../components/ui/StateViews';
import type { ClubTask, TaskPriority, TaskStatus } from '../types/clubsync';
import { formatDeadlineMeta, getDaysUntil, getPriorityTone } from '../utils/formatters';

const COLUMNS: TaskStatus[] = ['To Do', 'In Progress', 'Completed'];
const PRIORITY_FILTERS: Array<'All' | TaskPriority> = ['All', 'High', 'Medium', 'Low'];
const STATUS_FILTERS: Array<'All' | TaskStatus> = ['All', 'To Do', 'In Progress', 'Completed'];

interface TaskFormState {
  title: string;
  description: string;
  eventId: string;
  assigneeId: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: string;
}

const EMPTY_TASK_FORM: TaskFormState = {
  title: '',
  description: '',
  eventId: '',
  assigneeId: '',
  status: 'To Do',
  priority: 'Medium',
  deadline: '',
};

export function TasksPage() {
  const {
    tasks,
    events,
    members,
    blockers,
    currentUser,
    isLoading,
    loadError,
    retryLoad,
    createTask,
    updateTask,
    deleteTask,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState<string>('All');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | TaskPriority>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>('All');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ClubTask | null>(null);
  const [form, setForm] = useState<TaskFormState>(EMPTY_TASK_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof TaskFormState, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [taskToDelete, setTaskToDelete] = useState<ClubTask | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const paramAssignee = searchParams.get('assignee');
    if (paramAssignee) {
      setAssigneeFilter(paramAssignee);
    }
  }, [searchParams]);

  useEffect(() => {
    const paramEventId = searchParams.get('eventId');
    if (searchParams.get('create') === '1') {
      if (!modalOpen) {
        setEditingTask(null);
        setForm({
          ...EMPTY_TASK_FORM,
          eventId: paramEventId || events[0]?.id || '',
          assigneeId: members[0]?.id || '',
        });
        setFormErrors({});
        setSubmitError(null);
        setModalOpen(true);
      } else if (!editingTask) {
        setForm((prev) => {
          const nextEventId = prev.eventId || paramEventId || events[0]?.id || '';
          const nextAssigneeId = prev.assigneeId || members[0]?.id || '';
          if (nextEventId === prev.eventId && nextAssigneeId === prev.assigneeId) {
            return prev;
          }
          return { ...prev, eventId: nextEventId, assigneeId: nextAssigneeId };
        });
      }
    }
  }, [editingTask, events, members, modalOpen, searchParams]);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const openBlockerTaskIds = useMemo(
    () => new Set(blockers.filter((b) => b.status !== 'Resolved').map((b) => b.taskId)),
    [blockers]
  );

  const myTasksCount = useMemo(
    () => tasks.filter((t) => t.assigneeId === currentUser.id).length,
    [currentUser.id, tasks]
  );

  const isMyTasksActive = assigneeFilter === currentUser.id;

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (eventFilter !== 'All' && task.eventId !== eventFilter) return false;
      if (assigneeFilter !== 'All' && task.assigneeId !== assigneeFilter) return false;
      if (priorityFilter !== 'All' && task.priority !== priorityFilter) return false;
      if (statusFilter !== 'All' && task.status !== statusFilter) return false;
      if (!query) return true;
      const assigneeName = memberById.get(task.assigneeId)?.fullName.toLowerCase() ?? '';
      const eventName = eventById.get(task.eventId)?.name.toLowerCase() ?? '';
      return (
        task.title.toLowerCase().includes(query) ||
        task.description.toLowerCase().includes(query) ||
        assigneeName.includes(query) ||
        eventName.includes(query)
      );
    });
  }, [
    assigneeFilter,
    eventById,
    eventFilter,
    memberById,
    priorityFilter,
    search,
    statusFilter,
    tasks,
  ]);

  const tasksByColumn = useMemo(() => {
    const grouped: Record<TaskStatus, ClubTask[]> = {
      'To Do': [],
      'In Progress': [],
      Completed: [],
    };
    filteredTasks
      .slice()
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .forEach((task) => {
        grouped[task.status].push(task);
      });
    return grouped;
  }, [filteredTasks]);

  const openCreateModal = (initialStatus: TaskStatus = 'To Do') => {
    setEditingTask(null);
    setForm({
      ...EMPTY_TASK_FORM,
      status: initialStatus,
      eventId: eventFilter !== 'All' ? eventFilter : events[0]?.id || '',
      assigneeId: assigneeFilter !== 'All' ? assigneeFilter : members[0]?.id || '',
    });
    setFormErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const openEditModal = (task: ClubTask) => {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description,
      eventId: task.eventId,
      assigneeId: task.assigneeId,
      status: task.status,
      priority: task.priority,
      deadline: task.deadline,
    });
    setFormErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingTask(null);
    setFormErrors({});
    setSubmitError(null);
    if (searchParams.has('create') || searchParams.has('eventId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      next.delete('eventId');
      setSearchParams(next, { replace: true });
    }
  };

  const validate = (): boolean => {
    const errors: Partial<Record<keyof TaskFormState, string>> = {};
    if (form.title.trim().length < 3) {
      errors.title = 'Task title must be at least 3 characters.';
    }
    if (!form.eventId) {
      errors.eventId = 'Link this task to an event.';
    }
    if (
      !form.assigneeId &&
      members.length > 0 &&
      !(editingTask && editingTask.assigneeId === '')
    ) {
      errors.assigneeId = 'Assign a club member.';
    }
    if (!form.deadline) {
      errors.deadline = 'Choose a deadline.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    const res = editingTask
      ? await updateTask(editingTask.id, {
          title: form.title.trim(),
          description: form.description.trim(),
          eventId: form.eventId,
          assigneeId: form.assigneeId,
          status: form.status,
          priority: form.priority,
          deadline: form.deadline,
        })
      : await createTask({
          title: form.title.trim(),
          description: form.description.trim(),
          eventId: form.eventId,
          assigneeId: form.assigneeId,
          status: form.status,
          priority: form.priority,
          deadline: form.deadline,
        });
    setIsSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error ?? 'Could not save task.');
      return;
    }

    closeModal();
  };

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return;
    setDeleteError(null);
    setIsSubmitting(true);
    const res = await deleteTask(taskToDelete.id);
    setIsSubmitting(false);
    if (!res.ok) {
      setDeleteError(res.error ?? 'Could not delete task.');
      return;
    }
    setTaskToDelete(null);
    if (editingTask?.id === taskToDelete.id) {
      closeModal();
    }
  };

  const handleMoveColumn = async (task: ClubTask, nextStatus: TaskStatus) => {
    if (task.status === nextStatus) return;
    await updateTask(task.id, { status: nextStatus });
  };

  const handleDropOnColumn = async (e: React.DragEvent, column: TaskStatus) => {
    e.preventDefault();
    setDragOverCol(null);
    const droppedId = draggedTaskId || e.dataTransfer.getData('text/plain');
    setDraggedTaskId(null);
    if (!droppedId) return;
    const task = tasks.find((t) => t.id === droppedId);
    if (task && task.status !== column) {
      await updateTask(task.id, { status: column });
    }
  };

  const handleAssigneeFilterChange = (nextValue: string) => {
    setAssigneeFilter(nextValue);
    if (searchParams.has('assignee')) {
      const next = new URLSearchParams(searchParams);
      next.delete('assignee');
      setSearchParams(next, { replace: true });
    }
  };

  const toggleMyTasks = () => {
    const nextValue = assigneeFilter === currentUser.id ? 'All' : currentUser.id;
    handleAssigneeFilterChange(nextValue);
  };

  const resetFilters = () => {
    setSearch('');
    setEventFilter('All');
    setAssigneeFilter('All');
    setPriorityFilter('All');
    setStatusFilter('All');
    if (searchParams.has('assignee')) {
      const next = new URLSearchParams(searchParams);
      next.delete('assignee');
      setSearchParams(next, { replace: true });
    }
  };

  if (isLoading) return <WorkspaceSkeleton />;
  if (loadError) return <ErrorBanner message={loadError} onRetry={() => void retryLoad()} />;

  const visibleColumns =
    statusFilter === 'All' ? COLUMNS : COLUMNS.filter((col) => col === statusFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#FAF7FA] tracking-tight">Tasks</h1>
          <p className="mt-1 text-sm text-[#A8A0AA]">
            Coordinate deliverables across events. Drag cards or use controls to update status.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleMyTasks}
            aria-pressed={isMyTasksActive}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              isMyTasksActive
                ? 'bg-[#EC4899]/15 text-[#F9A8D4] border-[#EC4899]/45'
                : 'bg-[#151016] text-[#FAF7FA]/85 border-white/10 hover:border-[#EC4899]/40 hover:text-[#FAF7FA]'
            }`}
          >
            <User className="h-4 w-4" />
            <span>My Tasks</span>
            <span className="font-mono text-xs tabular-nums opacity-80">({myTasksCount})</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('To Do')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Task
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-[#A8A0AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks, owners, or events..."
              aria-label="Search tasks"
              className="w-full pl-10 pr-4 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            aria-label="Filter by event"
            className="px-3 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
          >
            <option value="All">All events</option>
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => handleAssigneeFilterChange(e.target.value)}
            aria-label="Filter by assignee"
            className="px-3 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
          >
            <option value="All">All members</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | TaskStatus)}
            aria-label="Filter by status"
            className="px-3 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
          >
            {STATUS_FILTERS.map((status) => (
              <option key={status} value={status}>
                {status === 'All' ? 'All statuses' : status}
              </option>
            ))}
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter by priority"
          className="inline-flex items-center p-1 bg-[#151016] border border-white/10 rounded-lg self-start xl:self-auto overflow-x-auto max-w-full"
        >
          {PRIORITY_FILTERS.map((priority) => (
            <button
              key={priority}
              type="button"
              onClick={() => setPriorityFilter(priority)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                priorityFilter === priority
                  ? 'bg-[#EC4899] text-white'
                  : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
              }`}
            >
              {priority === 'All' ? 'All priorities' : priority}
            </button>
          ))}
        </div>
      </div>

      {/* Kanban Board */}
      {tasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No tasks yet. Start by creating your first task."
          description="Break down upcoming events into clear tasks with owners and deadlines."
          actionLabel="Create First Task"
          onAction={() => openCreateModal('To Do')}
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No tasks match these filters"
          description="Clear one or more filters to see all club tasks across the board."
          actionLabel="Reset Filters"
          onAction={resetFilters}
        />
      ) : (
        <div
          className={`grid grid-cols-1 ${
            visibleColumns.length === 1 ? 'lg:grid-cols-1 max-w-2xl' : 'lg:grid-cols-3'
          } gap-5 items-start`}
        >
          {visibleColumns.map((column) => {
            const colIdx = COLUMNS.indexOf(column);
            const colTasks = tasksByColumn[column];
            const isDropActive = dragOverCol === column;

            return (
              <section
                key={column}
                aria-label={`${column} column`}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverCol !== column) setDragOverCol(column);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverCol((prev) => (prev === column ? null : prev));
                  }
                }}
                onDrop={(e) => void handleDropOnColumn(e, column)}
                className={`min-w-0 rounded-xl p-4 transition-colors min-h-[420px] ${
                  isDropActive
                    ? 'bg-[#EC4899]/10 border border-[#EC4899]/60'
                    : 'glass-panel'
                }`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between gap-2 mb-3.5 px-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-[#FAF7FA]">{column}</h2>
                    <span className="text-xs font-mono text-[#A8A0AA] tabular-nums">
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateModal(column)}
                    aria-label={`Add task to ${column}`}
                    className="h-7 w-7 rounded-md text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 flex items-center justify-center transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Column Cards */}
                {colTasks.length === 0 ? (
                  <div className="py-10 px-4 text-center border border-dashed border-white/15 rounded-lg text-xs text-[#A8A0AA]">
                    No tasks in {column}. Drag a task here or add a new one.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {colTasks.map((task) => {
                      const assignee = memberById.get(task.assigneeId);
                      const event = eventById.get(task.eventId);
                      const due = formatDeadlineMeta(task.deadline, task.status);
                      const hasBlocker = openBlockerTaskIds.has(task.id);
                      const isOverdue =
                        task.status !== 'Completed' && getDaysUntil(task.deadline) < 0;
                      const isDragging = draggedTaskId === task.id;

                      return (
                        <article
                          key={task.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', task.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggedTaskId(task.id);
                          }}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverCol(null);
                          }}
                          className={`rounded-lg border p-4 transition-colors cursor-grab active:cursor-grabbing ${
                            isDragging ? 'opacity-50 ' : ''
                          }${
                            isOverdue
                              ? 'bg-[#0F0A10]/85 border-rose-500/40 hover:border-rose-400/60'
                              : 'bg-[#0F0A10]/85 border-white/10 hover:border-[#EC4899]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className={`font-medium ${getPriorityTone(task.priority)}`}>
                              {task.priority} priority
                            </span>
                            <div className="flex items-center gap-2">
                              {isOverdue && (
                                <span className="text-rose-400 font-semibold">Overdue</span>
                              )}
                              {hasBlocker && (
                                <Link
                                  to="/app/blockers"
                                  className="text-rose-400 font-medium hover:underline"
                                >
                                  Blocked
                                </Link>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openEditModal(task)}
                            className="mt-2 block text-left w-full group"
                          >
                            <h3 className="text-sm font-semibold text-[#FAF7FA] group-hover:text-[#F472B6] leading-snug transition-colors">
                              {task.title}
                            </h3>
                          </button>

                          {event && (
                            <p className="mt-1.5 text-xs text-[#A8A0AA] truncate">
                              <Link
                                to={`/app/events/${event.id}`}
                                className="hover:text-[#F472B6] transition-colors"
                              >
                                {event.name}
                              </Link>
                            </p>
                          )}

                          <p className={`mt-2 text-xs font-mono tabular-nums ${due.toneClass}`}>
                            {due.label}
                          </p>

                          <div className="mt-3.5 pt-3 border-t border-white/10 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <Avatar
                                  name={assignee?.fullName ?? 'Unassigned'}
                                  src={assignee?.avatarUrl}
                                  size="xs"
                                />
                                <span className="text-xs text-[#FAF7FA]/85 truncate">
                                  {assignee?.fullName ?? 'Unassigned'}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(task)}
                                  title={`Edit "${task.title}"`}
                                  aria-label={`Edit "${task.title}"`}
                                  className="h-7 w-7 rounded-md text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 flex items-center justify-center transition-colors"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteError(null);
                                    setTaskToDelete(task);
                                  }}
                                  title={`Delete "${task.title}"`}
                                  aria-label={`Delete "${task.title}"`}
                                  className="h-7 w-7 rounded-md text-[#A8A0AA] hover:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Status Dropdown + Quick Column Arrows */}
                            <div className="flex items-center justify-between gap-2">
                              <select
                                aria-label={`Status for ${task.title}`}
                                value={task.status}
                                onChange={(e) =>
                                  void handleMoveColumn(task, e.target.value as TaskStatus)
                                }
                                className="flex-1 min-w-0 px-2.5 py-1 text-xs bg-[#151016] border border-white/10 rounded-md text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
                              >
                                <option value="To Do">To Do</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Completed">Completed</option>
                              </select>

                              <div className="flex items-center gap-1 shrink-0">
                                {colIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleMoveColumn(task, COLUMNS[colIdx - 1])
                                    }
                                    title={`Move to ${COLUMNS[colIdx - 1]}`}
                                    aria-label={`Move "${task.title}" to ${COLUMNS[colIdx - 1]}`}
                                    className="h-7 w-7 rounded-md text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 flex items-center justify-center transition-colors"
                                  >
                                    <ArrowLeft className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {colIdx < COLUMNS.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleMoveColumn(task, COLUMNS[colIdx + 1])
                                    }
                                    title={`Move to ${COLUMNS[colIdx + 1]}`}
                                    aria-label={`Move "${task.title}" to ${COLUMNS[colIdx + 1]}`}
                                    className="h-7 w-7 rounded-md text-[#A8A0AA] hover:text-[#F9A8D4] hover:bg-[#EC4899]/15 flex items-center justify-center transition-colors"
                                  >
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={editingTask ? 'Edit Task' : 'Add Task'}
        subtitle={
          editingTask
            ? 'Update assignment, priority, deadline, or status.'
            : 'Assign a deliverable with an owner and clear deadline.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {submitError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Task title
            </label>
            <input
              id="task-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Confirm keynote projector adapter"
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
            {formErrors.title && <p className="mt-1 text-xs text-rose-400">{formErrors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-event" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Related event
              </label>
              <select
                id="task-event"
                value={form.eventId}
                onChange={(e) => setForm({ ...form, eventId: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="">Select event</option>
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
              {formErrors.eventId && (
                <p className="mt-1 text-xs text-rose-400">{formErrors.eventId}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="task-assignee"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Assigned member
              </label>
              <select
                id="task-assignee"
                value={form.assigneeId}
                onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="">
                  {members.length === 0
                    ? 'Unassigned (no members yet)'
                    : editingTask && editingTask.assigneeId === ''
                      ? 'Unassigned'
                      : 'Select member'}
                </option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
              {formErrors.assigneeId && (
                <p className="mt-1 text-xs text-rose-400">{formErrors.assigneeId}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="task-deadline"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Deadline
              </label>
              <input
                id="task-deadline"
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              />
              {formErrors.deadline && (
                <p className="mt-1 text-xs text-rose-400">{formErrors.deadline}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
                className="w-full px-3 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="task-status"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Status
              </label>
              <select
                id="task-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
                className="w-full px-3 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
            >
              Description
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Include checklists, vendor contacts, or handoff requirements..."
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none resize-none"
            />
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            {editingTask ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setDeleteError(null);
                  setTaskToDelete(editingTask);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-rose-400 hover:bg-rose-500/15 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {isSubmitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Delete Task Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete Task"
        description={
          taskToDelete
            ? `Delete "${taskToDelete.title}"? Any blockers linked directly to this task will also be removed, and event progress will recalculate immediately.`
            : ''
        }
        confirmLabel="Delete Task"
        isBusy={isSubmitting}
        error={deleteError}
      />
    </div>
  );
}
