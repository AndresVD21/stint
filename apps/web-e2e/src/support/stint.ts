import {
  test as base,
  expect,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import {
  DEFAULT_RATE,
  PROJECTS,
  TASKS,
  type EntryRow,
  type SettingsRow,
  type Stored,
} from './data';

export { expect };

export type Seed = Partial<Omit<Stored, 'settings'>> & {
  settings?: Partial<SettingsRow>;
};

/** The app in one tab: opening it with a time and data, and the parts tests look for. */
export class Stint {
  readonly bar: Locator;
  readonly picker: Locator;
  readonly options: Locator;
  readonly digits: Locator;
  readonly start: Locator;
  readonly stop: Locator;
  readonly rows: Locator;
  readonly banner: Locator;
  readonly total: Locator;

  constructor(readonly page: Page) {
    const main = page.getByRole('main');
    this.bar = page.getByRole('region', { name: 'Timer', exact: true });
    this.picker = this.bar.getByRole('combobox', { name: 'Task' });
    this.options = page.getByRole('listbox', { name: 'Tasks' });
    this.digits = this.bar.getByText(/^\d+:\d\d:\d\d$/);
    this.start = this.bar.getByRole('button', { name: 'Start' });
    this.stop = this.bar.getByRole('button', { name: 'Stop' });
    this.rows = main.getByRole('listitem');
    this.banner = page.getByRole('region', { name: 'You were away' });
    this.total = main
      .getByRole('heading', { name: 'Total today' })
      .locator('xpath=following-sibling::p');
  }

  /**
   * Opens the app at `now` with projects, tasks and `seed` in the database. The
   * app creates the database itself, so this loads it twice. From here on time
   * passes as usual; `page.clock` moves it (`runFor`: passes, `fastForward`: sleep).
   */
  async open(now: string, seed: Seed = {}, path = '/'): Promise<void> {
    await this.page.context().clock.install({ time: now });
    await this.goto('/');
    await this.seed({ projects: PROJECTS, tasks: TASKS, ...seed });
    await this.goto(path);
  }

  async goto(path: string): Promise<void> {
    await this.page.goto(path);
    await this.ready();
  }

  async reload(): Promise<void> {
    await this.page.reload();
    await this.ready();
  }

  /** Startup recovery has finished: only then can the button be pressed. */
  async ready(): Promise<void> {
    await expect(this.start.or(this.stop)).toBeEnabled();
  }

  /**
   * Stint ticks and watches for sleep: both begin together, shortly after
   * `ready`. Call it before a sleep on Today; until then there is no last tick.
   */
  async watching(): Promise<void> {
    const before = await this.total.innerText();
    await expect(async () => {
      await this.page.clock.runFor(1000);
      await expect(this.total).not.toHaveText(before, { timeout: 200 });
    }).toPass();
  }

  row(text: string | RegExp): Locator {
    return this.rows.filter({ hasText: text });
  }

  option(name: string): Locator {
    return this.options.getByRole('option', { name, exact: true });
  }

  /** Opens the bar's picker and waits for its list. */
  async openPicker(): Promise<void> {
    await this.picker.click();
    await expect(this.options).toBeVisible();
  }

  async pick(name: string): Promise<void> {
    await this.openPicker();
    await this.option(name).click();
    await expect(this.options).toBeHidden();
  }

  /**
   * The computer sleeps for `ms`. Unlike `fastForward`, no timer runs on waking:
   * `first` is the first thing that happens, then the ticks go on.
   */
  async sleepThen(ms: number, first: () => Promise<unknown>): Promise<void> {
    const { clock } = this.page;
    const now = await this.now();
    await clock.pauseAt(now + 1000);
    await clock.setSystemTime(now + 1000 + ms);
    await first();
    await clock.resume();
  }

  now(): Promise<number> {
    return this.page.evaluate(() => Date.now());
  }

  /** Adds rows to the database. Load the page again afterwards: the app doesn't notice. */
  async seed({ settings, away, ...tables }: Seed): Promise<void> {
    await this.page.evaluate(
      async ({ tables, settings, away }) => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('stint');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction(
            ['projects', 'tasks', 'entries', 'settings', 'state'],
            'readwrite',
          );
          transaction.oncomplete = () => resolve();
          transaction.onabort = () => reject(transaction.error);
          for (const [name, rows] of Object.entries(tables)) {
            for (const row of rows ?? []) {
              transaction.objectStore(name).put(row);
            }
          }
          if (away) {
            transaction.objectStore('state').put({ key: 'away', value: away });
          }
          const store = transaction.objectStore('settings');
          const current = store.get('app');
          current.onsuccess = () =>
            store.put({
              key: 'app',
              value: { ...current.result.value, ...settings },
            });
        });
        db.close();
      },
      {
        tables,
        away,
        settings: { defaultRateCents: DEFAULT_RATE, ...settings },
      },
    );
  }

  /** What is saved right now. */
  stored(): Promise<Stored> {
    return this.page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('stint');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const names = ['projects', 'tasks', 'entries', 'settings', 'state'];
      const transaction = db.transaction(names, 'readonly');
      const [projects, tasks, entries, settings, state] = await Promise.all(
        names.map(
          (name) =>
            new Promise<never[]>((resolve, reject) => {
              const request = transaction.objectStore(name).getAll();
              request.onsuccess = () => resolve(request.result as never[]);
              request.onerror = () => reject(request.error);
            }),
        ),
      );
      db.close();
      const value = (rows: { key: string; value: never }[], key: string) =>
        rows.find((row) => row.key === key)?.value;
      return {
        projects,
        tasks,
        entries,
        settings: value(settings, 'app') as never,
        away: value(state, 'away') ?? null,
      };
    });
  }

  /** The stored entry with this ID. */
  async entry(id: string): Promise<EntryRow> {
    const found = (await this.stored()).entries.find((row) => row.id === id);
    if (!found) {
      throw new Error(`No entry ${id} in the database`);
    }
    return found;
  }

  /** Stored entries, oldest first; with the same start, the running one last. */
  async entries(): Promise<EntryRow[]> {
    const { entries } = await this.stored();
    return entries.sort(
      (a, b) =>
        a.start.localeCompare(b.start) || (a.running ?? 0) - (b.running ?? 0),
    );
  }
}

/**
 * The app in a second tab of the same browser: same database, same clock.
 * `deaf`: it isn't told about changes in other tabs, so its screen is out of
 * date, as it can be for a moment in a real tab.
 */
export async function openTab(
  context: BrowserContext,
  { deaf = false } = {},
): Promise<Stint> {
  const page = await context.newPage();
  if (deaf) {
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, 'BroadcastChannel');
    });
  }
  const tab = new Stint(page);
  await tab.goto('/');
  return tab;
}

export const test = base.extend<{ stint: Stint }>({
  stint: async ({ page }, use) => {
    await use(new Stint(page));
  },
});
