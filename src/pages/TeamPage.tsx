import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Mail,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorBanner, WorkspaceSkeleton } from '../components/ui/StateViews';
import { EMAIL_PATTERN, formatDeadlineMeta, formatMonthDay } from '../utils/formatters';
import type { ClubEvent, ClubTask, MemberRole, TeamMember } from '../types/clubsync';

type RoleFilter = 'All' | 'Secretary' | 'Team Lead' | 'Member';

const CORE_ROLES: MemberRole[] = ['Secretary', 'Team Lead', 'Member'];

const SPECIALTY_ROLES: MemberRole[] = [
  'Club Secretary',
  'Events Lead',
  'Technical Lead',
  'Design Lead',
  'Operations Coordinator',
  'Treasury Lead',
  'Outreach Lead',
];

function getRoleTier(role: MemberRole): Exclude<RoleFilter, 'All'> {
  if (role === 'Secretary' || role === 'Club Secretary') return 'Secretary';
  if (role === 'Member') return 'Member';
  return 'Team Lead';
}

function getRoleTierTone(tier: Exclude<RoleFilter, 'All'>): string {
  switch (tier) {
    case 'Secretary':
      return 'bg-[#EC4899]/15 text-[#F9A8D4] border-[#EC4899]/35';
    case 'Team Lead':
      return 'bg-[#0F0A10]/85 text-[#FAF7FA]/90 border-white/15';
    case 'Member':
    default:
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
  }
}

function getWorkloadMeta(pendingCount: number): {
  label: string;
  textClass: string;
  barClass: string;
  percent: number;
} {
  const percent = Math.min(100, Math.round((pendingCount / 5) * 100));
  if (pendingCount === 0) {
    return {
      label: 'Available',
      textClass: 'text-[#A8A0AA]',
      barClass: 'bg-white/20',
      percent: 0,
    };
  }
  if (pendingCount <= 2) {
    return {
      label: 'Light',
      textClass: 'text-emerald-400',
      barClass: 'bg-emerald-400',
      percent,
    };
  }
  if (pendingCount <= 4) {
    return {
      label: 'Balanced',
      textClass: 'text-[#F472B6]',
      barClass: 'bg-[#EC4899]',
      percent,
    };
  }
  return {
    label: 'Heavy',
    textClass: 'text-amber-400',
    barClass: 'bg-amber-400',
    percent,
  };
}

function getTaskStatusStyle(status: ClubTask['status']): string {
  switch (status) {
    case 'Completed':
      return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25';
    case 'In Progress':
      return 'text-[#F9A8D4] bg-[#EC4899]/15 border-[#EC4899]/35';
    case 'To Do':
    default:
      return 'text-[#A8A0AA] bg-[#151016] border-white/10';
  }
}

interface MemberFormState {
  fullName: string;
  email: string;
  role: MemberRole;
  department: string;
  yearOfStudy: string;
}

const INITIAL_MEMBER_FORM: MemberFormState = {
  fullName: '',
  email: '',
  role: 'Member',
  department: 'Computer Science',
  yearOfStudy: 'Sophomore',
};

