import {
  createActivityLogInLocal,
  createBlockerInLocal,
  createEventInLocal,
  createTaskInLocal,
  createTeamMemberInLocal,
  deleteBlockerInLocal,
  deleteEventInLocal,
  deleteTaskInLocal,
  deleteTeamMemberInLocal,
  fetchLocalWorkspaceSnapshot,
  resetLocalWorkspace,
  updateBlockerInLocal,
  updateBlockerStatusInLocal,
  updateClubSettingsInLocal,
  updateEventInLocal,
  updateTaskInLocal,
  updateTeamMemberInLocal,
  updateTeamMemberRoleInLocal,
} from './localStorageService';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import type {
  ActivityLog,
  ActivityType,
  Blocker,
  BlockerSeverity,
  BlockerStatus,
  ClubEvent,
  ClubSettings,
  ClubTask,
  EventStatus,
  MemberRole,
  ServiceResult,
  TaskPriority,
  TaskStatus,
  TeamMember,
  WorkspaceSnapshot,
} from '../types/clubsync';

export type { WorkspaceSnapshot };

const NOT_CONFIGURED_ERROR =
  'Supabase PostgreSQL is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to persist changes to Supabase.';

interface ClubSettingsRow {
  id: string;
  club_name: string;
  university: string;
  academic_term: string;
  contact_email: string;
  slack_or_channel_note: string | null;
}

interface TeamMemberRow {
  id: string;
  full_name: string;
  email: string;
  role: string;
  department: string;
  year_of_study: string;
  avatar_url: string | null;
}

interface EventRow {
  id: string;
  name: string;
  description: string;
  event_date: string;
  venue: string;
  status: string;
  lead_id: string | null;
  expected_attendees: number | null;
  budget_allocated: number | null;
  created_at: string;
}

interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  event_id: string | null;
  assignee_id: string | null;
  status: string;
  priority: string;
  deadline: string;
  created_at: string;
  updated_at?: string | null;
}

interface BlockerRow {
  id: string;
  title: string;
  description: string;
  task_id: string | null;
  event_id: string | null;
  reported_by_id: string | null;
  severity: string;
  status: string;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
}

interface ActivityLogRow {
  id: string;
  actor_id: string | null;
  event_id: string | null;
  action_type: string;
  summary: string;
  created_at: string;
}

function notConfiguredResult<T>(): ServiceResult<T> {
  return {
    data: null,
    error: NOT_CONFIGURED_ERROR,
    code: 'SUPABASE_NOT_CONFIGURED',
  };
}

function dbError<T>(message: string): ServiceResult<T> {
  return { data: null, error: message, code: 'DB_ERROR' };
}

function mapSettingsRow(row: ClubSettingsRow): ClubSettings {
  return {
    id: row.id,
    clubName: row.club_name,
    university: row.university,
    academicTerm: row.academic_term,
    contactEmail: row.contact_email,
    weeklySyncSchedule: row.slack_or_channel_note ?? '',
  };
}

function mapMemberRow(row: TeamMemberRow): TeamMember {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role as MemberRole,
    department: row.department,
    yearOfStudy: row.year_of_study,
    avatarUrl: row.avatar_url ?? undefined,
  };
}

function mapEventRow(row: EventRow): ClubEvent {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    eventDate: row.event_date,
    venue: row.venue,
    status: row.status as EventStatus,
    leadId: row.lead_id ?? '',
    expectedAttendees: Number(row.expected_attendees ?? 0),
    budgetAllocated: Number(row.budget_allocated ?? 0),
    createdAt: row.created_at,
  };
}

function mapTaskRow(row: TaskRow, completedFallback?: string): ClubTask {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    eventId: row.event_id ?? '',
    assigneeId: row.assignee_id ?? '',
    status: row.status as TaskStatus,
    priority: row.priority as TaskPriority,
    deadline: row.deadline,
    createdAt: row.created_at,
    completedAt:
      row.status === 'Completed' ? (row.updated_at ?? completedFallback ?? row.created_at) : undefined,
  };
}

function mapBlockerRow(row: BlockerRow): Blocker {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    taskId: row.task_id ?? '',
    eventId: row.event_id ?? '',
    reportedById: row.reported_by_id ?? '',
    severity: row.severity as BlockerSeverity,
    status: row.status as BlockerStatus,
    resolutionNote: row.resolution_note ?? undefined,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at ?? undefined,
  };
}

function mapActivityRow(row: ActivityLogRow): ActivityLog {
  return {
    id: row.id,
    actorId: row.actor_id ?? '',
    eventId: row.event_id ?? undefined,
    actionType: row.action_type as ActivityType,
    summary: row.summary,
    createdAt: row.created_at,
  };
}

