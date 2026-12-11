import {
  createInitialWorkspaceSnapshot,
  PREVIEW_CLUB_SETTINGS,
  PREVIEW_CURRENT_USER,
} from '../data/previewSeedData';
import { reconcileEventsHealth } from '../utils/formatters';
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

const WORKSPACE_STORAGE_KEY = 'clubsync.workspace.v1';
const SESSION_STORAGE_KEY = 'clubsync.session.v1';

const LEGACY_DEMO_MEMBER_IDS = new Set([
  'mem-1',
  'mem-2',
  'mem-3',
  'mem-4',
  'mem-5',
  'mem-6',
  'mem-7',
  'mem-8',
]);
const LEGACY_DEMO_MEMBER_EMAILS = new Set([
  'ananya.sharma@westridge.edu',
  'marcus.chen@westridge.edu',
  'priya.nair@westridge.edu',
  'daniel.okafor@westridge.edu',
  'sofia.morales@westridge.edu',
  'rohan.kulkarni@westridge.edu',
  'hannah.park@westridge.edu',
  'liam.gallagher@westridge.edu',
]);
const LEGACY_DEMO_EVENT_IDS = new Set(['evt-1', 'evt-2', 'evt-3', 'evt-4', 'evt-5']);
const LEGACY_DEMO_TASK_IDS = new Set([
  'tsk-1',
  'tsk-2',
  'tsk-3',
  'tsk-4',
  'tsk-5',
  'tsk-6',
  'tsk-7',
  'tsk-8',
  'tsk-9',
  'tsk-10',
  'tsk-11',
  'tsk-12',
]);
const LEGACY_DEMO_BLOCKER_IDS = new Set(['blk-1', 'blk-2', 'blk-3', 'blk-4']);
const LEGACY_DEMO_ACTIVITY_IDS = new Set([
  'act-1',
  'act-2',
  'act-3',
  'act-4',
  'act-5',
  'act-6',
  'act-7',
]);

interface StoredWorkspaceData {
  version: 1;
  demoCleanupV1Applied?: boolean;
  demoCleanupV2Applied?: boolean;
  settings: ClubSettings;
  members: TeamMember[];
  events: ClubEvent[];
  tasks: ClubTask[];
  blockers: Blocker[];
  activities: ActivityLog[];
}

export interface LocalAuthSession {
  isAuthenticated: boolean;
  currentUserId: string;
}

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidStoredWorkspace(raw: unknown): raw is StoredWorkspaceData {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<StoredWorkspaceData>;
  return (
    candidate.version === 1 &&
    Boolean(candidate.settings) &&
    Array.isArray(candidate.members) &&
    Array.isArray(candidate.events) &&
    Array.isArray(candidate.tasks) &&
    Array.isArray(candidate.blockers) &&
    Array.isArray(candidate.activities)
  );
}

function applyOneTimeLegacyDemoCleanup(data: StoredWorkspaceData): StoredWorkspaceData {
  if (data.demoCleanupV2Applied) {
    return data;
  }

  const removedMemberIds = new Set(
    data.members
      .filter(
        (m) =>
          LEGACY_DEMO_MEMBER_IDS.has(m.id) ||
          LEGACY_DEMO_MEMBER_EMAILS.has(m.email.toLowerCase())
      )
      .map((m) => m.id)
  );
  const removedEventIds = new Set(
    data.events.filter((e) => LEGACY_DEMO_EVENT_IDS.has(e.id)).map((e) => e.id)
  );
  const removedTaskIds = new Set(
    data.tasks.filter((t) => LEGACY_DEMO_TASK_IDS.has(t.id)).map((t) => t.id)
  );

  const nextMembers = data.members.filter((m) => !removedMemberIds.has(m.id));
  const nextEvents = data.events
    .filter((e) => !removedEventIds.has(e.id))
    .map((e) => (removedMemberIds.has(e.leadId) ? { ...e, leadId: '' } : e));
  const nextTasks = data.tasks
    .filter((t) => !removedTaskIds.has(t.id))
    .map((t) => ({
      ...t,
      eventId: removedEventIds.has(t.eventId) ? '' : t.eventId,
      assigneeId: removedMemberIds.has(t.assigneeId) ? '' : t.assigneeId,
    }));
  const nextBlockers = data.blockers
    .filter((b) => !LEGACY_DEMO_BLOCKER_IDS.has(b.id))
    .map((b) => ({
      ...b,
      taskId: removedTaskIds.has(b.taskId) ? '' : b.taskId,
      eventId: removedEventIds.has(b.eventId) ? '' : b.eventId,
      reportedById: removedMemberIds.has(b.reportedById) ? '' : b.reportedById,
    }));
  const nextActivities = data.activities
    .filter((a) => !LEGACY_DEMO_ACTIVITY_IDS.has(a.id))
    .map((a) => ({
      ...a,
      actorId: removedMemberIds.has(a.actorId) ? '' : a.actorId,
      eventId: a.eventId && removedEventIds.has(a.eventId) ? undefined : a.eventId,
    }));

  const isUntouchedDemoSettings =
    data.settings.id === 'club-apex-robotics' &&
    data.settings.clubName === 'Apex Computing & Robotics Society' &&
    data.settings.contactEmail === 'secretary@apexclub.edu';

  return {
    ...data,
    demoCleanupV1Applied: true,
    demoCleanupV2Applied: true,
    settings: isUntouchedDemoSettings ? { ...PREVIEW_CLUB_SETTINGS } : data.settings,
    members: nextMembers,
    events: nextEvents,
    tasks: nextTasks,
    blockers: nextBlockers,
    activities: nextActivities,
  };
}

