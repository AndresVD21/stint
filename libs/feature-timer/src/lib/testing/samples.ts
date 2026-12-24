import type { TaskGroup } from '@tt/data-access';
import type { Project, Task, TimeEntry } from '@tt/domain';

const createdAt = '2026-01-01T09:00:00.000Z';

export const acme: Project = {
  id: 'p1',
  name: 'Acme',
  color: 'blue',
  hourlyRateCents: 9000,
  currency: 'USD',
  archived: false,
  createdAt,
};
const zenith: Project = { ...acme, id: 'p2', name: 'Zenith' };

export const admin: Task = {
  id: 'g1',
  name: 'Admin',
  archived: false,
  createdAt,
};
export const proposal: Task = {
  id: 't1',
  projectId: 'p1',
  name: 'Write proposal',
  archived: false,
  createdAt,
};
const invoices: Task = {
  ...proposal,
  id: 't2',
  projectId: 'p2',
  name: 'Invoices',
};

export const groups: readonly TaskGroup[] = [
  { project: null, tasks: [admin] },
  { project: acme, tasks: [proposal] },
  { project: zenith, tasks: [invoices] },
];

export function entry(more: Partial<TimeEntry> = {}): TimeEntry {
  return {
    id: 'e1',
    start: '2026-01-15T14:00:00.000Z',
    end: null,
    billable: true,
    ...more,
  };
}
