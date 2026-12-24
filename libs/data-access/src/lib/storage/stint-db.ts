import {
  defaultSettings,
  type Project,
  type Settings,
  type Task,
  type TimeEntry,
  type TimeZone,
} from '@tt/domain';
import { Dexie, type Table } from 'dexie';
import type { AwayNotice } from '../activity/away-store';
import type { HintId } from '../settings/hints-store';

/** `running: 1` only while the entry runs; the unique index on it allows one such row (ADR 0007). */
export type EntryRow = TimeEntry & { readonly running?: 1 };

export interface SettingsRow {
  readonly key: 'app';
  readonly value: Settings;
}

export type StateRow =
  | { readonly key: 'away'; readonly value: AwayNotice }
  | { readonly key: 'hints'; readonly value: readonly HintId[] };

/** Tables and indexes. Rules for changing them: docs/phases/phase-2.md, "Storage". */
export class StintDb extends Dexie {
  readonly projects!: Table<Project, string>;
  readonly tasks!: Table<Task, string>;
  readonly entries!: Table<EntryRow, string>;
  readonly settings!: Table<SettingsRow, SettingsRow['key']>;
  readonly state!: Table<StateRow, StateRow['key']>;

  constructor(name: string, timezone: TimeZone) {
    super(name);

    // Never edit a released version: add version(2) with an upgrade and a test.
    this.version(1).stores({
      projects: 'id',
      tasks: 'id, projectId',
      entries: 'id, &running, start, end',
      settings: 'key',
      state: 'key',
    });

    // Every other query waits for this handler. It must use the instance it
    // receives: `this` would wait for the handler itself.
    this.on(
      'ready',
      (db) => {
        const settings = db.table<SettingsRow, SettingsRow['key']>('settings');
        return db.transaction('rw', settings, async () => {
          if ((await settings.get('app')) === undefined) {
            await settings.add({
              key: 'app',
              value: defaultSettings(timezone),
            });
          }
        });
      },
      true, // on every open, not only the first
    );
  }
}
