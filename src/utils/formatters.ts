import type {
  Blocker,
  BlockerSeverity,
  BlockerStatus,
  ClubEvent,
  ClubTask,
  EventStatus,
  TaskPriority,
  TaskStatus,
  WeeklyProgressPoint,
} from '../types/clubsync';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getNextTaskStatus(status: TaskStatus): TaskStatus {
  if (status === 'To Do') return 'In Progress';
  if (status === 'In Progress') return 'Completed';
  return 'To Do';
}

function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function getTodayDateKey(): string {
  return formatLocalDateKey(new Date());
}

export interface EventHealthSummary {
  health: 'On Track' | 'At Risk' | 'Critical' | 'Completed';
  reason: string;
  overdueTasksCount: number;
  unresolvedBlockersCount: number;
  criticalBlockersCount: number;
  isPastDeadline: boolean;
}

export function evaluateEventHealth(
  event: ClubEvent,
  tasks: ClubTask[],
  blockers: Blocker[],
  todayKey: string = getTodayDateKey()
): EventHealthSummary {
  const eventTaskIds = new Set<string>();
  let overdueTasksCount = 0;

  for (const task of tasks) {
    if (task.eventId !== event.id) continue;
    eventTaskIds.add(task.id);
    if (task.status !== 'Completed' && Boolean(task.deadline) && task.deadline < todayKey) {
      overdueTasksCount += 1;
    }
  }

  let unresolvedBlockersCount = 0;
  let criticalBlockersCount = 0;

  for (const blocker of blockers) {
    if (blocker.status === 'Resolved') continue;
    if (blocker.eventId !== event.id && !(blocker.taskId && eventTaskIds.has(blocker.taskId))) {
      continue;
    }
    unresolvedBlockersCount += 1;
    if (blocker.severity === 'Critical') {
      criticalBlockersCount += 1;
    }
  }

  const isPastDeadline = Boolean(event.eventDate) && event.eventDate < todayKey;

  if (event.status === 'Completed') {
    return {
      health: 'Completed',
      reason: 'Event completed',
      overdueTasksCount,
      unresolvedBlockersCount,
      criticalBlockersCount,
      isPastDeadline,
    };
  }

  if (isPastDeadline || criticalBlockersCount >= 2) {
    const reasons: string[] = [];
    if (isPastDeadline) reasons.push('Event deadline passed');
    if (criticalBlockersCount >= 2) {
      reasons.push(`${criticalBlockersCount} critical blockers`);
    }
    return {
      health: 'Critical',
      reason: reasons.join(' · '),
      overdueTasksCount,
      unresolvedBlockersCount,
      criticalBlockersCount,
      isPastDeadline,
    };
  }

  if (overdueTasksCount > 0 || unresolvedBlockersCount > 0) {
    const reasons: string[] = [];
    if (overdueTasksCount > 0) {
      reasons.push(
        `${overdueTasksCount} overdue ${overdueTasksCount === 1 ? 'task' : 'tasks'}`
      );
    }
    if (unresolvedBlockersCount > 0) {
      reasons.push(
        `${unresolvedBlockersCount} unresolved ${
          unresolvedBlockersCount === 1 ? 'blocker' : 'blockers'
        }`
      );
    }
    return {
      health: 'At Risk',
      reason: reasons.join(' · '),
      overdueTasksCount,
      unresolvedBlockersCount,
      criticalBlockersCount,
      isPastDeadline,
    };
  }

  return {
    health: 'On Track',
    reason: 'No overdue tasks or unresolved blockers',
    overdueTasksCount,
    unresolvedBlockersCount,
    criticalBlockersCount,
    isPastDeadline,
  };
}