function createInitialStoredWorkspace(): StoredWorkspaceData {
  const seed = createInitialWorkspaceSnapshot();
  return {
    version: 1,
    demoCleanupV1Applied: true,
    demoCleanupV2Applied: true,
    settings: seed.settings,
    members: seed.members,
    events: seed.events,
    tasks: seed.tasks,
    blockers: seed.blockers,
    activities: seed.activities,
  };
}

function toWorkspaceSnapshot(data: StoredWorkspaceData): WorkspaceSnapshot {
  return {
    settings: data.settings,
    members: data.members,
    events: data.events,
    tasks: data.tasks,
    blockers: data.blockers,
    activities: data.activities,
  };
}

function readWorkspaceStore(): ServiceResult<StoredWorkspaceData> {
  const storage = getStorage();
  if (!storage) {
    return {
      data: null,
      error: 'Browser localStorage is unavailable in this environment.',
      code: 'STORAGE_ERROR',
    };
  }

  try {
    const raw = storage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialStoredWorkspace();
      const saveRes = writeWorkspaceStore(initial);
      if (saveRes.error) {
        return { data: null, error: saveRes.error, code: saveRes.code };
      }
      return { data: saveRes.data ?? initial, error: null };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isValidStoredWorkspace(parsed)) {
      return {
        data: null,
        error: 'Saved workspace data in localStorage is corrupted.',
        code: 'STORAGE_ERROR',
      };
    }

    const needsCleanup = !parsed.demoCleanupV2Applied;
    const migrated = applyOneTimeLegacyDemoCleanup(parsed);

    const reconciledEvents = reconcileEventsHealth(
      migrated.events,
      migrated.tasks,
      migrated.blockers
    );
    const healthChanged = reconciledEvents.some(
      (evt, idx) => evt.status !== migrated.events[idx]?.status
    );
    if (needsCleanup || healthChanged) {
      const updatedStore: StoredWorkspaceData = {
        ...migrated,
        events: reconciledEvents,
      };
      const saveRes = writeWorkspaceStore(updatedStore, true);
      if (needsCleanup) {
        const currentSession = readLocalSession(updatedStore.members);
        writeLocalSession(currentSession);
      }
      return { data: saveRes.data ?? updatedStore, error: null };
    }

    return { data: migrated, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to read workspace from localStorage.',
      code: 'STORAGE_ERROR',
    };
  }
}

function writeWorkspaceStore(
  data: StoredWorkspaceData,
  skipReconcile = false
): ServiceResult<StoredWorkspaceData> {
  const storage = getStorage();
  if (!storage) {
    return {
      data: null,
      error: 'Browser localStorage is unavailable; changes could not be saved.',
      code: 'STORAGE_ERROR',
    };
  }

  try {
    const normalizedData: StoredWorkspaceData = skipReconcile
      ? data
      : {
          ...data,
          events: reconcileEventsHealth(data.events, data.tasks, data.blockers),
        };
    storage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(normalizedData));
    return { data: normalizedData, error: null };
  } catch (err) {
    return {
      data: null,
      error:
        err instanceof Error
          ? `Failed to save workspace changes: ${err.message}`
          : 'Failed to save workspace changes to localStorage.',
      code: 'STORAGE_ERROR',
    };
  }
}

