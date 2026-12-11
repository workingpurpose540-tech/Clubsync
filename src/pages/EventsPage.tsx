import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Edit3,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar } from '../components/ui/Avatar';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorBanner, WorkspaceSkeleton } from '../components/ui/StateViews';
import type { ClubEvent, EventStatus } from '../types/clubsync';
import {
  computeEventProgress,
  evaluateEventHealth,
  formatCurrency,
  formatShortDate,
  getEventStatusTone,
  getTodayDateKey,
} from '../utils/formatters';

type EventCategoryFilter = 'All' | 'Upcoming' | 'Active' | 'Completed';

const CATEGORY_FILTERS: EventCategoryFilter[] = ['All', 'Upcoming', 'Active', 'Completed'];
const STATUS_OPTIONS: Array<'All' | EventStatus> = [
  'All',
  'On Track',
  'At Risk',
  'Critical',
  'Planning',
  'Completed',
];

interface EventFormState {
  name: string;
  eventDate: string;
  venue: string;
  status: EventStatus;
  leadId: string;
  expectedAttendees: string;
  budgetAllocated: string;
  description: string;
}

const INITIAL_FORM: EventFormState = {
  name: '',
  eventDate: '',
  venue: '',
  status: 'Planning',
  leadId: '',
  expectedAttendees: '80',
  budgetAllocated: '1000',
  description: '',
};