export async function fetchWorkspaceSnapshot(): Promise<ServiceResult<WorkspaceSnapshot>> {
  if (!isSupabaseConfigured || !supabase) {
    return fetchLocalWorkspaceSnapshot();
  }

  try {
    const [settingsRes, membersRes, eventsRes, tasksRes, blockersRes, activitiesRes] =
      await Promise.all([
        supabase.from('club_settings').select('*').limit(1).maybeSingle(),
        supabase.from('team_members').select('*').order('full_name', { ascending: true }),
        supabase.from('events').select('*').order('event_date', { ascending: true }),
        supabase.from('tasks').select('*').order('deadline', { ascending: true }),
        supabase.from('blockers').select('*').order('created_at', { ascending: false }),
        supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(50),
      ]);

    const firstError =
      settingsRes.error ||
      membersRes.error ||
      eventsRes.error ||
      tasksRes.error ||
      blockersRes.error ||
      activitiesRes.error;

    if (firstError) {
      return dbError(firstError.message);
    }

    return {
      data: {
        settings: settingsRes.data ? mapSettingsRow(settingsRes.data as ClubSettingsRow) : null,
        members: ((membersRes.data ?? []) as TeamMemberRow[]).map(mapMemberRow),
        events: ((eventsRes.data ?? []) as EventRow[]).map(mapEventRow),
        tasks: ((tasksRes.data ?? []) as TaskRow[]).map((row) => mapTaskRow(row)),
        blockers: ((blockersRes.data ?? []) as BlockerRow[]).map(mapBlockerRow),
        activities: ((activitiesRes.data ?? []) as ActivityLogRow[]).map(mapActivityRow),
      },
      error: null,
    };
  } catch (err) {
    return dbError(err instanceof Error ? err.message : 'Unexpected database fetch failure.');
  }
}

export async function resetWorkspaceInDb(): Promise<ServiceResult<WorkspaceSnapshot>> {
  if (!isSupabaseConfigured || !supabase) {
    return resetLocalWorkspace();
  }
  return notConfiguredResult();
}

export async function createEventInDb(input: {
  name: string;
  description: string;
  eventDate: string;
  venue: string;
  status: EventStatus;
  leadId: string;
  expectedAttendees: number;
  budgetAllocated: number;
}): Promise<ServiceResult<ClubEvent>> {
  if (!isSupabaseConfigured || !supabase) {
    return createEventInLocal(input);
  }

  const { data, error } = await supabase
    .from('events')
    .insert({
      name: input.name,
      description: input.description,
      event_date: input.eventDate,
      venue: input.venue,
      status: input.status,
      lead_id: input.leadId || null,
      expected_attendees: input.expectedAttendees,
      budget_allocated: input.budgetAllocated,
    })
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to create event.');
  }

  return { data: mapEventRow(data as EventRow), error: null };
}

export async function updateEventInDb(
  eventId: string,
  updates: Partial<{
    name: string;
    description: string;
    eventDate: string;
    venue: string;
    status: EventStatus;
    leadId: string;
    expectedAttendees: number;
    budgetAllocated: number;
  }>
): Promise<ServiceResult<ClubEvent>> {
  if (!isSupabaseConfigured || !supabase) {
    return updateEventInLocal(eventId, updates);
  }

  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.description !== undefined) payload.description = updates.description;
  if (updates.eventDate !== undefined) payload.event_date = updates.eventDate;
  if (updates.venue !== undefined) payload.venue = updates.venue;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.leadId !== undefined) payload.lead_id = updates.leadId || null;
  if (updates.expectedAttendees !== undefined) payload.expected_attendees = updates.expectedAttendees;
  if (updates.budgetAllocated !== undefined) payload.budget_allocated = updates.budgetAllocated;

  const { data, error } = await supabase
    .from('events')
    .update(payload)
    .eq('id', eventId)
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to update event.');
  }

  return { data: mapEventRow(data as EventRow), error: null };
}

export async function deleteEventInDb(
  eventId: string
): Promise<ServiceResult<{ removedTaskIds: string[]; removedBlockerIds: string[] }>> {
  if (!isSupabaseConfigured || !supabase) {
    const res = await deleteEventInLocal(eventId);
    if (res.error || !res.data) {
      return { data: null, error: res.error ?? 'Failed to delete event.', code: res.code };
    }
    return {
      data: {
        removedTaskIds: res.data.removedTaskIds,
        removedBlockerIds: res.data.removedBlockerIds,
      },
      error: null,
    };
  }

  const { error } = await supabase.from('events').delete().eq('id', eventId);
  if (error) {
    return dbError(error.message);
  }
  return { data: { removedTaskIds: [], removedBlockerIds: [] }, error: null };
}

