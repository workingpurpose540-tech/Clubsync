import type {
  ActivityLog,
  Blocker,
  ClubEvent,
  ClubSettings,
  ClubTask,
  TeamMember,
} from '../types/clubsync';

/**
 * DEFAULT WORKSPACE SEED CONFIGURATION
 * ------------------------------------
 * Initializes an empty ClubSync workspace with default club settings and no
 * pre-populated demo members, events, tasks, blockers, or activity logs.
 */

export const PREVIEW_CLUB_SETTINGS: ClubSettings = {
  id: 'club-workspace',
  clubName: 'ClubSync Workspace',
  description: '',
  university: 'Student Organization',
  academicTerm: 'Current Term',
  contactEmail: 'secretary@clubsync.app',
  weeklySyncSchedule: 'Weekly Officer Sync',
};

export const PREVIEW_TEAM_MEMBERS: TeamMember[] = [];

export const PREVIEW_CURRENT_USER: TeamMember = {
  id: 'workspace-admin',
  fullName: 'Club Coordinator',
  email: '',
  role: 'Secretary',
  department: 'Student Organization',
  yearOfStudy: 'Officer',
};

export const PREVIEW_EVENTS: ClubEvent[] = [];

export const PREVIEW_TASKS: ClubTask[] = [];

export const PREVIEW_BLOCKERS: Blocker[] = [];

export const PREVIEW_ACTIVITIES: ActivityLog[] = [];

export function createInitialWorkspaceSnapshot() {
  return {
    settings: { ...PREVIEW_CLUB_SETTINGS },
    members: PREVIEW_TEAM_MEMBERS.map((m) => ({ ...m })),
    events: PREVIEW_EVENTS.map((e) => ({ ...e })),
    tasks: PREVIEW_TASKS.map((t) => ({ ...t })),
    blockers: PREVIEW_BLOCKERS.map((b) => ({ ...b })),
    activities: PREVIEW_ACTIVITIES.map((a) => ({ ...a })),
  };
}