export async function fetchLocalWorkspaceSnapshot(): Promise<ServiceResult<WorkspaceSnapshot>> {
  const res = readWorkspaceStore();
  if (res.error || !res.data) {
    return { data: null, error: res.error ?? 'Failed to load workspace.', code: res.code };
  }
  return { data: toWorkspaceSnapshot(res.data), error: null };
}

export async function resetLocalWorkspace(): Promise<ServiceResult<WorkspaceSnapshot>> {
  const next = createInitialStoredWorkspace();
  const writeRes = writeWorkspaceStore(next);
  if (writeRes.error || !writeRes.data) {
    return { data: null, error: writeRes.error ?? 'Could not reset demo data.', code: writeRes.code };
  }

  writeLocalSession({
    isAuthenticated: true,
    currentUserId: next.members[0]?.id ?? PREVIEW_CURRENT_USER.id,
  });

  return { data: toWorkspaceSnapshot(writeRes.data), error: null };
}

export function readLocalSession(members: TeamMember[]): LocalAuthSession {
  const fallbackUserId = members[0]?.id ?? PREVIEW_CURRENT_USER.id;
  const storage = getStorage();
  if (!storage) {
    return { isAuthenticated: true, currentUserId: fallbackUserId };
  }

  try {
    const raw = storage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      const initial: LocalAuthSession = {
        isAuthenticated: true,
        currentUserId: fallbackUserId,
      };
      storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LocalAuthSession>;
    const validUser = members.some((m) => m.id === parsed.currentUserId)
      ? (parsed.currentUserId as string)
      : fallbackUserId;
    return {
      isAuthenticated: parsed.isAuthenticated ?? true,
      currentUserId: validUser,
    };
  } catch {
    return { isAuthenticated: true, currentUserId: fallbackUserId };
  }
}

export function writeLocalSession(session: LocalAuthSession): ServiceResult<LocalAuthSession> {
  const storage = getStorage();
  if (!storage) {
    return {
      data: null,
      error: 'Browser localStorage is unavailable.',
      code: 'STORAGE_ERROR',
    };
  }

  try {
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    return { data: session, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to save session.',
      code: 'STORAGE_ERROR',
    };
  }
}

export async function signInLocal(
  email: string
): Promise<ServiceResult<{ member: TeamMember; session: LocalAuthSession }>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Failed to read workspace.', code: storeRes.code };
  }

  const normalized = email.trim().toLowerCase();
  const member = storeRes.data.members.find((m) => m.email.toLowerCase() === normalized);
  if (!member) {
    return {
      data: null,
      error: `No club member found with "${email.trim()}". Use a team email or create a new account.`,
      code: 'AUTH_ERROR',
    };
  }

  const nextSession: LocalAuthSession = {
    isAuthenticated: true,
    currentUserId: member.id,
  };
  const sessionRes = writeLocalSession(nextSession);
  if (sessionRes.error) {
    return { data: null, error: sessionRes.error, code: sessionRes.code };
  }

  return { data: { member, session: nextSession }, error: null };
}

export async function signUpLocal(params: {
  email: string;
  fullName: string;
  role: MemberRole;
}): Promise<ServiceResult<{ member: TeamMember; session: LocalAuthSession }>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Failed to read workspace.', code: storeRes.code };
  }

  const normalized = params.email.trim().toLowerCase();
  const existing = storeRes.data.members.find((m) => m.email.toLowerCase() === normalized);
  if (existing) {
    return {
      data: null,
      error: 'An account with this university email already exists. Try signing in instead.',
      code: 'VALIDATION_ERROR',
    };
  }

  const newMember: TeamMember = {
    id: makeLocalId('mem'),
    fullName: params.fullName.trim(),
    email: normalized,
    role: params.role,
    department: 'Student Organization',
    yearOfStudy: 'Member',
  };

  const nextStore: StoredWorkspaceData = {
    ...storeRes.data,
    members: [...storeRes.data.members, newMember],
  };
  const writeRes = writeWorkspaceStore(nextStore);
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  const nextSession: LocalAuthSession = {
    isAuthenticated: true,
    currentUserId: newMember.id,
  };
  const sessionRes = writeLocalSession(nextSession);
  if (sessionRes.error) {
    return { data: null, error: sessionRes.error, code: sessionRes.code };
  }

  return { data: { member: newMember, session: nextSession }, error: null };
}

