export type MemberRole =
  | 'Secretary'
  | 'Team Lead'
  | 'Club Secretary'
  | 'Events Lead'
  | 'Technical Lead'
  | 'Design Lead'
  | 'Operations Coordinator'
  | 'Treasury Lead'
  | 'Outreach Lead'
  | 'Member';

export type EventStatus = 'Planning' | 'On Track' | 'At Risk' | 'Critical' | 'Completed';

export type TaskStatus = 'To Do' | 'In Progress' | 'Completed';

export type TaskPriority = 'High' | 'Medium' | 'Low';

export type BlockerSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export type BlockerStatus = 'Open' | 'In Review' | 'Resolved';

export type ActivityType =
  | 'event_created'
  | 'event_updated'
  | 'event_deleted'
  | 'task_created'
  | 'task_moved'
  | 'task_deleted'
  | 'blocker_reported'
  | 'blocker_updated'
  | 'blocker_resolved'
  | 'blocker_reopened'
  | 'blocker_deleted'
  | 'member_added'
  | 'member_updated'
  | 'member_removed';

export interface ClubSettings {
  id: string;
  clubName: string;
  description?: string;
  university: string;
  academicTerm: string;
  contactEmail: string;
  weeklySyncSchedule: string;
}

export interface TeamMember {
  id: string;
  fullName: string;
  email: string;
  role: MemberRole;
  department: string;
  yearOfStudy: string;
  avatarUrl?: string;
}

export interface ClubEvent {
  id: string;
  name: string;
  description: string;
  eventDate: string; // YYYY-MM-DD
  venue: string;
  status: EventStatus;
  leadId: string;
  expectedAttendees: number;
  budgetAllocated: number;
  createdAt: string;
}

export interface ClubTask {
  id: string;
  title: string;
  description: string;
  eventId: string;
  assigneeId: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: string; // YYYY-MM-DD
  createdAt: string;
  completedAt?: string;
}

export interface Blocker {
  id: string;
  title: string;
  description: string;
  taskId: string;
  eventId: string;
  reportedById: string;
  severity: BlockerSeverity;
  status: BlockerStatus;
  resolutionNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  eventId?: string;
  actionType: ActivityType;
  summary: string;
  createdAt: string;
}

export interface WeeklyProgressPoint {
  label: string;
  completed: number;
  created: number;
}

export interface WorkspaceSnapshot {
  settings: ClubSettings | null;
  members: TeamMember[];
  events: ClubEvent[];
  tasks: ClubTask[];
  blockers: Blocker[];
  activities: ActivityLog[];
}

export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
  code?:
    | 'SUPABASE_NOT_CONFIGURED'
    | 'DB_ERROR'
    | 'AUTH_ERROR'
    | 'NOT_FOUND'
    | 'STORAGE_ERROR'
    | 'VALIDATION_ERROR';
}