export async function createTaskInDb(input: {
  title: string;
  description: string;
  eventId: string;
  assigneeId: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: string;
}): Promise<ServiceResult<ClubTask>> {
  if (!isSupabaseConfigured || !supabase) {
    return createTaskInLocal(input);
  }

  const { data, error } = await supabase
    .from('tasks')
    .insert({
      title: input.title,
      description: input.description,
      event_id: input.eventId || null,
      assignee_id: input.assigneeId || null,
      status: input.status,
      priority: input.priority,
      deadline: input.deadline,
    })
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to create task.');
  }

  return { data: mapTaskRow(data as TaskRow), error: null };
}

export async function updateTaskInDb(
  taskId: string,
  updates: Partial<{
    title: string;
    description: string;
    eventId: string;
    assigneeId: string;
    status: TaskStatus;
    priority: TaskPriority;
    deadline: string;
  }>
): Promise<ServiceResult<ClubTask>> {
  if (!isSupabaseConfigured || !supabase) {
    return updateTaskInLocal(taskId, updates);
  }

  const now = new Date().toISOString();
  const payload: Record<string, unknown> = { updated_at: now };
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.description !== undefined) payload.description = updates.description;
  if (updates.eventId !== undefined) payload.event_id = updates.eventId || null;
  if (updates.assigneeId !== undefined) payload.assignee_id = updates.assigneeId || null;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.deadline !== undefined) payload.deadline = updates.deadline;

  const { data, error } = await supabase
    .from('tasks')
    .update(payload)
    .eq('id', taskId)
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to update task.');
  }

  return { data: mapTaskRow(data as TaskRow, now), error: null };
}

export async function deleteTaskInDb(
  taskId: string
): Promise<ServiceResult<{ removedBlockerIds: string[] }>> {
  if (!isSupabaseConfigured || !supabase) {
    const res = await deleteTaskInLocal(taskId);
    if (res.error || !res.data) {
      return { data: null, error: res.error ?? 'Failed to delete task.', code: res.code };
    }
    return { data: { removedBlockerIds: res.data.removedBlockerIds }, error: null };
  }

  const { error } = await supabase.from('tasks').delete().eq('id', taskId);
  if (error) {
    return dbError(error.message);
  }
  return { data: { removedBlockerIds: [] }, error: null };
}

export async function createTeamMemberInDb(input: {
  fullName: string;
  email: string;
  role: MemberRole;
  department: string;
  yearOfStudy: string;
}): Promise<ServiceResult<TeamMember>> {
  if (!isSupabaseConfigured || !supabase) {
    return createTeamMemberInLocal(input);
  }

  const { data, error } = await supabase
    .from('team_members')
    .insert({
      full_name: input.fullName,
      email: input.email.toLowerCase(),
      role: input.role,
      department: input.department,
      year_of_study: input.yearOfStudy,
    })
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to add team member.');
  }

  return { data: mapMemberRow(data as TeamMemberRow), error: null };
}

export async function updateTeamMemberInDb(
  memberId: string,
  updates: Partial<{
    fullName: string;
    email: string;
    role: MemberRole;
    department: string;
    yearOfStudy: string;
  }>
): Promise<ServiceResult<TeamMember>> {
  if (!isSupabaseConfigured || !supabase) {
    return updateTeamMemberInLocal(memberId, updates);
  }

  const payload: Record<string, unknown> = {};
  if (updates.fullName !== undefined) payload.full_name = updates.fullName.trim();
  if (updates.email !== undefined) payload.email = updates.email.trim().toLowerCase();
  if (updates.role !== undefined) payload.role = updates.role;
  if (updates.department !== undefined) payload.department = updates.department.trim();
  if (updates.yearOfStudy !== undefined) payload.year_of_study = updates.yearOfStudy.trim();

  const { data, error } = await supabase
    .from('team_members')
    .update(payload)
    .eq('id', memberId)
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to update member details.');
  }

  return { data: mapMemberRow(data as TeamMemberRow), error: null };
}

export async function updateTeamMemberRoleInDb(
  memberId: string,
  role: MemberRole
): Promise<ServiceResult<TeamMember>> {
  if (!isSupabaseConfigured || !supabase) {
    return updateTeamMemberRoleInLocal(memberId, role);
  }

  const { data, error } = await supabase
    .from('team_members')
    .update({ role })
    .eq('id', memberId)
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to update role.');
  }

  return { data: mapMemberRow(data as TeamMemberRow), error: null };
}

export async function deleteTeamMemberInDb(
  memberId: string,
  reassignToMemberId?: string
): Promise<ServiceResult<TeamMember>> {
  if (!isSupabaseConfigured || !supabase) {
    return deleteTeamMemberInLocal(memberId, reassignToMemberId);
  }

  const nextOwner = reassignToMemberId?.trim() || null;
  if (nextOwner) {
    await Promise.all([
      supabase.from('tasks').update({ assignee_id: nextOwner }).eq('assignee_id', memberId),
      supabase.from('events').update({ lead_id: nextOwner }).eq('lead_id', memberId),
    ]);
  }

  const { data, error } = await supabase
    .from('team_members')
    .delete()
    .eq('id', memberId)
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to remove team member.');
  }

  return { data: mapMemberRow(data as TeamMemberRow), error: null };
}

