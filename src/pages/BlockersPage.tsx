import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar } from '../components/ui/Avatar';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorBanner, WorkspaceSkeleton } from '../components/ui/StateViews';
import type { Blocker, BlockerSeverity, BlockerStatus } from '../types/clubsync';
import {
  formatRelativeTimestamp,
  getBlockerStatusTone,
  getEventStatusTone,
  getSeverityTone,
} from '../utils/formatters';

const STATUS_FILTERS: Array<'All' | BlockerStatus> = ['All', 'Open', 'In Review', 'Resolved'];
const SEVERITY_FILTERS: Array<'All' | BlockerSeverity> = [
  'All',
  'Critical',
  'High',
  'Medium',
  'Low',
];

function formatDateTimeLabel(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface BlockerFormState {
  title: string;
  description: string;
  taskId: string;
  severity: BlockerSeverity;
}

const INITIAL_BLOCKER_FORM: BlockerFormState = {
  title: '',
  description: '',
  taskId: '',
  severity: 'Medium',
};

export function BlockersPage() {
  const {
    blockers,
    tasks,
    events,
    members,
    currentUser,
    isLoading,
    loadError,
    retryLoad,
    reportBlocker,
    updateBlocker,
    updateBlockerStatus,
    deleteBlocker,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BlockerStatus>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | BlockerSeverity>('All');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingBlocker, setEditingBlocker] = useState<Blocker | null>(null);
  const [form, setForm] = useState<BlockerFormState>(INITIAL_BLOCKER_FORM);
  const [formTimestampPreview, setFormTimestampPreview] = useState<string>('');
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof BlockerFormState, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [resolvingBlocker, setResolvingBlocker] = useState<Blocker | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [resolutionError, setResolutionError] = useState<string | null>(null);
  const [blockerToDelete, setBlockerToDelete] = useState<Blocker | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openReportModal = () => {
    setEditingBlocker(null);
    setForm({
      ...INITIAL_BLOCKER_FORM,
      taskId: tasks[0]?.id ?? '',
      severity: 'Medium',
    });
    setFormTimestampPreview(new Date().toISOString());
    setFormErrors({});
    setSubmitError(null);
    setModalMode('create');
  };

  const openEditModal = (blocker: Blocker) => {
    setEditingBlocker(blocker);
    setForm({
      title: blocker.title,
      description: blocker.description,
      taskId: blocker.taskId,
      severity: blocker.severity,
    });
    setFormTimestampPreview(blocker.createdAt);
    setFormErrors({});
    setSubmitError(null);
    setModalMode('edit');
  };

  const modalModeRef = useRef(modalMode);
  modalModeRef.current = modalMode;

  useEffect(() => {
    if (searchParams.get('create') !== '1') return;
    if (modalModeRef.current !== 'create') {
      setEditingBlocker(null);
      setForm({
        ...INITIAL_BLOCKER_FORM,
        taskId: tasks[0]?.id ?? '',
        severity: 'Medium',
      });
      setFormTimestampPreview(new Date().toISOString());
      setFormErrors({});
      setSubmitError(null);
      setModalMode('create');
    } else if (tasks[0]?.id) {
      setForm((prev) => (prev.taskId ? prev : { ...prev, taskId: tasks[0].id }));
    }
  }, [searchParams, tasks]);

  const closeBlockerModal = () => {
    setModalMode(null);
    setEditingBlocker(null);
    setFormErrors({});
    setSubmitError(null);
    if (searchParams.has('create')) {
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  };

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const counts = useMemo(() => {
    let totalOpen = 0;
    let openOnly = 0;
    let inReview = 0;
    let resolved = 0;
    let criticalOpen = 0;
    let criticalTotal = 0;

    for (const blocker of blockers) {
      if (blocker.severity === 'Critical') {
        criticalTotal += 1;
      }
      if (blocker.status === 'Resolved') {
        resolved += 1;
      } else {
        totalOpen += 1;
        if (blocker.status === 'Open') openOnly += 1;
        else if (blocker.status === 'In Review') inReview += 1;
        if (blocker.severity === 'Critical') criticalOpen += 1;
      }
    }

    return {
      totalOpen,
      openOnly,
      inReview,
      resolved,
      criticalOpen,
      criticalTotal,
    };
  }, [blockers]);

  const filteredBlockers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const severityRank: Record<BlockerSeverity, number> = {
      Critical: 0,
      High: 1,
      Medium: 2,
      Low: 3,
    };

    return blockers
      .filter((b) => {
        if (statusFilter !== 'All' && b.status !== statusFilter) return false;
        if (severityFilter !== 'All' && b.severity !== severityFilter) return false;
        if (!query) return true;
        const taskTitle = taskById.get(b.taskId)?.title.toLowerCase() ?? '';
        const eventName = eventById.get(b.eventId)?.name.toLowerCase() ?? '';
        const reporterName = memberById.get(b.reportedById)?.fullName.toLowerCase() ?? '';
        return (
          b.title.toLowerCase().includes(query) ||
          b.description.toLowerCase().includes(query) ||
          taskTitle.includes(query) ||
          eventName.includes(query) ||
          reporterName.includes(query)
        );
      })
      .sort((a, b) => {
        const resolvedDiff = Number(a.status === 'Resolved') - Number(b.status === 'Resolved');
        if (resolvedDiff !== 0) return resolvedDiff;
        const sevDiff = severityRank[a.severity] - severityRank[b.severity];
        if (sevDiff !== 0) return sevDiff;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [blockers, eventById, memberById, search, severityFilter, statusFilter, taskById]);

  const validateForm = (): boolean => {
    const errors: Partial<Record<keyof BlockerFormState, string>> = {};
    if (form.title.trim().length < 4) {
      errors.title = 'Enter a concise blocker summary (at least 4 characters).';
    }
    if (form.description.trim().length < 10) {
      errors.description = 'Describe what is blocked and what is needed (at least 10 characters).';
    }
    if (!form.taskId) {
      errors.taskId = 'Select the related task.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitBlocker = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validateForm()) return;

    const linkedTask = taskById.get(form.taskId);
    setIsSubmitting(true);

    if (modalMode === 'edit' && editingBlocker) {
      const res = await updateBlocker(editingBlocker.id, {
        title: form.title.trim(),
        description: form.description.trim(),
        taskId: form.taskId,
        eventId: linkedTask?.eventId ?? '',
        severity: form.severity,
      });
      setIsSubmitting(false);
      if (!res.ok) {
        setSubmitError(res.error ?? 'Could not update blocker.');
        return;
      }
      closeBlockerModal();
      return;
    }

    const res = await reportBlocker({
      title: form.title.trim(),
      description: form.description.trim(),
      taskId: form.taskId,
      eventId: linkedTask?.eventId ?? '',
      reportedById: currentUser.id,
      severity: form.severity,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error ?? 'Could not report blocker.');
      return;
    }

    setForm(INITIAL_BLOCKER_FORM);
    closeBlockerModal();
  };

  const handleConfirmResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingBlocker) return;
    if (resolutionNote.trim().length < 5) {
      setResolutionError('Add a brief resolution note (at least 5 characters) for club records.');
      return;
    }

    setIsSubmitting(true);
    const res = await updateBlockerStatus(
      resolvingBlocker.id,
      'Resolved',
      resolutionNote.trim()
    );
    setIsSubmitting(false);

    if (!res.ok) {
      setResolutionError(res.error ?? 'Could not resolve blocker.');
      return;
    }
    setResolvingBlocker(null);
    setResolutionNote('');
    setResolutionError(null);
  };

  const handleDeleteBlocker = async () => {
    if (!blockerToDelete) return;
    setDeleteError(null);
    setIsSubmitting(true);
    const res = await deleteBlocker(blockerToDelete.id);
    setIsSubmitting(false);
    if (!res.ok) {
      setDeleteError(res.error ?? 'Could not delete blocker.');
      return;
    }
    setBlockerToDelete(null);
  };

  if (isLoading) return <WorkspaceSkeleton />;
  if (loadError) return <ErrorBanner message={loadError} onRetry={() => void retryLoad()} />;

  const activeReporter =
    modalMode === 'edit' && editingBlocker
      ? memberById.get(editingBlocker.reportedById) ?? currentUser
      : currentUser;

  const selectedTaskEvent = form.taskId
    ? eventById.get(taskById.get(form.taskId)?.eventId ?? '')
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#FAF7FA] tracking-tight">Blockers</h1>
          <p className="mt-1 text-sm text-[#A8A0AA]">
            Track unresolved bottlenecks, automatically update event health, and clear risks before deadlines slip.
          </p>
        </div>
        <button
          type="button"
          onClick={openReportModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Report Blocker
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-xl p-5">
          <p className="text-xs font-medium text-[#A8A0AA]">Total Open Blockers</p>
          <p className="mt-1.5 text-2xl font-bold font-display text-amber-400 tabular-nums">
            {counts.totalOpen}
          </p>
          <p className="mt-1 text-xs text-[#A8A0AA] tabular-nums">
            {counts.openOnly} open · {counts.inReview} in review
          </p>
        </div>
        <div className="glass-panel rounded-xl p-5">
          <p className="text-xs font-medium text-[#A8A0AA]">Critical Blockers</p>
          <p
            className={`mt-1.5 text-2xl font-bold font-display tabular-nums ${
              counts.criticalOpen > 0 ? 'text-rose-400' : 'text-[#FAF7FA]'
            }`}
          >
            {counts.criticalOpen}
          </p>
          <p className="mt-1 text-xs text-[#A8A0AA] tabular-nums">
            {counts.criticalOpen > 0
              ? 'Unresolved critical risks impacting event health'
              : `${counts.criticalTotal} total critical logged`}
          </p>
        </div>
        <div className="glass-panel rounded-xl p-5">
          <p className="text-xs font-medium text-[#A8A0AA]">Resolved Blockers</p>
          <p className="mt-1.5 text-2xl font-bold font-display text-emerald-400 tabular-nums">
            {counts.resolved}
          </p>
          <p className="mt-1 text-xs text-[#A8A0AA]">Cleared and documented</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[#A8A0AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search blocker descriptions, tasks, events, or reporters..."
              aria-label="Search blockers"
              className="w-full pl-10 pr-4 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'All' | BlockerSeverity)}
            aria-label="Filter blockers by severity"
            className="px-3 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
          >
            {SEVERITY_FILTERS.map((sev) => (
              <option key={sev} value={sev}>
                {sev === 'All' ? 'All severities' : `${sev} severity`}
              </option>
            ))}
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter blockers by status"
          className="inline-flex items-center p-1 bg-[#151016] border border-white/10 rounded-lg self-start lg:self-auto overflow-x-auto max-w-full"
        >
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? 'bg-[#EC4899] text-white'
                  : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Blockers List */}
      {filteredBlockers.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" />}
          title={
            blockers.length === 0
              ? 'No active blockers. Your team is on track!'
              : 'No matching blockers'
          }
          description={
            blockers.length === 0
              ? 'Report a blocker whenever a task waits on external approvals or resources.'
              : 'Adjust your search query, severity filter, or resolution status filter.'
          }
          actionLabel={blockers.length === 0 ? 'Report Blocker' : 'Reset Filters'}
          onAction={() => {
            if (blockers.length === 0) {
              openReportModal();
            } else {
              setSearch('');
              setStatusFilter('All');
              setSeverityFilter('All');
            }
          }}
        />
      ) : (
        <div className="space-y-4">
          {filteredBlockers.map((blocker) => {
            const relatedTask = taskById.get(blocker.taskId);
            const relatedEvent = eventById.get(blocker.eventId);
            const reporter = memberById.get(blocker.reportedById);

            return (
              <article
                key={blocker.id}
                className="glass-panel rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span className={`font-semibold ${getBlockerStatusTone(blocker.status)}`}>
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
                      <span
                        title={formatDateTimeLabel(blocker.createdAt)}
                        className="text-[#A8A0AA] font-mono tabular-nums inline-flex items-center gap-1"
                      >
                        <Clock className="h-3 w-3 text-[#A8A0AA]/70" />
                        {formatDateTimeLabel(blocker.createdAt)} (
                        {formatRelativeTimestamp(blocker.createdAt)})
                      </span>
                    </div>

                    <h2 className="text-base font-semibold text-[#FAF7FA]">{blocker.title}</h2>
                    <p className="text-sm text-[#A8A0AA] leading-relaxed">{blocker.description}</p>
                  </div>

                  {/* Resolution & Edit Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {blocker.status === 'Open' && (
                      <button
                        type="button"
                        onClick={() => void updateBlockerStatus(blocker.id, 'In Review')}
                        className="px-3.5 py-2 text-xs font-medium text-[#FAF7FA] glass-btn-secondary rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Move to In Review
                      </button>
                    )}

                    {blocker.status !== 'Resolved' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setResolvingBlocker(blocker);
                          setResolutionNote(blocker.resolutionNote ?? '');
                          setResolutionError(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Resolved
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void updateBlockerStatus(blocker.id, 'Open')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FAF7FA] glass-btn-secondary rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reopen
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditModal(blocker)}
                      title={`Edit blocker "${blocker.title}"`}
                      aria-label={`Edit blocker "${blocker.title}"`}
                      className="h-8 w-8 rounded-lg text-[#A8A0AA] hover:text-[#F9A8D4] hover:bg-[#EC4899]/15 flex items-center justify-center transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setBlockerToDelete(blocker);
                      }}
                      title="Delete blocker"
                      aria-label={`Delete blocker "${blocker.title}"`}
                      className="h-8 w-8 rounded-lg text-[#A8A0AA] hover:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {blocker.resolutionNote && (
                  <div className="pt-3 border-t border-white/10 text-xs text-[#A8A0AA]">
                    <span className="font-semibold text-[#FAF7FA]">Resolution note: </span>
                    {blocker.resolutionNote}
                    {blocker.resolvedAt && (
                      <span className="ml-2 text-[#A8A0AA]/70 font-mono">
                        (Cleared {formatDateTimeLabel(blocker.resolvedAt)})
                      </span>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#A8A0AA]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <span>
                      Related task:{' '}
                      <Link to="/app/tasks" className="font-medium text-[#FAF7FA] hover:text-[#F472B6] transition-colors">
                        {relatedTask?.title ?? 'Unlinked task'}
                      </Link>
                    </span>
                    {relatedEvent && (
                      <span>
                        Event:{' '}
                        <Link
                          to={`/app/events/${relatedEvent.id}`}
                          className="font-medium text-[#F472B6] hover:text-[#F9A8D4] transition-colors"
                        >
                          {relatedEvent.name}
                        </Link>{' '}
                        <span className={`ml-1 ${getEventStatusTone(relatedEvent.status)}`}>
                          ({relatedEvent.status})
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Avatar
                      name={reporter?.fullName ?? 'Club Member'}
                      src={reporter?.avatarUrl}
                      size="xs"
                    />
                    <span className="text-[#A8A0AA]">
                      Reported by <span className="font-medium text-[#FAF7FA]">{reporter?.fullName ?? 'Unknown'}</span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Report / Edit Blocker Modal */}
      <Modal
        isOpen={modalMode !== null}
        onClose={closeBlockerModal}
        title={modalMode === 'edit' ? 'Edit Blocker' : 'Report Blocker'}
        subtitle={
          modalMode === 'edit'
            ? 'Update affected task, severity level, or blocker details.'
            : 'Flag an issue stalling a task. Related event health updates automatically.'
        }
      >
        <form onSubmit={handleSubmitBlocker} className="space-y-4" noValidate>
          {submitError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="blocker-task" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Related task
            </label>
            <select
              id="blocker-task"
              value={form.taskId}
              onChange={(e) => setForm({ ...form, taskId: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
            >
              <option value="">Select affected task</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({eventById.get(t.eventId)?.name ?? 'General'})
                </option>
              ))}
            </select>
            {formErrors.taskId && <p className="mt-1 text-xs text-rose-400">{formErrors.taskId}</p>}
            {selectedTaskEvent && (
              <p className="mt-1 text-xs text-[#A8A0AA]">
                Linked event: <span className="font-medium text-[#FAF7FA]">{selectedTaskEvent.name}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="blocker-title" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Blocker summary
              </label>
              <input
                id="blocker-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Auditorium overnight access awaiting signature"
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
              />
              {formErrors.title && <p className="mt-1 text-xs text-rose-400">{formErrors.title}</p>}
            </div>

            <div>
              <label
                htmlFor="blocker-severity"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Severity
              </label>
              <select
                id="blocker-severity"
                value={form.severity}
                onChange={(e) =>
                  setForm({ ...form, severity: e.target.value as BlockerSeverity })
                }
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                {modalMode === 'edit' && editingBlocker?.severity === 'High' && (
                  <option value="High">High</option>
                )}
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="blocker-description"
              className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
            >
              Blocker description
            </label>
            <textarea
              id="blocker-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explain what is holding up progress and who can unblock it..."
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none resize-none"
            />
            {formErrors.description && (
              <p className="mt-1 text-xs text-rose-400">{formErrors.description}</p>
            )}
          </div>

          {/* Automatic reporter & creation timestamp */}
          <div className="p-3 rounded-lg bg-[#0F0A10]/85 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-[#A8A0AA]">Reporting user</p>
              <div className="mt-1 flex items-center gap-2">
                <Avatar
                  name={activeReporter.fullName}
                  src={activeReporter.avatarUrl}
                  size="xs"
                />
                <span className="font-medium text-[#FAF7FA]">{activeReporter.fullName}</span>
              </div>
            </div>
            <div>
              <p className="text-[#A8A0AA]">Creation timestamp</p>
              <p className="mt-1.5 font-mono text-[#FAF7FA]/85 tabular-nums">
                {formatDateTimeLabel(formTimestampPreview || new Date().toISOString())}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeBlockerModal}
              className="px-4 py-2 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSubmitting
                ? modalMode === 'edit'
                  ? 'Saving...'
                  : 'Submitting...'
                : modalMode === 'edit'
                  ? 'Save Changes'
                  : 'Report Blocker'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Resolve Blocker Modal */}
      <Modal
        isOpen={Boolean(resolvingBlocker)}
        onClose={() => {
          setResolvingBlocker(null);
          setResolutionError(null);
        }}
        title="Resolve Blocker"
        subtitle={resolvingBlocker?.title}
      >
        <form onSubmit={handleConfirmResolve} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="resolution-note"
              className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
            >
              Resolution summary
            </label>
            <textarea
              id="resolution-note"
              rows={3}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="Document how the blocker was cleared (e.g., permit reference number, approval email)..."
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none resize-none"
            />
            {resolutionError && <p className="mt-1 text-xs text-rose-400">{resolutionError}</p>}
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setResolvingBlocker(null)}
              className="px-4 py-2 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSubmitting ? 'Saving...' : 'Confirm Resolution'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(blockerToDelete)}
        onClose={() => setBlockerToDelete(null)}
        onConfirm={() => void handleDeleteBlocker()}
        title="Delete Blocker"
        description={
          blockerToDelete
            ? `Delete "${blockerToDelete.title}"? This removes the blocker from the log and recalculates event health.`
            : ''
        }
        confirmLabel="Delete Blocker"
        isBusy={isSubmitting}
        error={deleteError}
      />
    </div>
  );
}