export async function createEventInLocal(input: {
  name: string;
  description: string;
  eventDate: string;
  venue: string;
  status: EventStatus;
  leadId: string;
  expectedAttendees: number;
  budgetAllocated: number;
}): Promise<ServiceResult<ClubEvent>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const nextEvent: ClubEvent = {
    id: makeLocalId('evt'),
    name: input.name,
    description: input.description,
    eventDate: input.eventDate,
    venue: input.venue,
    status: input.status,
    leadId: input.leadId,
    expectedAttendees: input.expectedAttendees,
    budgetAllocated: input.budgetAllocated,
    createdAt: new Date().toISOString(),
  };

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    events: [nextEvent, ...storeRes.data.events],
  });
  if (writeRes.error || !writeRes.data) {
    return { data: null, error: writeRes.error ?? 'Failed to save event.', code: writeRes.code };
  }

  const savedEvent = writeRes.data.events.find((e) => e.id === nextEvent.id) ?? nextEvent;
  return { data: savedEvent, error: null };
}

export async function updateEventInLocal(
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
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const existing = storeRes.data.events.find((e) => e.id === eventId);
  if (!existing) {
    return { data: null, error: 'Event not found.', code: 'NOT_FOUND' };
  }

  const updated: ClubEvent = { ...existing, ...updates };
  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    events: storeRes.data.events.map((e) => (e.id === eventId ? updated : e)),
  });
  if (writeRes.error || !writeRes.data) {
    return { data: null, error: writeRes.error ?? 'Failed to update event.', code: writeRes.code };
  }

  const savedEvent = writeRes.data.events.find((e) => e.id === eventId) ?? updated;
  return { data: savedEvent, error: null };
}

export async function deleteEventInLocal(
  eventId: string
): Promise<ServiceResult<{ deletedEvent: ClubEvent; removedTaskIds: string[]; removedBlockerIds: string[] }>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const existing = storeRes.data.events.find((e) => e.id === eventId);
  if (!existing) {
    return { data: null, error: 'Event not found.', code: 'NOT_FOUND' };
  }

  const removedTaskIds = storeRes.data.tasks
    .filter((t) => t.eventId === eventId)
    .map((t) => t.id);
  const removedTaskIdSet = new Set(removedTaskIds);

  const removedBlockerIds = storeRes.data.blockers
    .filter((b) => b.eventId === eventId || removedTaskIdSet.has(b.taskId))
    .map((b) => b.id);
  const removedBlockerIdSet = new Set(removedBlockerIds);

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    events: storeRes.data.events.filter((e) => e.id !== eventId),
    tasks: storeRes.data.tasks.filter((t) => !removedTaskIdSet.has(t.id)),
    blockers: storeRes.data.blockers.filter((b) => !removedBlockerIdSet.has(b.id)),
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return {
    data: { deletedEvent: existing, removedTaskIds, removedBlockerIds },
    error: null,
  };
}

export async function createTaskInLocal(input: {
  title: string;
  description: string;
  eventId: string;
  assigneeId: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: string;
}): Promise<ServiceResult<ClubTask>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const now = new Date().toISOString();
  const nextTask: ClubTask = {
    id: makeLocalId('tsk'),
    title: input.title,
    description: input.description,
    eventId: input.eventId,
    assigneeId: input.assigneeId,
    status: input.status,
    priority: input.priority,
    deadline: input.deadline,
    createdAt: now,
    completedAt: input.status === 'Completed' ? now : undefined,
  };

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    tasks: [nextTask, ...storeRes.data.tasks],
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return { data: nextTask, error: null };
}

export async function updateTaskInLocal(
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
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const existing = storeRes.data.tasks.find((t) => t.id === taskId);
  if (!existing) {
    return { data: null, error: 'Task not found.', code: 'NOT_FOUND' };
  }

  let nextCompletedAt = existing.completedAt;
  if (updates.status !== undefined) {
    if (updates.status === 'Completed') {
      nextCompletedAt = existing.status === 'Completed' && existing.completedAt
        ? existing.completedAt
        : new Date().toISOString();
    } else {
      nextCompletedAt = undefined;
    }
  }

  const updated: ClubTask = {
    ...existing,
    ...updates,
    completedAt: nextCompletedAt,
  };

  const nextBlockers =
    updates.eventId !== undefined && updates.eventId !== existing.eventId
      ? storeRes.data.blockers.map((b) =>
          b.taskId === taskId ? { ...b, eventId: updated.eventId } : b
        )
      : storeRes.data.blockers;

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    tasks: storeRes.data.tasks.map((t) => (t.id === taskId ? updated : t)),
    blockers: nextBlockers,
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return { data: updated, error: null };
}