export async function createBlockerInDb(input: {
  title: string;
  description: string;
  taskId: string;
  eventId: string;
  reportedById: string;
  severity: BlockerSeverity;
}): Promise<ServiceResult<Blocker>> {
  if (!isSupabaseConfigured || !supabase) {
    return createBlockerInLocal(input);
  }

  const { data, error } = await supabase
    .from('blockers')
    .insert({
      title: input.title,
      description: input.description,
      task_id: input.taskId || null,
      event_id: input.eventId || null,
      reported_by_id: input.reportedById || null,
      severity: input.severity,
      status: 'Open',
    })
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to report blocker.');
  }

  return { data: mapBlockerRow(data as BlockerRow), error: null };
}

export async function updateBlockerInDb(
  blockerId: string,
  updates: Partial<{
    title: string;
    description: string;
    taskId: string;
    eventId: string;
    severity: BlockerSeverity;
    status: BlockerStatus;
    resolutionNote?: string;
  }>
): Promise<ServiceResult<Blocker>> {
  if (!isSupabaseConfigured || !supabase) {
    return updateBlockerInLocal(blockerId, updates);
  }

  const payload: Record<string, unknown> = {};
  if (updates.title !== undefined) payload.title = updates.title.trim();
  if (updates.description !== undefined) payload.description = updates.description.trim();
  if (updates.taskId !== undefined) payload.task_id = updates.taskId || null;
  if (updates.eventId !== undefined) payload.event_id = updates.eventId || null;
  if (updates.severity !== undefined) payload.severity = updates.severity;
  if (updates.status !== undefined) {
    payload.status = updates.status;
    payload.resolved_at = updates.status === 'Resolved' ? new Date().toISOString() : null;
  }
  if (updates.resolutionNote !== undefined) {
    payload.resolution_note = updates.resolutionNote || null;
  }

  const { data, error } = await supabase
    .from('blockers')
    .update(payload)
    .eq('id', blockerId)
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to update blocker.');
  }

  return { data: mapBlockerRow(data as BlockerRow), error: null };
}

export async function updateBlockerStatusInDb(
  blockerId: string,
  status: BlockerStatus,
  resolutionNote?: string
): Promise<ServiceResult<Blocker>> {
  if (!isSupabaseConfigured || !supabase) {
    return updateBlockerStatusInLocal(blockerId, status, resolutionNote);
  }

  const { data, error } = await supabase
    .from('blockers')
    .update({
      status,
      resolution_note: resolutionNote ?? null,
      resolved_at: status === 'Resolved' ? new Date().toISOString() : null,
    })
    .eq('id', blockerId)
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to update blocker.');
  }

  return { data: mapBlockerRow(data as BlockerRow), error: null };
}

export async function deleteBlockerInDb(blockerId: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) {
    const res = await deleteBlockerInLocal(blockerId);
    if (res.error) {
      return { data: null, error: res.error, code: res.code };
    }
    return { data: true, error: null };
  }

  const { error } = await supabase.from('blockers').delete().eq('id', blockerId);
  if (error) {
    return dbError(error.message);
  }
  return { data: true, error: null };
}

export async function createActivityLogInDb(input: {
  actorId: string;
  eventId?: string;
  actionType: ActivityType;
  summary: string;
}): Promise<ServiceResult<ActivityLog>> {
  if (!isSupabaseConfigured || !supabase) {
    return createActivityLogInLocal(input);
  }

  const { data, error } = await supabase
    .from('activity_logs')
    .insert({
      actor_id: input.actorId || null,
      event_id: input.eventId || null,
      action_type: input.actionType,
      summary: input.summary,
    })
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to record activity.');
  }

  return { data: mapActivityRow(data as ActivityLogRow), error: null };
}

export async function updateClubSettingsInDb(
  settings: ClubSettings
): Promise<ServiceResult<ClubSettings>> {
  if (!isSupabaseConfigured || !supabase) {
    return updateClubSettingsInLocal(settings);
  }

  const { data, error } = await supabase
    .from('club_settings')
    .upsert({
      id: settings.id,
      club_name: settings.clubName,
      university: settings.university,
      academic_term: settings.academicTerm,
      contact_email: settings.contactEmail,
      slack_or_channel_note: settings.weeklySyncSchedule,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error || !data) {
    return dbError(error?.message ?? 'Failed to save club settings.');
  }

  return { data: mapSettingsRow(data as ClubSettingsRow), error: null };
}
