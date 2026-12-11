import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PREVIEW_CLUB_SETTINGS, PREVIEW_CURRENT_USER } from '../data/previewSeedData';
import {
  getCurrentSession,
  getLocalAuthState,
  persistLocalSessionRestore,
  persistLocalSignOut,
  signInLocalMember,
  signInWithEmail,
  signOutFromSupabase,
  signUpLocalMember,
  signUpWithEmail,
  subscribeToAuthChanges,
} from '../services/authService';
import {
  createActivityLogInDb,
  createBlockerInDb,
  createEventInDb,
  createTaskInDb,
  createTeamMemberInDb,
  deleteBlockerInDb,
  deleteEventInDb,
  deleteTaskInDb,
  deleteTeamMemberInDb,
  fetchWorkspaceSnapshot,
  resetWorkspaceInDb,
  updateBlockerInDb,
  updateBlockerStatusInDb,
  updateClubSettingsInDb,
  updateEventInDb,
  updateTaskInDb,
  updateTeamMemberInDb,
  updateTeamMemberRoleInDb,
} from '../services/clubDataService';
import { isSupabaseConfigured } from '../services/supabaseClient';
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
  TaskPriority,
  TaskStatus,
  TeamMember,
  WorkspaceSnapshot,
} from '../types/clubsync';

export interface ToastMessage {
  id: string;
  tone: 'info' | 'success' | 'error';
  message: string;
}

export interface ActionFeedback {
  ok: boolean;
  error?: string;
}