export function EventsPage() {
  const {
    events,
    tasks,
    blockers,
    members,
    isLoading,
    loadError,
    retryLoad,
    createEvent,
    updateEvent,
    deleteEvent,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<EventCategoryFilter>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | EventStatus>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<ClubEvent | null>(null);
  const [form, setForm] = useState<EventFormState>(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof EventFormState, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [eventToDelete, setEventToDelete] = useState<ClubEvent | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      if (!modalOpen) {
        setEditingEvent(null);
        setModalOpen(true);
        setForm({
          ...INITIAL_FORM,
          leadId: members[0]?.id || '',
        });
        setFormErrors({});
        setSubmitError(null);
      } else if (!editingEvent && !form.leadId && members[0]?.id) {
        setForm((prev) => (prev.leadId ? prev : { ...prev, leadId: members[0].id }));
      }
    }
  }, [editingEvent, form.leadId, members, modalOpen, searchParams]);

  const closeModal = () => {
    setModalOpen(false);
    setEditingEvent(null);
    setFormErrors({});
    setSubmitError(null);
    if (searchParams.has('create')) {
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  };

  const openCreateModal = () => {
    setEditingEvent(null);
    setForm({
      ...INITIAL_FORM,
      leadId: members[0]?.id ?? '',
    });
    setFormErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const openEditModal = (evt: ClubEvent) => {
    setEditingEvent(evt);
    setForm({
      name: evt.name,
      eventDate: evt.eventDate,
      venue: evt.venue,
      status: evt.status,
      leadId: evt.leadId,
      expectedAttendees: String(evt.expectedAttendees),
      budgetAllocated: String(evt.budgetAllocated),
      description: evt.description,
    });
    setFormErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const todayKey = getTodayDateKey();

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return events
      .filter((evt) => {
        if (categoryFilter === 'Upcoming') {
          if (evt.status === 'Completed' || evt.eventDate < todayKey) return false;
        } else if (categoryFilter === 'Active') {
          if (evt.status === 'Completed') return false;
        } else if (categoryFilter === 'Completed') {
          if (evt.status !== 'Completed') return false;
        }

        if (statusFilter !== 'All' && evt.status !== statusFilter) return false;

        if (!query) return true;
        const leadName = memberById.get(evt.leadId)?.fullName.toLowerCase() ?? '';
        return (
          evt.name.toLowerCase().includes(query) ||
          evt.venue.toLowerCase().includes(query) ||
          evt.description.toLowerCase().includes(query) ||
          leadName.includes(query)
        );
      })
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  }, [categoryFilter, events, memberById, search, statusFilter, todayKey]);

  const deleteImpact = useMemo(() => {
    if (!eventToDelete) return { tasksCount: 0, blockersCount: 0, openBlockersCount: 0 };
    const linkedTasks = tasks.filter((t) => t.eventId === eventToDelete.id);
    const linkedTaskIds = new Set(linkedTasks.map((t) => t.id));
    const linkedBlockers = blockers.filter(
      (b) => b.eventId === eventToDelete.id || linkedTaskIds.has(b.taskId)
    );
    return {
      tasksCount: linkedTasks.length,
      blockersCount: linkedBlockers.length,
      openBlockersCount: linkedBlockers.filter((b) => b.status !== 'Resolved').length,
    };
  }, [blockers, eventToDelete, tasks]);

  const validate = (): boolean => {
    const errors: Partial<Record<keyof EventFormState, string>> = {};
    if (form.name.trim().length < 3) {
      errors.name = 'Event title must be at least 3 characters.';
    }
    if (!form.eventDate) {
      errors.eventDate = 'Select an event date.';
    }
    if (form.venue.trim().length < 2) {
      errors.venue = 'Specify a location or room.';
    }
    if (!form.leadId && members.length > 0) {
      errors.leadId = 'Assign a team lead.';
    }
    if (form.description.trim().length < 10) {
      errors.description = 'Add a short description (at least 10 characters).';
    }
    const attendees = Number(form.expectedAttendees);
    if (Number.isNaN(attendees) || attendees < 1) {
      errors.expectedAttendees = 'Expected attendees must be at least 1.';
    }
    const budget = Number(form.budgetAllocated);
    if (Number.isNaN(budget) || budget < 0) {
      errors.budgetAllocated = 'Budget cannot be negative.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    const payload = {
      name: form.name.trim(),
      eventDate: form.eventDate,
      venue: form.venue.trim(),
      status: form.status,
      leadId: form.leadId,
      expectedAttendees: Number(form.expectedAttendees),
      budgetAllocated: Number(form.budgetAllocated),
      description: form.description.trim(),
    };

    const res = editingEvent
      ? await updateEvent(editingEvent.id, payload)
      : await createEvent(payload);
    setIsSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error ?? 'Could not save event.');
      return;
    }

    setForm(INITIAL_FORM);
    closeModal();
  };

  const handleConfirmDelete = async () => {
    if (!eventToDelete) return;
    setDeleteError(null);
    setIsSubmitting(true);
    const res = await deleteEvent(eventToDelete.id);
    setIsSubmitting(false);
    if (!res.ok) {
      setDeleteError(res.error ?? 'Could not delete event.');
      return;
    }
    setEventToDelete(null);
  };

  if (isLoading) return <WorkspaceSkeleton />;
  if (loadError) return <ErrorBanner message={loadError} onRetry={() => void retryLoad()} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#FAF7FA] tracking-tight">Events</h1>
          <p className="mt-1 text-sm text-[#A8A0AA]">
            Track schedules, team leads, delivery progress, and open risks across every club event.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Create Event
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[#A8A0AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by event name, location, or lead..."
              aria-label="Search events"
              className="w-full pl-10 pr-4 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | EventStatus)}
            aria-label="Filter by exact event status"
            className="px-3 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
          >
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status === 'All' ? 'All statuses' : status}
              </option>
            ))}
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter events by lifecycle"
          className="inline-flex items-center p-1 bg-[#151016] border border-white/10 rounded-lg overflow-x-auto max-w-full"
        >
          {CATEGORY_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setCategoryFilter(filter)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === filter
                  ? 'bg-[#EC4899] text-white'
                  : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* Event Cards Grid */}
      {filteredEvents.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title={
            events.length === 0
              ? 'No events yet. Create your first event to get started.'
              : 'No matching events'
          }
          description={
            events.length === 0
              ? 'Coordinate schedules, team leads, deliverables, and campus logistics in one place.'
              : 'Try clearing your search query or switching the status filter.'
          }
          actionLabel={events.length === 0 ? 'Create Event' : 'Reset Filters'}
          onAction={() => {
            if (events.length === 0) {
              openCreateModal();
            } else {
              setSearch('');
              setCategoryFilter('All');
              setStatusFilter('All');
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredEvents.map((evt) => {
            const lead = memberById.get(evt.leadId);
            const progress = computeEventProgress(evt.id, tasks);
            const health = evaluateEventHealth(evt, tasks, blockers);

            return (
              <article
                key={evt.id}
                className="glass-panel glass-panel-hover rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className={`font-semibold ${getEventStatusTone(evt.status)}`}>
                      {evt.status}
                    </span>
                    <span className="font-mono text-[#A8A0AA] tabular-nums">
                      {formatShortDate(evt.eventDate)}
                    </span>
                  </div>

                  <Link to={`/app/events/${evt.id}`} className="block mt-2.5 group">
                    <h2 className="text-lg font-semibold text-[#FAF7FA] group-hover:text-[#F472B6] transition-colors">
                      {evt.name}
                    </h2>
                  </Link>

                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#A8A0AA]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A8A0AA]/70" />
                    <span className="truncate">
                      {evt.venue} · {evt.expectedAttendees} expected ·{' '}
                      {formatCurrency(evt.budgetAllocated)}
                    </span>
                  </p>

                  <p className="mt-3 text-sm text-[#A8A0AA] line-clamp-2 leading-relaxed">
                    {evt.description}
                  </p>
                </div>

                <div className="mt-6 space-y-4">
                  {/* Progress */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[#A8A0AA] tabular-nums">
                        {progress.completed}/{progress.total} tasks completed
                      </span>
                      <span className="font-mono font-semibold text-[#FAF7FA] tabular-nums">
                        {progress.percentage}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          evt.status === 'Critical'
                            ? 'bg-rose-500'
                            : evt.status === 'At Risk'
                              ? 'bg-amber-400'
                              : evt.status === 'Completed'
                                ? 'bg-emerald-400'
                                : 'bg-[#EC4899]'
                        }`}
                        style={{ width: `${progress.percentage}%` }}
                      />
                    </div>
                    {evt.status !== 'Completed' && (
                      <p className="mt-1.5 text-[11px] text-[#A8A0AA] truncate">{health.reason}</p>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        name={lead?.fullName ?? 'Unassigned'}
                        src={lead?.avatarUrl}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#FAF7FA] truncate">
                          {lead?.fullName ?? 'Unassigned'}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] tabular-nums">
                          {health.unresolvedBlockersCount > 0 ? (
                            <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {health.unresolvedBlockersCount} open{' '}
                              {health.unresolvedBlockersCount === 1 ? 'blocker' : 'blockers'}
                            </span>
                          ) : (
                            <span className="text-[#A8A0AA]">0 open blockers</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(evt)}
                        title={`Edit ${evt.name}`}
                        aria-label={`Edit ${evt.name}`}
                        className="h-7 w-7 rounded-md text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 flex items-center justify-center transition-colors"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setEventToDelete(evt);
                        }}
                        title={`Delete ${evt.name}`}
                        aria-label={`Delete ${evt.name}`}
                        className="h-7 w-7 rounded-md text-[#A8A0AA] hover:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <Link
                        to={`/app/events/${evt.id}`}
                        className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-[#F472B6] hover:text-[#F9A8D4] whitespace-nowrap shrink-0 transition-colors"
                      >
                        Details
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Event Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={editingEvent ? 'Edit Event' : 'Create Event'}
        subtitle={
          editingEvent
            ? 'Update event schedule, location, status, or assigned team lead.'
            : 'Schedule a new club event and assign an owner to coordinate tasks.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {submitError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="event-name" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Event title
            </label>
            <input
              id="event-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Spring Robotics Showcase"
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
            {formErrors.name && <p className="mt-1 text-xs text-rose-400">{formErrors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="event-date" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Date
              </label>
              <input
                id="event-date"
                type="date"
                value={form.eventDate}
                onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              />
              {formErrors.eventDate && (
                <p className="mt-1 text-xs text-rose-400">{formErrors.eventDate}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="event-status"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Event status
              </label>
              <select
                id="event-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as EventStatus })}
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
              <label htmlFor="event-lead" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
                Team lead
              </label>
              <select
                id="event-lead"
                value={form.leadId}
                onChange={(e) => setForm({ ...form, leadId: e.target.value })}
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
              {formErrors.leadId && (
                <p className="mt-1 text-xs text-rose-400">{formErrors.leadId}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="event-venue"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Location
              </label>
              <input
                id="event-venue"
                type="text"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="e.g., Engineering Hall 102"
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
              />
              {formErrors.venue && <p className="mt-1 text-xs text-rose-400">{formErrors.venue}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="event-attendees"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Expected attendees
              </label>
              <input
                id="event-attendees"
                type="number"
                min={1}
                value={form.expectedAttendees}
                onChange={(e) => setForm({ ...form, expectedAttendees: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] tabular-nums focus:border-[#EC4899] focus:outline-none"
              />
              {formErrors.expectedAttendees && (
                <p className="mt-1 text-xs text-rose-400">{formErrors.expectedAttendees}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="event-budget"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Budget allocated (USD)
              </label>
              <input
                id="event-budget"
                type="number"
                min={0}
                value={form.budgetAllocated}
                onChange={(e) => setForm({ ...form, budgetAllocated: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] tabular-nums focus:border-[#EC4899] focus:outline-none"
              />
              {formErrors.budgetAllocated && (
                <p className="mt-1 text-xs text-rose-400">{formErrors.budgetAllocated}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="event-description"
              className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
            >
              Description
            </label>
            <textarea
              id="event-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Outline key goals, schedule highlights, and logistics requirements..."
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none resize-none"
            />
            {formErrors.description && (
              <p className="mt-1 text-xs text-rose-400">{formErrors.description}</p>
            )}
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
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
              {isSubmitting
                ? editingEvent
                  ? 'Saving...'
                  : 'Creating...'
                : editingEvent
                  ? 'Save Changes'
                  : 'Create Event'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Event Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(eventToDelete)}
        onClose={() => setEventToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete Event"
        description={
          eventToDelete
            ? `Delete "${eventToDelete.name}"? This will also permanently remove ${deleteImpact.tasksCount} associated ${
                deleteImpact.tasksCount === 1 ? 'task' : 'tasks'
              } and ${deleteImpact.blockersCount} associated ${
                deleteImpact.blockersCount === 1 ? 'blocker' : 'blockers'
              }${
                deleteImpact.openBlockersCount > 0
                  ? ` (${deleteImpact.openBlockersCount} currently open)`
                  : ''
              }.`
            : ''
        }
        confirmLabel="Delete Event"
        isBusy={isSubmitting}
        error={deleteError}
      />
    </div>
  );
}