export function reconcileEventsHealth(
  events: ClubEvent[],
  tasks: ClubTask[],
  blockers: Blocker[],
  todayKey: string = getTodayDateKey()
): ClubEvent[] {
  return events.map((evt) => {
    if (evt.status === 'Completed') return evt;
    const { health } = evaluateEventHealth(evt, tasks, blockers, todayKey);
    if (evt.status === 'Planning' && health === 'On Track') return evt;
    if (evt.status === health) return evt;
    return { ...evt, status: health };
  });
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return 'TBD';
  const date = parseLocalDate(dateStr);
  if (!date) return dateStr;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthDay(dateStr: string): string {
  if (!dateStr) return 'TBD';
  const date = parseLocalDate(dateStr);
  if (!date) return dateStr;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getDaysUntil(dateStr: string): number {
  const target = parseLocalDate(dateStr);
  if (!target) return 0;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatDeadlineMeta(dateStr: string, status: TaskStatus): {
  label: string;
  toneClass: string;
} {
  if (status === 'Completed') {
    return { label: `Done · ${formatMonthDay(dateStr)}`, toneClass: 'text-[#A8A0AA]' };
  }
  const days = getDaysUntil(dateStr);
  if (days < 0) {
    return {
      label: `Overdue ${Math.abs(days)}d · ${formatMonthDay(dateStr)}`,
      toneClass: 'text-rose-400 font-medium',
    };
  }
  if (days === 0) {
    return { label: 'Due today', toneClass: 'text-amber-400 font-medium' };
  }
  if (days <= 3) {
    return {
      label: `Due in ${days}d · ${formatMonthDay(dateStr)}`,
      toneClass: 'text-amber-400 font-medium',
    };
  }
  return {
    label: `Due ${formatMonthDay(dateStr)}`,
    toneClass: 'text-[#A8A0AA]',
  };
}

export function formatRelativeTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function computeEventProgress(
  eventId: string,
  tasks: ClubTask[]
): { completed: number; inProgress: number; todo: number; total: number; percentage: number } {
  let completed = 0;
  let inProgress = 0;
  let todo = 0;
  let total = 0;

  for (const task of tasks) {
    if (task.eventId !== eventId) continue;
    total += 1;
    if (task.status === 'Completed') completed += 1;
    else if (task.status === 'In Progress') inProgress += 1;
    else todo += 1;
  }

  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, inProgress, todo, total, percentage };
}

function toLocalDateKey(value: string | Date): string | null {
  if (value instanceof Date) {
    return formatLocalDateKey(value);
  }
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return formatLocalDateKey(parsed);
}

export function computeTaskVelocity(
  tasks: ClubTask[],
  window: 'week' | 'month'
): WeeklyProgressPoint[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const createdCounts = new Map<string, number>();
  const completedCounts = new Map<string, number>();

  for (const task of tasks) {
    const createdKey = toLocalDateKey(task.createdAt);
    if (createdKey) {
      createdCounts.set(createdKey, (createdCounts.get(createdKey) ?? 0) + 1);
    }
    if (task.status === 'Completed') {
      const completedKey = toLocalDateKey(
        task.completedAt ?? task.deadline ?? task.createdAt
      );
      if (completedKey) {
        completedCounts.set(completedKey, (completedCounts.get(completedKey) ?? 0) + 1);
      }
    }
  }

  if (window === 'week') {
    const points: WeeklyProgressPoint[] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const day = new Date(today);
      day.setDate(today.getDate() - offset);
      const key = toLocalDateKey(day)!;
      const label = day.toLocaleDateString('en-US', { weekday: 'short' });
      points.push({
        label,
        created: createdCounts.get(key) ?? 0,
        completed: completedCounts.get(key) ?? 0,
      });
    }
    return points;
  }

  const weeks: WeeklyProgressPoint[] = [];
  for (let w = 0; w < 4; w += 1) {
    const startOffset = 27 - w * 7;
    const endOffset = startOffset - 6;
    let created = 0;
    let completed = 0;
    for (let offset = startOffset; offset >= endOffset; offset -= 1) {
      const day = new Date(today);
      day.setDate(today.getDate() - offset);
      const key = toLocalDateKey(day)!;
      created += createdCounts.get(key) ?? 0;
      completed += completedCounts.get(key) ?? 0;
    }
    weeks.push({
      label: `Week ${w + 1}`,
      created,
      completed,
    });
  }
  return weeks;
}

export function getInitials(fullName: string): string {
  const tokens = fullName.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 'CS';
  if (tokens.length === 1) return tokens[0].slice(0, 2).toUpperCase();
  return `${tokens[0][0]}${tokens[tokens.length - 1][0]}`.toUpperCase();
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getEventStatusTone(status: EventStatus): string {
  switch (status) {
    case 'On Track':
      return 'text-emerald-400';
    case 'At Risk':
      return 'text-amber-400';
    case 'Critical':
      return 'text-rose-400 font-semibold';
    case 'Completed':
      return 'text-[#F472B6]';
    case 'Planning':
    default:
      return 'text-[#A8A0AA]';
  }
}

export function getPriorityTone(priority: TaskPriority): string {
  switch (priority) {
    case 'High':
      return 'text-rose-400';
    case 'Medium':
      return 'text-amber-400';
    case 'Low':
    default:
      return 'text-[#A8A0AA]';
  }
}

export function getBlockerStatusTone(status: BlockerStatus): string {
  switch (status) {
    case 'Open':
      return 'text-rose-400';
    case 'In Review':
      return 'text-amber-400';
    case 'Resolved':
      return 'text-emerald-400';
  }
}

export function getSeverityTone(severity: BlockerSeverity): string {
  switch (severity) {
    case 'Critical':
      return 'text-rose-400 font-semibold';
    case 'High':
      return 'text-orange-400 font-medium';
    case 'Medium':
      return 'text-amber-400 font-medium';
    case 'Low':
    default:
      return 'text-[#A8A0AA] font-medium';
  }
}