interface WorkspaceContextValue {
  dataMode: 'supabase' | 'preview';
  isLoading: boolean;
  loadError: string | null;
  isAuthenticated: boolean;
  currentUser: TeamMember;
  settings: ClubSettings;
  members: TeamMember[];
  events: ClubEvent[];
  tasks: ClubTask[];
  blockers: Blocker[];
  activities: ActivityLog[];
  toast: ToastMessage | null;
  dismissToast: () => void;
  retryLoad: () => Promise<void>;
  resetWorkspaceData: () => Promise<ActionFeedback>;
  signIn: (email: string, password: string) => Promise<ActionFeedback>;
  signUp: (params: {
    email: string;
    password: string;
    fullName: string;
    role: MemberRole;
  }) => Promise<ActionFeedback>;
  logout: () => Promise<void>;
  enterPreviewMode: () => void;
  createEvent: (input: {
    name: string;
    description: string;
    eventDate: string;
    venue: string;
    status: EventStatus;
    leadId: string;
    expectedAttendees: number;
    budgetAllocated: number;
  }) => Promise<ActionFeedback>;
  updateEvent: (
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
  ) => Promise<ActionFeedback>;
  deleteEvent: (eventId: string) => Promise<ActionFeedback>;
  createTask: (input: {
    title: string;
    description: string;
    eventId: string;
    assigneeId: string;
    status: TaskStatus;
    priority: TaskPriority;
    deadline: string;
  }) => Promise<ActionFeedback>;
  updateTask: (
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
  ) => Promise<ActionFeedback>;
  deleteTask: (taskId: string) => Promise<ActionFeedback>;
  addTeamMember: (input: {
    fullName: string;
    email: string;
    role: MemberRole;
    department: string;
    yearOfStudy: string;
  }) => Promise<ActionFeedback>;
  updateTeamMember: (
    memberId: string,
    updates: Partial<{
      fullName: string;
      email: string;
      role: MemberRole;
      department: string;
      yearOfStudy: string;
    }>
  ) => Promise<ActionFeedback>;
  updateMemberRole: (memberId: string, role: MemberRole) => Promise<ActionFeedback>;
  deleteTeamMember: (
    memberId: string,
    reassignToMemberId?: string
  ) => Promise<ActionFeedback>;
  reportBlocker: (input: {
    title: string;
    description: string;
    taskId: string;
    eventId: string;
    reportedById: string;
    severity: BlockerSeverity;
  }) => Promise<ActionFeedback>;
  updateBlocker: (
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
  ) => Promise<ActionFeedback>;
  updateBlockerStatus: (
    blockerId: string,
    status: BlockerStatus,
    resolutionNote?: string
  ) => Promise<ActionFeedback>;
  deleteBlocker: (blockerId: string) => Promise<ActionFeedback>;
  saveSettings: (nextSettings: ClubSettings) => Promise<ActionFeedback>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeToastId(): string {
  return `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const dataMode: 'supabase' | 'preview' = isSupabaseConfigured ? 'supabase' : 'preview';

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!isSupabaseConfigured);
  const [currentUserId, setCurrentUserId] = useState<string>(PREVIEW_CURRENT_USER.id);
  const [authFallbackUser, setAuthFallbackUser] = useState<TeamMember>(PREVIEW_CURRENT_USER);

  const [settings, setSettings] = useState<ClubSettings>(PREVIEW_CLUB_SETTINGS);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [tasks, setTasks] = useState<ClubTask[]>([]);
  const [blockers, setBlockers] = useState<Blocker[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const membersRef = useRef<TeamMember[]>(members);
  const eventsRef = useRef<ClubEvent[]>(events);
  const tasksRef = useRef<ClubTask[]>(tasks);
  const blockersRef = useRef<Blocker[]>(blockers);

  membersRef.current = members;
  eventsRef.current = events;
  tasksRef.current = tasks;
  blockersRef.current = blockers;

  const showToast = useCallback((tone: ToastMessage['tone'], message: string) => {
    setToast({ id: makeToastId(), tone, message });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const applyWorkspaceSnapshot = useCallback((snap: WorkspaceSnapshot) => {
    if (snap.settings) setSettings(snap.settings);
    setMembers(snap.members);
    setEvents(snap.events);
    setTasks(snap.tasks);
    setBlockers(snap.blockers);
    setActivities(snap.activities);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const currentUser = useMemo<TeamMember>(() => {
    const matched = members.find((m) => m.id === currentUserId);
    if (matched) return matched;
    if (members.length > 0 && dataMode === 'preview') return members[0];
    return authFallbackUser;
  }, [authFallbackUser, currentUserId, dataMode, members]);

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    if (!isSupabaseConfigured) {
      const snapshotRes = await fetchWorkspaceSnapshot();
      if (snapshotRes.error || !snapshotRes.data) {
        setLoadError(snapshotRes.error ?? 'Failed to load workspace data from local storage.');
        setIsLoading(false);
        return;
      }

      const snap = snapshotRes.data;
      applyWorkspaceSnapshot(snap);

      const localSession = getLocalAuthState(snap.members);
      setIsAuthenticated(localSession.isAuthenticated);
      setCurrentUserId(localSession.currentUserId);
      setIsLoading(false);
      return;
    }

    const sessionRes = await getCurrentSession();
    if (sessionRes.error || !sessionRes.data?.session) {
      setIsAuthenticated(false);
      setIsLoading(false);
      return;
    }

    setIsAuthenticated(true);
    const snapshotRes = await fetchWorkspaceSnapshot();
    if (snapshotRes.error || !snapshotRes.data) {
      setLoadError(snapshotRes.error ?? 'Failed to fetch club data from Supabase.');
      setIsLoading(false);
      return;
    }

    const snap = snapshotRes.data;
    applyWorkspaceSnapshot(snap);

    const authEmail = sessionRes.data.user?.email?.toLowerCase();
    const matchedMember = snap.members.find((m) => m.email.toLowerCase() === authEmail);
    if (matchedMember) {
      setCurrentUserId(matchedMember.id);
      setAuthFallbackUser(matchedMember);
    } else if (sessionRes.data.user) {
      const fallback: TeamMember = {
        id: sessionRes.data.user.id,
        fullName:
          (sessionRes.data.user.user_metadata?.full_name as string | undefined) ??
          sessionRes.data.user.email ??
          'Club Member',
        email: sessionRes.data.user.email ?? '',
        role:
          (sessionRes.data.user.user_metadata?.role as MemberRole | undefined) ??
          'Member',
        department: 'Student Organization',
        yearOfStudy: 'Member',
      };
      setCurrentUserId(fallback.id);
      setAuthFallbackUser(fallback);
    }

    setIsLoading(false);
  }, [applyWorkspaceSnapshot]);

  useEffect(() => {
    void loadWorkspace();
    const unsubscribe = subscribeToAuthChanges((session) => {
      if (isSupabaseConfigured) {
        setIsAuthenticated(Boolean(session));
        if (session) {
          void loadWorkspace();
        }
      }
    });
    return unsubscribe;
  }, [loadWorkspace]);

  const appendActivity = useCallback(
    async (actionType: ActivityType, summary: string, eventId?: string) => {
      const res = await createActivityLogInDb({
        actorId: currentUser.id,
        eventId,
        actionType,
        summary,
      });
      if (res.data) {
        setActivities((prev) => [res.data!, ...prev]);
      }
    },
    [currentUser.id]
  );

  const resetWorkspaceData = useCallback(async (): Promise<ActionFeedback> => {
    const res = await resetWorkspaceInDb();
    if (res.error || !res.data) {
      const msg = res.error ?? 'Failed to reset workspace data.';
      showToast('error', msg);
      return { ok: false, error: msg };
    }
    const snap = res.data;
    applyWorkspaceSnapshot(snap);
    setCurrentUserId(snap.members[0]?.id ?? PREVIEW_CURRENT_USER.id);
    showToast('success', 'Workspace data has been reset.');
    return { ok: true };
  }, [applyWorkspaceSnapshot, showToast]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<ActionFeedback> => {
      if (dataMode === 'preview') {
        const res = await signInLocalMember(email);
        if (res.error || !res.data) {
          return { ok: false, error: res.error ?? 'Could not sign in.' };
        }
        setCurrentUserId(res.data.id);
        setIsAuthenticated(true);
        showToast('success', `Signed in as ${res.data.fullName}.`);
        return { ok: true };
      }

      const res = await signInWithEmail(email, password);
      if (res.error) {
        return { ok: false, error: res.error };
      }
      setIsAuthenticated(true);
      await loadWorkspace();
      showToast('success', 'Signed in with Supabase Auth.');
      return { ok: true };
    },
    [dataMode, loadWorkspace, showToast]
  );

  const signUp = useCallback(
    async (params: {
      email: string;
      password: string;
      fullName: string;
      role: MemberRole;
    }): Promise<ActionFeedback> => {
      if (dataMode === 'preview') {
        const res = await signUpLocalMember({
          email: params.email,
          fullName: params.fullName,
          role: params.role,
        });
        if (res.error || !res.data) {
          return { ok: false, error: res.error ?? 'Could not create account.' };
        }
        const created = res.data;
        setMembers((prev) => [...prev, created]);
        setCurrentUserId(created.id);
        setIsAuthenticated(true);
        const logRes = await createActivityLogInDb({
          actorId: created.id,
          actionType: 'member_added',
          summary: `Joined ClubSync as ${created.role}`,
        });
        if (logRes.data) {
          setActivities((prev) => [logRes.data!, ...prev]);
        }
        showToast('success', `Welcome to ClubSync, ${created.fullName}.`);
        return { ok: true };
      }

      const res = await signUpWithEmail(params);
      if (res.error) {
        return { ok: false, error: res.error };
      }
      if (res.data?.session) {
        setIsAuthenticated(true);
        await loadWorkspace();
      }
      showToast('success', 'Account created. Check your inbox if email confirmation is enabled.');
      return { ok: true };
    },
    [dataMode, loadWorkspace, showToast]
  );

  const logout = useCallback(async () => {
    if (dataMode === 'supabase') {
      const res = await signOutFromSupabase();
      if (res.error) {
        showToast('error', res.error);
        return;
      }
    } else {
      const res = persistLocalSignOut(currentUser.id);
      if (res.error) {
        showToast('error', res.error);
        return;
      }
    }
    setIsAuthenticated(false);
    showToast('info', 'Signed out of ClubSync.');
  }, [currentUser.id, dataMode, showToast]);

  const enterPreviewMode = useCallback(() => {
    if (isSupabaseConfigured) return;
    const res = persistLocalSessionRestore(currentUser.id);
    if (res.error) {
      showToast('error', res.error);
      return;
    }
    setIsAuthenticated(true);
    showToast('info', 'Opened ClubSync workspace.');
  }, [currentUser.id, showToast]);

  const createEvent: WorkspaceContextValue['createEvent'] = useCallback(
    async (input) => {
      const res = await createEventInDb(input);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not create event.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const created = res.data;
      const nextEvents = reconcileEventsHealth(
        [created, ...eventsRef.current],
        tasksRef.current,
        blockersRef.current
      );
      eventsRef.current = nextEvents;
      setEvents(nextEvents);
      await appendActivity('event_created', `Created event "${created.name}"`, created.id);
      showToast('success', `Event "${created.name}" created.`);
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const updateEvent: WorkspaceContextValue['updateEvent'] = useCallback(
    async (eventId, updates) => {
      const res = await updateEventInDb(eventId, updates);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not update event.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const updated = res.data;
      const nextEvents = reconcileEventsHealth(
        eventsRef.current.map((e) => (e.id === eventId ? updated : e)),
        tasksRef.current,
        blockersRef.current
      );
      eventsRef.current = nextEvents;
      setEvents(nextEvents);
      const savedEvent = nextEvents.find((e) => e.id === eventId) ?? updated;
      const isStatusOnlyOverride =
        updates.status !== undefined &&
        Object.keys(updates).length === 1 &&
        savedEvent.status !== updates.status;

      if (isStatusOnlyOverride) {
        showToast(
          'info',
          `"${savedEvent.name}" remains ${savedEvent.status} due to active tasks, blockers, or deadline rules.`
        );
      } else {
        await appendActivity(
          'event_updated',
          updates.status && Object.keys(updates).length === 1
            ? `Updated "${savedEvent.name}" status to ${savedEvent.status}`
            : `Updated details for "${savedEvent.name}"`,
          eventId
        );
        showToast('success', 'Event updated.');
      }
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const deleteEvent: WorkspaceContextValue['deleteEvent'] = useCallback(
    async (eventId) => {
      const target = eventsRef.current.find((e) => e.id === eventId);
      const res = await deleteEventInDb(eventId);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not delete event.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const removedTasks = new Set(res.data.removedTaskIds);
      const removedBlockers = new Set(res.data.removedBlockerIds);
      const nextEvents = eventsRef.current.filter((e) => e.id !== eventId);
      const nextTasks = tasksRef.current.filter(
        (t) => t.eventId !== eventId && !removedTasks.has(t.id)
      );
      const nextBlockers = blockersRef.current.filter(
        (b) => b.eventId !== eventId && !removedBlockers.has(b.id)
      );
      eventsRef.current = nextEvents;
      tasksRef.current = nextTasks;
      blockersRef.current = nextBlockers;
      setEvents(nextEvents);
      setTasks(nextTasks);
      setBlockers(nextBlockers);
      if (target) {
        await appendActivity('event_deleted', `Deleted event "${target.name}"`);
      }
      showToast('info', target ? `Deleted "${target.name}".` : 'Event deleted.');
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const createTask: WorkspaceContextValue['createTask'] = useCallback(
    async (input) => {
      const res = await createTaskInDb(input);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not create task.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const created = res.data;
      const nextTasks = [created, ...tasksRef.current];
      const nextEvents = reconcileEventsHealth(eventsRef.current, nextTasks, blockersRef.current);
      tasksRef.current = nextTasks;
      eventsRef.current = nextEvents;
      setTasks(nextTasks);
      setEvents(nextEvents);
      await appendActivity('task_created', `Created task "${created.title}"`, created.eventId);
      showToast('success', 'Task created.');
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const updateTask: WorkspaceContextValue['updateTask'] = useCallback(
    async (taskId, updates) => {
      const existing = tasksRef.current.find((t) => t.id === taskId);
      const res = await updateTaskInDb(taskId, updates);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not update task.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const updated = res.data;
      const nextTasks = tasksRef.current.map((t) => (t.id === taskId ? updated : t));
      const nextBlockers =
        updates.eventId !== undefined && existing?.eventId !== updated.eventId
          ? blockersRef.current.map((b) =>
              b.taskId === taskId ? { ...b, eventId: updated.eventId } : b
            )
          : blockersRef.current;
      const nextEvents = reconcileEventsHealth(eventsRef.current, nextTasks, nextBlockers);
      const blockersChanged = nextBlockers !== blockersRef.current;
      tasksRef.current = nextTasks;
      blockersRef.current = nextBlockers;
      eventsRef.current = nextEvents;
      setTasks(nextTasks);
      if (blockersChanged) {
        setBlockers(nextBlockers);
      }
      setEvents(nextEvents);

      const changeNotes: string[] = [];
      if (updates.status && existing?.status !== updates.status) {
        changeNotes.push(`moved "${updated.title}" to ${updates.status}`);
      }
      if (updates.assigneeId !== undefined && existing?.assigneeId !== updates.assigneeId) {
        const nextAssignee =
          membersRef.current.find((m) => m.id === updates.assigneeId)?.fullName ?? 'Unassigned';
        changeNotes.push(`assigned "${updated.title}" to ${nextAssignee}`);
      }
      if (updates.priority && existing?.priority !== updates.priority) {
        changeNotes.push(`set priority of "${updated.title}" to ${updates.priority}`);
      }
      if (updates.deadline && existing?.deadline !== updates.deadline) {
        changeNotes.push(`updated deadline for "${updated.title}" to ${updates.deadline}`);
      }

      if (changeNotes.length > 0) {
        const combined = changeNotes.join('; ');
        const formatted = combined.charAt(0).toUpperCase() + combined.slice(1);
        await appendActivity('task_moved', formatted, updated.eventId);
      }

      showToast('success', 'Task updated.');
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const deleteTask: WorkspaceContextValue['deleteTask'] = useCallback(
    async (taskId) => {
      const target = tasksRef.current.find((t) => t.id === taskId);
      const res = await deleteTaskInDb(taskId);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not delete task.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const removedBlockers = new Set(res.data.removedBlockerIds);
      const nextTasks = tasksRef.current.filter((t) => t.id !== taskId);
      const nextBlockers = blockersRef.current.filter(
        (b) => b.taskId !== taskId && !removedBlockers.has(b.id)
      );
      const nextEvents = reconcileEventsHealth(eventsRef.current, nextTasks, nextBlockers);
      tasksRef.current = nextTasks;
      blockersRef.current = nextBlockers;
      eventsRef.current = nextEvents;
      setTasks(nextTasks);
      setBlockers(nextBlockers);
      setEvents(nextEvents);
      if (target) {
        await appendActivity('task_deleted', `Deleted task "${target.title}"`, target.eventId);
      }
      showToast('info', 'Task deleted.');
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const addTeamMember: WorkspaceContextValue['addTeamMember'] = useCallback(
    async (input) => {
      const duplicate = membersRef.current.some(
        (m) => m.email.toLowerCase() === input.email.trim().toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: 'A club member with this email already exists.' };
      }

      const res = await createTeamMemberInDb(input);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not add team member.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const created = res.data;
      setMembers((prev) => [...prev, created]);
      await appendActivity('member_added', `Added ${created.fullName} as ${created.role}`);
      showToast('success', `${created.fullName} added to team.`);
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const updateTeamMember: WorkspaceContextValue['updateTeamMember'] = useCallback(
    async (memberId, updates) => {
      if (updates.email !== undefined) {
        const normalized = updates.email.trim().toLowerCase();
        const duplicate = membersRef.current.some(
          (m) => m.id !== memberId && m.email.toLowerCase() === normalized
        );
        if (duplicate) {
          return { ok: false, error: 'Another club member already uses this email address.' };
        }
      }

      const res = await updateTeamMemberInDb(memberId, updates);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not update team member.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const updated = res.data;
      setMembers((prev) => prev.map((m) => (m.id === memberId ? updated : m)));
      await appendActivity('member_updated', `Updated profile details for ${updated.fullName}`);
      showToast('success', `Updated ${updated.fullName}.`);
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const updateMemberRole: WorkspaceContextValue['updateMemberRole'] = useCallback(
    async (memberId, role) => {
      const res = await updateTeamMemberRoleInDb(memberId, role);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not update role.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const updated = res.data;
      setMembers((prev) => prev.map((m) => (m.id === memberId ? updated : m)));
      await appendActivity('member_updated', `Changed ${updated.fullName}'s role to ${role}`);
      showToast('success', `Updated ${updated.fullName}'s role to ${role}.`);
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const deleteTeamMember: WorkspaceContextValue['deleteTeamMember'] = useCallback(
    async (memberId, reassignToMemberId) => {
      const targetOwnerId = reassignToMemberId?.trim() ?? '';
      const targetMember = targetOwnerId
        ? membersRef.current.find((m) => m.id === targetOwnerId)
        : undefined;

      const res = await deleteTeamMemberInDb(memberId, targetOwnerId || undefined);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not remove team member.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const removed = res.data;
      const remaining = membersRef.current.filter((m) => m.id !== memberId);
      setMembers(remaining);
      if (currentUserId === memberId) {
        setCurrentUserId(remaining[0]?.id ?? PREVIEW_CURRENT_USER.id);
      }
      setEvents((prev) =>
        prev.map((e) => (e.leadId === memberId ? { ...e, leadId: targetOwnerId } : e))
      );
      setTasks((prev) =>
        prev.map((t) => (t.assigneeId === memberId ? { ...t, assigneeId: targetOwnerId } : t))
      );
      await appendActivity(
        'member_removed',
        targetMember
          ? `Removed ${removed.fullName} and reassigned their items to ${targetMember.fullName}`
          : `Removed ${removed.fullName} from team`
      );
      showToast(
        'info',
        targetMember
          ? `${removed.fullName} removed. Tasks reassigned to ${targetMember.fullName}.`
          : `${removed.fullName} removed from team.`
      );
      return { ok: true };
    },
    [appendActivity, currentUserId, showToast]
  );

  const reportBlocker: WorkspaceContextValue['reportBlocker'] = useCallback(
    async (input) => {
      const res = await createBlockerInDb(input);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not report blocker.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const created = res.data;
      const nextBlockers = [created, ...blockersRef.current];
      const nextEvents = reconcileEventsHealth(eventsRef.current, tasksRef.current, nextBlockers);
      blockersRef.current = nextBlockers;
      eventsRef.current = nextEvents;
      setBlockers(nextBlockers);
      setEvents(nextEvents);
      await appendActivity(
        'blocker_reported',
        `Reported ${created.severity.toLowerCase()} blocker: "${created.title}"`,
        created.eventId
      );
      showToast('success', 'Blocker recorded.');
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const updateBlocker: WorkspaceContextValue['updateBlocker'] = useCallback(
    async (blockerId, updates) => {
      const res = await updateBlockerInDb(blockerId, updates);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not update blocker.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const updated = res.data;
      const nextBlockers = blockersRef.current.map((b) => (b.id === blockerId ? updated : b));
      const nextEvents = reconcileEventsHealth(eventsRef.current, tasksRef.current, nextBlockers);
      blockersRef.current = nextBlockers;
      eventsRef.current = nextEvents;
      setBlockers(nextBlockers);
      setEvents(nextEvents);
      await appendActivity(
        'blocker_updated',
        `Updated blocker "${updated.title}"`,
        updated.eventId
      );
      showToast('success', 'Blocker updated.');
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const updateBlockerStatus: WorkspaceContextValue['updateBlockerStatus'] = useCallback(
    async (blockerId, status, resolutionNote) => {
      const previous = blockersRef.current.find((b) => b.id === blockerId);
      const res = await updateBlockerStatusInDb(blockerId, status, resolutionNote);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not update blocker.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      const updated = res.data;
      const nextBlockers = blockersRef.current.map((b) => (b.id === blockerId ? updated : b));
      const nextEvents = reconcileEventsHealth(eventsRef.current, tasksRef.current, nextBlockers);
      blockersRef.current = nextBlockers;
      eventsRef.current = nextEvents;
      setBlockers(nextBlockers);
      setEvents(nextEvents);
      if (status === 'Resolved') {
        await appendActivity(
          'blocker_resolved',
          `Resolved blocker: "${updated.title}"`,
          updated.eventId
        );
      } else if (previous?.status === 'Resolved' && status === 'Open') {
        await appendActivity(
          'blocker_reopened',
          `Reopened blocker: "${updated.title}"`,
          updated.eventId
        );
      } else {
        await appendActivity(
          'blocker_updated',
          `Moved blocker "${updated.title}" to ${status}`,
          updated.eventId
        );
      }
      showToast('success', `Blocker marked as ${status}.`);
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const deleteBlocker: WorkspaceContextValue['deleteBlocker'] = useCallback(
    async (blockerId) => {
      const target = blockersRef.current.find((b) => b.id === blockerId);
      const res = await deleteBlockerInDb(blockerId);
      if (res.error) {
        showToast('error', res.error);
        return { ok: false, error: res.error };
      }
      const nextBlockers = blockersRef.current.filter((b) => b.id !== blockerId);
      const nextEvents = reconcileEventsHealth(eventsRef.current, tasksRef.current, nextBlockers);
      blockersRef.current = nextBlockers;
      eventsRef.current = nextEvents;
      setBlockers(nextBlockers);
      setEvents(nextEvents);
      if (target) {
        await appendActivity(
          'blocker_deleted',
          `Deleted blocker "${target.title}"`,
          target.eventId
        );
      }
      showToast('info', 'Blocker deleted.');
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const saveSettings: WorkspaceContextValue['saveSettings'] = useCallback(
    async (nextSettings) => {
      const res = await updateClubSettingsInDb(nextSettings);
      if (res.error || !res.data) {
        const msg = res.error ?? 'Could not save club settings.';
        showToast('error', msg);
        return { ok: false, error: msg };
      }
      setSettings(res.data);
      showToast('success', 'Club settings saved.');
      return { ok: true };
    },
    [showToast]
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      dataMode,
      isLoading,
      loadError,
      isAuthenticated,
      currentUser,
      settings,
      members,
      events,
      tasks,
      blockers,
      activities,
      toast,
      dismissToast,
      retryLoad: loadWorkspace,
      resetWorkspaceData,
      signIn,
      signUp,
      logout,
      enterPreviewMode,
      createEvent,
      updateEvent,
      deleteEvent,
      createTask,
      updateTask,
      deleteTask,
      addTeamMember,
      updateTeamMember,
      updateMemberRole,
      deleteTeamMember,
      reportBlocker,
      updateBlocker,
      updateBlockerStatus,
      deleteBlocker,
      saveSettings,
    }),
    [
      activities,
      addTeamMember,
      blockers,
      createEvent,
      createTask,
      currentUser,
      dataMode,
      deleteBlocker,
      deleteEvent,
      deleteTask,
      deleteTeamMember,
      dismissToast,
      enterPreviewMode,
      events,
      isAuthenticated,
      isLoading,
      loadError,
      loadWorkspace,
      logout,
      members,
      reportBlocker,
      resetWorkspaceData,
      saveSettings,
      settings,
      signIn,
      signUp,
      tasks,
      toast,
      updateBlocker,
      updateBlockerStatus,
      updateEvent,
      updateMemberRole,
      updateTask,
      updateTeamMember,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider.');
  }
  return ctx;
}