export function TeamPage() {
  const {
    members,
    tasks,
    events,
    isLoading,
    loadError,
    retryLoad,
    addTeamMember,
    updateTeamMember,
    updateMemberRole,
    deleteTeamMember,
    updateEvent,
    currentUser,
    dataMode,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('All');
  const [expandedTaskMemberIds, setExpandedTaskMemberIds] = useState<Record<string, boolean>>({});

  // Add / Edit Member modal state
  const [memberModalMode, setMemberModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [form, setForm] = useState<MemberFormState>(INITIAL_MEMBER_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof MemberFormState, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Assign Events modal state
  const [memberForEvents, setMemberForEvents] = useState<TeamMember | null>(null);
  const [selectedEventIds, setSelectedEventIds] = useState<string[]>([]);
  const [eventAssignError, setEventAssignError] = useState<string | null>(null);
  const [isSavingEvents, setIsSavingEvents] = useState(false);

  // Safe Delete Member modal state
  const [memberToDelete, setMemberToDelete] = useState<TeamMember | null>(null);
  const [reassignmentMode, setReassignmentMode] = useState<'reassign' | 'unassign'>('reassign');
  const [reassignTargetId, setReassignTargetId] = useState<string>('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setForm(INITIAL_MEMBER_FORM);
      setFormErrors({});
      setSubmitError(null);
      setEditingMemberId(null);
      setMemberModalMode('create');
    }
  }, [searchParams]);

  const openCreateModal = () => {
    setForm(INITIAL_MEMBER_FORM);
    setFormErrors({});
    setSubmitError(null);
    setEditingMemberId(null);
    setMemberModalMode('create');
  };

  const openEditModal = (member: TeamMember) => {
    setForm({
      fullName: member.fullName,
      email: member.email,
      role: member.role,
      department: member.department,
      yearOfStudy: member.yearOfStudy,
    });
    setFormErrors({});
    setSubmitError(null);
    setEditingMemberId(member.id);
    setMemberModalMode('edit');
  };

  const closeMemberModal = () => {
    setMemberModalMode(null);
    setEditingMemberId(null);
    setFormErrors({});
    setSubmitError(null);
    if (searchParams.has('create')) {
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  };

  const openAssignEventsModal = (member: TeamMember) => {
    setMemberForEvents(member);
    setSelectedEventIds(events.filter((e) => e.leadId === member.id).map((e) => e.id));
    setEventAssignError(null);
  };

  const openDeleteModal = (member: TeamMember) => {
    const remaining = members.filter((m) => m.id !== member.id);
    setMemberToDelete(member);
    setReassignmentMode('reassign');
    setReassignTargetId(remaining[0]?.id ?? '');
    setDeleteError(null);
  };

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const tasksByAssignee = useMemo(() => {
    const grouped = new Map<string, ClubTask[]>();
    for (const task of tasks) {
      if (!task.assigneeId) continue;
      const list = grouped.get(task.assigneeId);
      if (list) list.push(task);
      else grouped.set(task.assigneeId, [task]);
    }
    return grouped;
  }, [tasks]);

  const ledEventsByMember = useMemo(() => {
    const grouped = new Map<string, ClubEvent[]>();
    for (const evt of events) {
      if (!evt.leadId) continue;
      const list = grouped.get(evt.leadId);
      if (list) list.push(evt);
      else grouped.set(evt.leadId, [evt]);
    }
    return grouped;
  }, [events]);

  const roleCounts = useMemo(() => {
    const counts: Record<RoleFilter, number> = {
      All: members.length,
      Secretary: 0,
      'Team Lead': 0,
      Member: 0,
    };
    for (const member of members) {
      counts[getRoleTier(member.role)] += 1;
    }
    return counts;
  }, [members]);

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return members.filter((member) => {
      if (roleFilter !== 'All' && getRoleTier(member.role) !== roleFilter) {
        return false;
      }
      if (!query) return true;
      return (
        member.fullName.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query) ||
        member.role.toLowerCase().includes(query) ||
        member.department.toLowerCase().includes(query)
      );
    });
  }, [members, roleFilter, search]);

  const validate = (): boolean => {
    const errors: Partial<Record<keyof MemberFormState, string>> = {};
    if (form.fullName.trim().length < 2) {
      errors.fullName = 'Enter the member full name.';
    }
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      errors.email = 'Enter a valid college email address.';
    }
    if (form.department.trim().length < 2) {
      errors.department = 'Specify academic department.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    if (memberModalMode === 'edit' && editingMemberId) {
      const res = await updateTeamMember(editingMemberId, {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        role: form.role,
        department: form.department.trim(),
        yearOfStudy: form.yearOfStudy,
      });
      setIsSubmitting(false);
      if (!res.ok) {
        setSubmitError(res.error ?? 'Could not update member information.');
        return;
      }
      closeMemberModal();
      return;
    }

    const res = await addTeamMember({
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      role: form.role,
      department: form.department.trim(),
      yearOfStudy: form.yearOfStudy,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error ?? 'Could not add team member.');
      return;
    }

    setForm(INITIAL_MEMBER_FORM);
    closeMemberModal();
  };

  const handleSaveEventAssignments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberForEvents) return;
    setEventAssignError(null);

    const selectedSet = new Set(selectedEventIds);
    const updates: Array<{ eventId: string; nextLeadId: string }> = [];

    for (const evt of events) {
      const wasLeading = evt.leadId === memberForEvents.id;
      const shouldLead = selectedSet.has(evt.id);
      if (!wasLeading && shouldLead) {
        updates.push({ eventId: evt.id, nextLeadId: memberForEvents.id });
      } else if (wasLeading && !shouldLead) {
        updates.push({ eventId: evt.id, nextLeadId: '' });
      }
    }

    if (updates.length === 0) {
      setMemberForEvents(null);
      return;
    }

    setIsSavingEvents(true);
    for (const item of updates) {
      const res = await updateEvent(item.eventId, { leadId: item.nextLeadId });
      if (!res.ok) {
        setIsSavingEvents(false);
        setEventAssignError(res.error ?? 'Could not save event lead assignments.');
        return;
      }
    }
    setIsSavingEvents(false);
    setMemberForEvents(null);
  };

  const deleteMemberImpact = useMemo(() => {
    if (!memberToDelete) {
      return { tasksCount: 0, pendingCount: 0, eventsCount: 0, remainingMembers: [] as TeamMember[] };
    }
    const assignedTasks = tasks.filter((t) => t.assigneeId === memberToDelete.id);
    const pendingCount = assignedTasks.filter((t) => t.status !== 'Completed').length;
    const ledEvents = events.filter((e) => e.leadId === memberToDelete.id);
    const remainingMembers = members.filter((m) => m.id !== memberToDelete.id);
    return {
      tasksCount: assignedTasks.length,
      pendingCount,
      eventsCount: ledEvents.length,
      remainingMembers,
    };
  }, [events, memberToDelete, members, tasks]);

  const handleDeleteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberToDelete) return;
    setDeleteError(null);

    const hasOwnedItems =
      deleteMemberImpact.tasksCount > 0 || deleteMemberImpact.eventsCount > 0;
    const chosenTarget =
      hasOwnedItems && reassignmentMode === 'reassign' ? reassignTargetId : undefined;

    if (hasOwnedItems && reassignmentMode === 'reassign' && !chosenTarget) {
      setDeleteError('Select a team member to reassign tasks and events to, or choose Unassign.');
      return;
    }

    setIsDeleting(true);
    const res = await deleteTeamMember(memberToDelete.id, chosenTarget);
    setIsDeleting(false);
    if (!res.ok) {
      setDeleteError(res.error ?? 'Could not remove team member.');
      return;
    }
    setMemberToDelete(null);
  };

  if (isLoading) return <WorkspaceSkeleton />;
  if (loadError) return <ErrorBanner message={loadError} onRetry={() => void retryLoad()} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#FAF7FA] tracking-tight">Team</h1>
          <p className="mt-1 text-sm text-[#A8A0AA]">
            Manage secretaries, team leads, event ownership, and live member workloads.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Member
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-[#A8A0AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, role, or department..."
            aria-label="Search team members"
            className="w-full pl-10 pr-4 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter team by role"
          className="inline-flex items-center p-1 bg-[#151016] border border-white/10 rounded-lg self-start md:self-auto overflow-x-auto max-w-full"
        >
          {(['All', 'Secretary', 'Team Lead', 'Member'] as RoleFilter[]).map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setRoleFilter(filter)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                roleFilter === filter
                  ? 'bg-[#EC4899] text-white'
                  : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
              }`}
            >
              {filter} ({roleCounts[filter]})
            </button>
          ))}
        </div>
      </div>

      {/* Member Cards */}
      {filteredMembers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title={members.length === 0 ? 'No club members added yet' : 'No matching members'}
          description={
            members.length === 0
              ? 'Add secretaries, team leads, and members so you can assign events and tasks.'
              : 'Try adjusting your search term or role filter.'
          }
          actionLabel={members.length === 0 ? 'Add Club Member' : 'Reset Filters'}
          onAction={() => {
            if (members.length === 0) {
              openCreateModal();
            } else {
              setSearch('');
              setRoleFilter('All');
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredMembers.map((member) => {
            const memberTasks = tasksByAssignee.get(member.id) ?? [];
            const completedTasks = memberTasks.filter((t) => t.status === 'Completed');
            const pendingTasks = memberTasks.filter((t) => t.status !== 'Completed');
            const ledEvents = ledEventsByMember.get(member.id) ?? [];
            const roleTier = getRoleTier(member.role);
            const workload = getWorkloadMeta(pendingTasks.length);

            const sortedMemberTasks = [...memberTasks].sort((a, b) => {
              const rank = (s: ClubTask['status']) =>
                s === 'In Progress' ? 0 : s === 'To Do' ? 1 : 2;
              const statusDiff = rank(a.status) - rank(b.status);
              if (statusDiff !== 0) return statusDiff;
              return a.deadline.localeCompare(b.deadline);
            });
            const isExpanded = Boolean(expandedTaskMemberIds[member.id]);
            const visibleTasks = isExpanded
              ? sortedMemberTasks
              : sortedMemberTasks.slice(0, 3);

            return (
              <article
                key={member.id}
                className="glass-panel rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  {/* Identity + Actions */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <Avatar name={member.fullName} src={member.avatarUrl} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-base font-semibold text-[#FAF7FA] truncate">
                            {member.fullName}
                          </h2>
                          <span
                            className={`px-2 py-0.5 text-[11px] font-medium border rounded-md whitespace-nowrap ${getRoleTierTone(
                              roleTier
                            )}`}
                          >
                            {roleTier}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#A8A0AA] truncate">
                          {member.department} · {member.yearOfStudy}
                        </p>
                        <a
                          href={`mailto:${member.email}`}
                          className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#A8A0AA] hover:text-[#F472B6] truncate max-w-full transition-colors"
                        >
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#A8A0AA]/70" />
                          <span className="truncate">{member.email}</span>
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(member)}
                        title={`Edit ${member.fullName}`}
                        aria-label={`Edit ${member.fullName}`}
                        className="h-8 w-8 rounded-lg text-[#A8A0AA] hover:text-[#F9A8D4] hover:bg-[#EC4899]/15 flex items-center justify-center transition-colors"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>

                      {!(dataMode === 'supabase' && (members.length <= 1 || member.id === currentUser.id)) && (
                        <button
                          type="button"
                          onClick={() => openDeleteModal(member)}
                          title={`Remove ${member.fullName}`}
                          aria-label={`Remove ${member.fullName}`}
                          className="h-8 w-8 rounded-lg text-[#A8A0AA] hover:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Role Selector */}
                  <div className="mt-4">
                    <label
                      htmlFor={`role-${member.id}`}
                      className="block text-xs text-[#A8A0AA] mb-1"
                    >
                      Club role
                    </label>
                    <select
                      id={`role-${member.id}`}
                      value={member.role}
                      onChange={(e) =>
                        void updateMemberRole(member.id, e.target.value as MemberRole)
                      }
                      className="w-full px-3 py-1.5 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
                    >
                      <optgroup label="Core Roles">
                        {CORE_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Track Specialties">
                        {SPECIALTY_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  {/* Task Counts & Workload Meter */}
                  <div className="mt-4 p-3 rounded-lg bg-[#0F0A10]/85 border border-white/10">
                    <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                      <div>
                        <p className="text-sm font-mono font-semibold text-[#FAF7FA]">
                          {memberTasks.length}
                        </p>
                        <p className="text-[11px] text-[#A8A0AA]">Assigned</p>
                      </div>
                      <div className="border-x border-white/10">
                        <p className="text-sm font-mono font-semibold text-emerald-400">
                          {completedTasks.length}
                        </p>
                        <p className="text-[11px] text-[#A8A0AA]">Completed</p>
                      </div>
                      <div>
                        <p className="text-sm font-mono font-semibold text-[#F472B6]">
                          {pendingTasks.length}
                        </p>
                        <p className="text-[11px] text-[#A8A0AA]">Pending</p>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-[#A8A0AA]">Workload</span>
                        <span className={`font-medium tabular-nums ${workload.textClass}`}>
                          {workload.label} · {pendingTasks.length} active
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-white/10 rounded-sm overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${workload.barClass}`}
                          style={{ width: `${workload.percent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Led Events + Assign Event Action */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-medium text-[#FAF7FA]/90 flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#A8A0AA]" />
                        Events led ({ledEvents.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => openAssignEventsModal(member)}
                        className="text-xs font-medium text-[#F472B6] hover:text-[#F9A8D4] transition-colors"
                      >
                        Assign Event
                      </button>
                    </div>
                    {ledEvents.length === 0 ? (
                      <p className="text-xs text-[#A8A0AA]/70">Not leading an event yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {ledEvents.map((evt) => (
                          <Link
                            key={evt.id}
                            to={`/app/events/${evt.id}`}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#FAF7FA]/85 bg-[#0F0A10]/85 hover:bg-[#EC4899]/15 hover:text-[#F9A8D4] border border-white/10 hover:border-[#EC4899]/40 rounded-md transition-colors truncate max-w-full"
                          >
                            <span className="truncate">{evt.name}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Assigned Tasks List */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-medium text-[#FAF7FA]/90">
                        Assigned tasks
                      </span>
                      {sortedMemberTasks.length > 3 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTaskMemberIds((prev) => ({
                              ...prev,
                              [member.id]: !prev[member.id],
                            }))
                          }
                          className="text-xs font-medium text-[#A8A0AA] hover:text-[#F472B6] transition-colors"
                        >
                          {isExpanded ? 'Show fewer' : `Show all (${sortedMemberTasks.length})`}
                        </button>
                      )}
                    </div>

                    {sortedMemberTasks.length === 0 ? (
                      <p className="text-xs text-[#A8A0AA]/70">No tasks assigned yet.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {visibleTasks.map((task) => {
                          const deadlineMeta = formatDeadlineMeta(task.deadline, task.status);
                          const eventName = eventById.get(task.eventId)?.name;
                          return (
                            <li
                              key={task.id}
                              className="px-2.5 py-2 rounded-lg border border-white/10 bg-[#0F0A10]/85 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span
                                  className={`font-medium leading-snug ${
                                    task.status === 'Completed'
                                      ? 'text-[#A8A0AA]/60 line-through'
                                      : 'text-[#FAF7FA]'
                                  }`}
                                >
                                  {task.title}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 text-[10px] font-medium border rounded-md whitespace-nowrap shrink-0 ${getTaskStatusStyle(
                                    task.status
                                  )}`}
                                >
                                  {task.status}
                                </span>
                              </div>
                              <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-[#A8A0AA] truncate">
                                  {eventName ?? 'Club operations'}
                                </span>
                                <span className={`whitespace-nowrap shrink-0 ${deadlineMeta.toneClass}`}>
                                  {deadlineMeta.label}
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Footer Link */}
                <div className="mt-5 pt-3.5 border-t border-white/10 flex items-center justify-between gap-3">
                  <span className="text-xs text-[#A8A0AA] flex items-center gap-1.5">
                    {pendingTasks.length === 0 ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        All assigned tasks cleared
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5 text-[#A8A0AA]/70" />
                        {pendingTasks.length} {pendingTasks.length === 1 ? 'task' : 'tasks'} in queue
                      </>
                    )}
                  </span>

                  <Link
                    to={`/app/tasks?assignee=${encodeURIComponent(member.id)}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#F472B6] hover:text-[#F9A8D4] whitespace-nowrap shrink-0 transition-colors"
                  >
                    Tasks board
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Member Modal */}
      <Modal
        isOpen={memberModalMode !== null}
        onClose={closeMemberModal}
        title={memberModalMode === 'edit' ? 'Edit Team Member' : 'Add Team Member'}
        subtitle={
          memberModalMode === 'edit'
            ? 'Update member contact details, role, and academic profile.'
            : 'Add a secretary, team lead, or club member using their name, email, and role.'
        }
      >
        <form onSubmit={handleSubmitMember} className="space-y-4" noValidate>
          {submitError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="member-name" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              Full name
            </label>
            <input
              id="member-name"
              type="text"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="e.g., Maya Patel"
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
            {formErrors.fullName && (
              <p className="mt-1 text-xs text-rose-400">{formErrors.fullName}</p>
            )}
          </div>

          <div>
            <label htmlFor="member-email" className="block text-sm font-medium text-[#FAF7FA]/90 mb-1">
              College email
            </label>
            <input
              id="member-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="e.g., member@university.edu"
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
            {formErrors.email && <p className="mt-1 text-xs text-rose-400">{formErrors.email}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="member-role"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Role
              </label>
              <select
                id="member-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as MemberRole })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <optgroup label="Core Roles">
                  {CORE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Track Specialties">
                  {SPECIALTY_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label
                htmlFor="member-year"
                className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
              >
                Year of study
              </label>
              <select
                id="member-year"
                value={form.yearOfStudy}
                onChange={(e) => setForm({ ...form, yearOfStudy: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Freshman">Freshman</option>
                <option value="Sophomore">Sophomore</option>
                <option value="Junior">Junior</option>
                <option value="Senior">Senior</option>
                <option value="Graduate">Graduate</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="member-department"
              className="block text-sm font-medium text-[#FAF7FA]/90 mb-1"
            >
              Department
            </label>
            <input
              id="member-department"
              type="text"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              placeholder="e.g., Computer Science"
              className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/85 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
            {formErrors.department && (
              <p className="mt-1 text-xs text-rose-400">{formErrors.department}</p>
            )}
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeMemberModal}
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
                ? memberModalMode === 'edit'
                  ? 'Saving...'
                  : 'Adding...'
                : memberModalMode === 'edit'
                  ? 'Save Changes'
                  : 'Add Member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Events to Team Lead Modal */}
      <Modal
        isOpen={Boolean(memberForEvents)}
        onClose={() => setMemberForEvents(null)}
        title={memberForEvents ? `Assign Events · ${memberForEvents.fullName}` : 'Assign Events'}
        subtitle="Select which club events this member leads. Existing event leads will be updated automatically."
      >
        <form onSubmit={handleSaveEventAssignments} className="space-y-4">
          {eventAssignError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {eventAssignError}
            </div>
          )}

          {events.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#0F0A10]/85 border border-white/10 text-sm text-[#A8A0AA]">
              No events yet. Create your first event to get started.
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {events.map((evt) => {
                const isSelected = selectedEventIds.includes(evt.id);
                const currentLead = memberById.get(evt.leadId);
                const isOtherLead =
                  Boolean(evt.leadId) &&
                  memberForEvents !== null &&
                  evt.leadId !== memberForEvents.id;

                return (
                  <label
                    key={evt.id}
                    className={`flex items-start justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#EC4899]/15 border-[#EC4899]/50'
                        : 'bg-[#0F0A10]/85 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`mt-0.5 h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-[#EC4899] border-[#EC4899] text-white'
                            : 'bg-[#151016] border-white/25'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          setSelectedEventIds((prev) =>
                            prev.includes(evt.id)
                              ? prev.filter((id) => id !== evt.id)
                              : [...prev, evt.id]
                          );
                        }}
                        className="sr-only"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#FAF7FA] truncate">{evt.name}</p>
                        <p className="text-xs text-[#A8A0AA]">
                          {formatMonthDay(evt.eventDate)} · {evt.status}
                        </p>
                        {isOtherLead && currentLead && (
                          <p className="mt-0.5 text-[11px] text-amber-400">
                            Currently led by {currentLead.fullName}
                          </p>
                        )}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setMemberForEvents(null)}
              className="px-4 py-2 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            {events.length > 0 && (
              <button
                type="submit"
                disabled={isSavingEvents}
                className="px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {isSavingEvents ? 'Saving...' : 'Save Assignments'}
              </button>
            )}
          </div>
        </form>
      </Modal>

      {/* Safe Remove Member Modal */}
      <Modal
        isOpen={Boolean(memberToDelete)}
        onClose={() => setMemberToDelete(null)}
        title="Remove Team Member"
        subtitle={
          memberToDelete
            ? `Confirm removal of ${memberToDelete.fullName} from the club roster.`
            : undefined
        }
      >
        <form onSubmit={handleDeleteMember} className="space-y-4">
          {deleteError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {deleteError}
            </div>
          )}

          {memberToDelete && (
            <>
              {deleteMemberImpact.tasksCount > 0 || deleteMemberImpact.eventsCount > 0 ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-200">
                      <p className="font-medium">
                        {memberToDelete.fullName} currently owns{' '}
                        {deleteMemberImpact.tasksCount > 0 && (
                          <span>
                            {deleteMemberImpact.tasksCount}{' '}
                            {deleteMemberImpact.tasksCount === 1 ? 'task' : 'tasks'}
                            {deleteMemberImpact.pendingCount > 0
                              ? ` (${deleteMemberImpact.pendingCount} pending)`
                              : ''}
                          </span>
                        )}
                        {deleteMemberImpact.tasksCount > 0 &&
                          deleteMemberImpact.eventsCount > 0 &&
                          ' and '}
                        {deleteMemberImpact.eventsCount > 0 && (
                          <span>
                            {deleteMemberImpact.eventsCount}{' '}
                            {deleteMemberImpact.eventsCount === 1 ? 'event' : 'events'}
                          </span>
                        )}
                        .
                      </p>
                      <p className="mt-1 text-xs text-amber-300/90">
                        Choose how to handle their responsibilities before removing them.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label
                      className={`block p-3 rounded-lg border cursor-pointer transition-colors ${
                        reassignmentMode === 'reassign'
                          ? 'bg-[#EC4899]/15 border-[#EC4899]/50'
                          : 'bg-[#0F0A10]/85 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="reassignment-mode"
                          value="reassign"
                          checked={reassignmentMode === 'reassign'}
                          onChange={() => setReassignmentMode('reassign')}
                          className="accent-[#EC4899]"
                        />
                        <span className="text-sm font-medium text-[#FAF7FA]">
                          Reassign tasks &amp; events to another member
                        </span>
                      </div>

                      {reassignmentMode === 'reassign' && (
                        <div className="mt-2.5 pl-6">
                          <label htmlFor="reassign-target" className="sr-only">
                            Replacement member
                          </label>
                          <select
                            id="reassign-target"
                            value={reassignTargetId}
                            onChange={(e) => setReassignTargetId(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
                          >
                            {deleteMemberImpact.remainingMembers.map((candidate) => (
                              <option key={candidate.id} value={candidate.id}>
                                {candidate.fullName} ({candidate.role})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </label>

                    <label
                      className={`block p-3 rounded-lg border cursor-pointer transition-colors ${
                        reassignmentMode === 'unassign'
                          ? 'bg-white/[0.06] border-white/25'
                          : 'bg-[#0F0A10]/85 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="reassignment-mode"
                          value="unassign"
                          checked={reassignmentMode === 'unassign'}
                          onChange={() => setReassignmentMode('unassign')}
                          className="accent-[#EC4899]"
                        />
                        <div>
                          <span className="text-sm font-medium text-[#FAF7FA] block">
                            Leave tasks &amp; events unassigned
                          </span>
                          <span className="text-xs text-[#A8A0AA]">
                            Items will stay on the board without an owner until reassigned later.
                          </span>
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#A8A0AA] leading-relaxed">
                  Are you sure you want to remove{' '}
                  <span className="font-medium text-[#FAF7FA]">{memberToDelete.fullName}</span> from
                  the club directory? They have no assigned tasks or led events.
                </p>
              )}
            </>
          )}

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setMemberToDelete(null)}
              disabled={isDeleting}
              className="px-4 py-2 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isDeleting}
              className="px-4 py-2 text-sm font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isDeleting ? 'Removing...' : 'Remove Member'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
