import { at } from './time';

// Rows as they are stored (docs/phases/phase-2.md, "Storage"). Written out here
// instead of imported: a change of the stored shape must fail these tests.

export interface ProjectRow {
  id: string;
  name: string;
  color: string;
  hourlyRateCents?: number;
  currency: string;
  archived: boolean;
  createdAt: string;
}

export interface TaskRow {
  id: string;
  projectId?: string;
  name: string;
  archived: boolean;
  createdAt: string;
}

export interface EntryRow {
  id: string;
  projectId?: string;
  taskId?: string;
  start: string;
  end: string | null;
  note?: string;
  billable: boolean;
  rateCentsSnapshot?: number;
  lastActiveAt?: string;
  stopReason?: string;
  running?: 1;
}

export interface NoticeRow {
  entryId: string;
  action: 'stop' | 'ask';
  reason: 'idle' | 'locked' | 'sleep' | 'closed';
  stoppedAt: string;
  returnedAt: string | null;
}

export interface SettingsRow {
  defaultRateCents: number;
  timezone: string;
  idleThresholdMinutes: number;
  idleAction: 'stop' | 'ask';
}

export interface Stored {
  projects: ProjectRow[];
  tasks: TaskRow[];
  entries: EntryRow[];
  settings: SettingsRow;
  away: NoticeRow | null;
}

const createdAt = '2026-01-05T09:00:00.000Z';
const row = { currency: 'USD', archived: false, createdAt };

export const ACME_RATE = 8000;
export const DEFAULT_RATE = 5000;

/** One project with a rate, one without, one archived. */
export const PROJECTS: ProjectRow[] = [
  {
    ...row,
    id: 'acme',
    name: 'Acme',
    color: '#2f6fde',
    hourlyRateCents: ACME_RATE,
  },
  { ...row, id: 'globex', name: 'Globex', color: '#1f8a5b' },
  { ...row, id: 'oldco', name: 'Oldco', color: '#888888', archived: true },
];

const task = { archived: false, createdAt };
/** Without `projectId`: a general task. */
export const TASKS: TaskRow[] = [
  { ...task, id: 'admin', name: 'Admin' },
  { ...task, id: 'email', name: 'Email' },
  { ...task, id: 'filing', name: 'Filing', archived: true },
  { ...task, id: 'proposal', name: 'Write proposal', projectId: 'acme' },
  { ...task, id: 'review', name: 'Review', projectId: 'acme' },
  { ...task, id: 'homepage', name: 'Homepage', projectId: 'globex' },
  { ...task, id: 'legacy', name: 'Legacy', projectId: 'oldco' },
];

export function endedEntry(
  id: string,
  start: string,
  end: string,
  more: Partial<EntryRow> = {},
): EntryRow {
  return {
    id,
    start,
    end,
    billable: true,
    rateCentsSnapshot: DEFAULT_RATE,
    lastActiveAt: end,
    stopReason: 'manual',
    ...more,
  };
}

export function runningEntry(
  start: string,
  lastActiveAt: string,
  more: Partial<EntryRow> = {},
): EntryRow {
  return {
    id: 'running',
    start,
    end: null,
    billable: true,
    lastActiveAt,
    running: 1,
    ...more,
  };
}

/** Write proposal, 14:00–14:32, stopped by sleep; the user came back at 15:19. */
export function stoppedAt1432(
  action: NoticeRow['action'] = 'stop',
  returnedAt: string | null = at('15:19'),
): { entries: EntryRow[]; away: NoticeRow; settings: Partial<SettingsRow> } {
  return {
    entries: [
      endedEntry('stopped', at('14:00'), at('14:32'), {
        taskId: 'proposal',
        projectId: 'acme',
        note: 'second draft',
        billable: false,
        rateCentsSnapshot: ACME_RATE,
        stopReason: 'sleep',
      }),
    ],
    away: {
      entryId: 'stopped',
      action,
      reason: 'sleep',
      stoppedAt: at('14:32'),
      returnedAt,
    },
    settings: { idleAction: action },
  };
}