export async function deleteTaskInLocal(
  taskId: string
): Promise<ServiceResult<{ deletedTask: ClubTask; removedBlockerIds: string[] }>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const existing = storeRes.data.tasks.find((t) => t.id === taskId);
  if (!existing) {
    return { data: null, error: 'Task not found.', code: 'NOT_FOUND' };
  }

  const removedBlockerIds = storeRes.data.blockers
    .filter((b) => b.taskId === taskId)
    .map((b) => b.id);
  const removedBlockerIdSet = new Set(removedBlockerIds);

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    tasks: storeRes.data.tasks.filter((t) => t.id !== taskId),
    blockers: storeRes.data.blockers.filter((b) => !removedBlockerIdSet.has(b.id)),
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return {
    data: { deletedTask: existing, removedBlockerIds },
    error: null,
  };
}

export async function createTeamMemberInLocal(input: {
  fullName: string;
  email: string;
  role: MemberRole;
  department: string;
  yearOfStudy: string;
}): Promise<ServiceResult<TeamMember>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const duplicate = storeRes.data.members.some(
    (m) => m.email.toLowerCase() === normalizedEmail
  );
  if (duplicate) {
    return {
      data: null,
      error: 'A club member with this email already exists.',
      code: 'VALIDATION_ERROR',
    };
  }

  const nextMember: TeamMember = {
    id: makeLocalId('mem'),
    fullName: input.fullName.trim(),
    email: normalizedEmail,
    role: input.role,
    department: input.department.trim(),
    yearOfStudy: input.yearOfStudy,
  };

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    members: [...storeRes.data.members, nextMember],
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return { data: nextMember, error: null };
}

export async function updateTeamMemberInLocal(
  memberId: string,
  updates: Partial<{
    fullName: string;
    email: string;
    role: MemberRole;
    department: string;
    yearOfStudy: string;
  }>
): Promise<ServiceResult<TeamMember>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const existing = storeRes.data.members.find((m) => m.id === memberId);
  if (!existing) {
    return { data: null, error: 'Team member not found.', code: 'NOT_FOUND' };
  }

  const nextEmail =
    updates.email !== undefined ? updates.email.trim().toLowerCase() : existing.email;
  const duplicateEmail = storeRes.data.members.some(
    (m) => m.id !== memberId && m.email.toLowerCase() === nextEmail
  );
  if (duplicateEmail) {
    return {
      data: null,
      error: 'Another club member already uses this email address.',
      code: 'VALIDATION_ERROR',
    };
  }

  const updated: TeamMember = {
    ...existing,
    fullName: updates.fullName !== undefined ? updates.fullName.trim() : existing.fullName,
    email: nextEmail,
    role: updates.role !== undefined ? updates.role : existing.role,
    department:
      updates.department !== undefined ? updates.department.trim() : existing.department,
    yearOfStudy:
      updates.yearOfStudy !== undefined ? updates.yearOfStudy.trim() : existing.yearOfStudy,
  };

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    members: storeRes.data.members.map((m) => (m.id === memberId ? updated : m)),
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return { data: updated, error: null };
}

export async function updateTeamMemberRoleInLocal(
  memberId: string,
  role: MemberRole
): Promise<ServiceResult<TeamMember>> {
  return updateTeamMemberInLocal(memberId, { role });
}

export async function deleteTeamMemberInLocal(
  memberId: string,
  reassignToMemberId?: string
): Promise<ServiceResult<TeamMember>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const existing = storeRes.data.members.find((m) => m.id === memberId);
  if (!existing) {
    return { data: null, error: 'Team member not found.', code: 'NOT_FOUND' };
  }

  const remainingMembers = storeRes.data.members.filter((m) => m.id !== memberId);
  const nextOwnerId = reassignToMemberId?.trim() ?? '';
  if (nextOwnerId) {
    if (nextOwnerId === memberId) {
      return {
        data: null,
        error: 'Choose a different club member for reassignment.',
        code: 'VALIDATION_ERROR',
      };
    }
    const targetExists = remainingMembers.some((m) => m.id === nextOwnerId);
    if (!targetExists) {
      return {
        data: null,
        error: 'Selected replacement member was not found.',
        code: 'NOT_FOUND',
      };
    }
  }

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    members: remainingMembers,
    events: storeRes.data.events.map((e) =>
      e.leadId === memberId ? { ...e, leadId: nextOwnerId } : e
    ),
    tasks: storeRes.data.tasks.map((t) =>
      t.assigneeId === memberId ? { ...t, assigneeId: nextOwnerId } : t
    ),
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  const session = readLocalSession(remainingMembers);
  if (session.currentUserId === memberId || !remainingMembers.some((m) => m.id === session.currentUserId)) {
    writeLocalSession({
      isAuthenticated: session.isAuthenticated,
      currentUserId: remainingMembers[0]?.id ?? PREVIEW_CURRENT_USER.id,
    });
  }

  return { data: existing, error: null };
}

