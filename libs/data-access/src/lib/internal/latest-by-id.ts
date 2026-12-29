import type { TimeEntry } from '@tt/domain';

/** One entry per `id`; if an `id` appears twice, the last one counts. */
export function latestById(entries: readonly TimeEntry[]): TimeEntry[] {
  return [...new Map(entries.map((entry) => [entry.id, entry])).values()];
}