export async function createBlockerInLocal(input: {
  title: string;
  description: string;
  taskId: string;
  eventId: string;
  reportedById: string;
  severity: BlockerSeverity;
}): Promise<ServiceResult<Blocker>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const nextBlocker: Blocker = {
    id: makeLocalId('blk'),
    title: input.title,
    description: input.description,
    taskId: input.taskId,
    eventId: input.eventId,
    reportedById: input.reportedById,
    severity: input.severity,
    status: 'Open',
    createdAt: new Date().toISOString(),
  };

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    blockers: [nextBlocker, ...storeRes.data.blockers],
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return { data: nextBlocker, error: null };
}

export async function updateBlockerInLocal(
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
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const existing = storeRes.data.blockers.find((b) => b.id === blockerId);
  if (!existing) {
    return { data: null, error: 'Blocker not found.', code: 'NOT_FOUND' };
  }

  const nextTaskId = updates.taskId !== undefined ? updates.taskId : existing.taskId;
  const linkedTask = storeRes.data.tasks.find((t) => t.id === nextTaskId);
  const nextEventId =
    updates.eventId !== undefined
      ? updates.eventId
      : updates.taskId !== undefined
        ? (linkedTask?.eventId ?? existing.eventId)
        : existing.eventId;

  const nextStatus = updates.status !== undefined ? updates.status : existing.status;
  let nextResolvedAt = existing.resolvedAt;
  if (updates.status !== undefined) {
    nextResolvedAt =
      updates.status === 'Resolved'
        ? existing.resolvedAt ?? new Date().toISOString()
        : undefined;
  }

  const updated: Blocker = {
    ...existing,
    title: updates.title !== undefined ? updates.title.trim() : existing.title,
    description:
      updates.description !== undefined ? updates.description.trim() : existing.description,
    taskId: nextTaskId,
    eventId: nextEventId,
    severity: updates.severity !== undefined ? updates.severity : existing.severity,
    status: nextStatus,
    resolutionNote:
      updates.resolutionNote !== undefined ? updates.resolutionNote : existing.resolutionNote,
    resolvedAt: nextResolvedAt,
  };

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    blockers: storeRes.data.blockers.map((b) => (b.id === blockerId ? updated : b)),
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return { data: updated, error: null };
}

export async function updateBlockerStatusInLocal(
  blockerId: string,
  status: BlockerStatus,
  resolutionNote?: string
): Promise<ServiceResult<Blocker>> {
  return updateBlockerInLocal(blockerId, { status, resolutionNote });
}

export async function deleteBlockerInLocal(
  blockerId: string
): Promise<ServiceResult<Blocker>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const existing = storeRes.data.blockers.find((b) => b.id === blockerId);
  if (!existing) {
    return { data: null, error: 'Blocker not found.', code: 'NOT_FOUND' };
  }

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    blockers: storeRes.data.blockers.filter((b) => b.id !== blockerId),
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return { data: existing, error: null };
}

export async function createActivityLogInLocal(input: {
  actorId: string;
  eventId?: string;
  actionType: ActivityType;
  summary: string;
}): Promise<ServiceResult<ActivityLog>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const nextLog: ActivityLog = {
    id: makeLocalId('act'),
    actorId: input.actorId,
    eventId: input.eventId,
    actionType: input.actionType,
    summary: input.summary,
    createdAt: new Date().toISOString(),
  };

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    activities: [nextLog, ...storeRes.data.activities].slice(0, 100),
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return { data: nextLog, error: null };
}

export async function updateClubSettingsInLocal(
  settings: ClubSettings
): Promise<ServiceResult<ClubSettings>> {
  const storeRes = readWorkspaceStore();
  if (storeRes.error || !storeRes.data) {
    return { data: null, error: storeRes.error ?? 'Could not access storage.', code: storeRes.code };
  }

  const writeRes = writeWorkspaceStore({
    ...storeRes.data,
    settings: { ...settings },
  });
  if (writeRes.error) {
    return { data: null, error: writeRes.error, code: writeRes.code };
  }

  return { data: writeRes.data!.settings, error: null };
}
