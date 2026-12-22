import {
  DestroyRef,
  inject,
  Injectable,
  signal,
  type Signal,
} from '@angular/core';
import {
  fromEpochSeconds,
  resolveIdle,
  toEpochSeconds,
  type IdleSignal,
  type IsoUtc,
  type Settings,
  type TimeEntry,
} from '@tt/domain';
import type { Subscription } from 'rxjs';
import {
  ACTIVITY_MONITOR,
  type ActivityEvent,
} from '../activity/activity-monitor';
import { DATABASE, type Repositories } from '../storage/database';
import { projectOf } from '../storage/project-of';
import { StorageStatus } from '../storage/storage-status';
import { CLOCK } from '../time/clock';
import { TICKER } from '../time/system-clock';
import { TIMER } from './timer';

/** What decides whether to tick and to watch. */
interface RuntimeState {
  readonly running: TimeEntry | null;
  /** A notice has no `returnedAt` yet. */
  readonly awaitingReturn: boolean;
  readonly thresholdMinutes: number;
}

interface WatchedEvent {
  readonly event: ActivityEvent;
  /** The threshold the monitor used, which the stored setting may no longer be. */
  readonly thresholdMinutes: number;
}

/**
 * Connects storage, clock and activity monitor to `TIMER`. Started by
 * `provideDataAccess()`. Steps: docs/phases/phase-2.md, "Data flow".
 */
@Injectable({ providedIn: 'root' })
export class TimerRuntime {
  private readonly database = inject(DATABASE);
  private readonly clock = inject(CLOCK);
  private readonly ticker = inject(TICKER);
  private readonly monitor = inject(ACTIVITY_MONITOR);
  private readonly timer = inject(TIMER);
  private readonly status = inject(StorageStatus);
  private readonly destroyRef = inject(DestroyRef);

  private readonly recovered = signal(false);
  private watchedThreshold: number | null = null;
  private watching: Subscription | undefined;
  /** `away` events whose write failed. They are tried again before the next event. */
  private readonly unsaved: WatchedEvent[] = [];

  /** `true` once startup recovery has finished. Timer controls stay disabled until then. */
  readonly ready: Signal<boolean> = this.recovered.asReadonly();
  /** `true` when the browser can't open or write the database. */
  readonly storageError: Signal<boolean> = this.status.failed;

  constructor() {
    void this.start();
  }

  private async start(): Promise<void> {
    let running: TimeEntry | null;
    try {
      running = await this.database.write((repos) => this.recover(repos));
    } catch (error) {
      this.status.reportWriteError(error);
      return;
    }
    if (this.destroyRef.destroyed) {
      return;
    }
    this.timer.sync(running);
    this.recovered.set(true);

    const changes = this.database.watch(readState).subscribe({
      next: (state) => this.follow(state),
      error: (error: unknown) => this.status.reportReadError(error),
    });
    this.destroyRef.onDestroy(() => {
      changes.unsubscribe();
      this.watching?.unsubscribe();
    });
  }

  /** Ends an entry that was running when the browser closed. Resolves to the one still running. */
  private async recover(repos: Repositories): Promise<TimeEntry | null> {
    const now = this.clock.read();
    // Opening the app is a sign of the user, for a notice from before.
    await saveReturn(repos, now);
    const running = await repos.entries.running();
    if (!running) {
      return null;
    }
    const settings = await repos.settings.get();
    const stopped = await stopIfAway(repos, running, settings, {
      signal: { type: 'closed' },
      at: now,
      returnedAt: now,
    });
    if (!stopped) {
      await this.saveHeartbeat(repos, running, now);
    }
    return repos.entries.running();
  }

  private follow(state: RuntimeState): void {
    // Also when it looks unchanged: a start and a stop can arrive as one change.
    this.timer.sync(state.running);
    this.ticker.setTicking(state.running !== null);

    const threshold =
      state.running || state.awaitingReturn ? state.thresholdMinutes : null;
    if (threshold === this.watchedThreshold) {
      return;
    }
    this.watchedThreshold = threshold;
    this.watching?.unsubscribe();
    this.watching =
      threshold === null
        ? undefined
        : this.monitor
            .watch(threshold)
            .subscribe((event) =>
              this.handle({ event, thresholdMinutes: threshold }),
            );
  }

  /**
   * Starts every write at once instead of waiting for the one before:
   * transactions run in this order, and before a command the user gives next.
   */
  private handle(event: WatchedEvent): void {
    for (const next of [...this.unsaved.splice(0), event]) {
      void this.save(next);
    }
  }

  private async save(watched: WatchedEvent): Promise<void> {
    try {
      await this.database.write((repos) => this.apply(watched, repos));
      this.status.reportWriteSuccess();
    } catch (error) {
      if (watched.event.type === 'away') {
        this.unsaved.push(watched);
      }
      this.status.reportWriteError(error);
    }
  }

  private async apply(
    { event, thresholdMinutes }: WatchedEvent,
    repos: Repositories,
  ): Promise<void> {
    if (event.type === 'returned') {
      await saveReturn(repos, event.at);
      return;
    }
    const running = await repos.entries.running();
    if (!running || this.startedAfter(running, event.at)) {
      return;
    }
    const settings = await repos.settings.get();

    if (event.type === 'away' && event.signal.type !== 'sleep') {
      await stopIfAway(
        repos,
        running,
        { ...settings, idleThresholdMinutes: thresholdMinutes },
        { signal: event.signal, at: event.at },
      );
      return;
    }

    // Measure the gap from the last heartbeat of any tab. That also finds a
    // sleep that this tab's monitor missed because it started after waking.
    const stopped = await stopIfAway(repos, running, settings, {
      signal: { type: 'sleep', lastTickAt: lastAliveAt(running, event) },
      at: event.at,
      returnedAt: event.at, // someone or something woke it: counts as the return
    });
    if (!stopped) {
      await this.saveHeartbeat(repos, running, event.at);
    }
  }

  /**
   * The event is about time before this entry. A start in the future is not
   * "after the event": then the clock moved backwards, and the event counts.
   */
  private startedAfter(running: TimeEntry, at: IsoUtc): boolean {
    const start = toEpochSeconds(running.start);
    return (
      start > toEpochSeconds(at) && start <= toEpochSeconds(this.clock.read())
    );
  }

  /** Moves `lastActiveAt` forward; back only if it lies in the future because the clock was corrected. */
  private async saveHeartbeat(
    { entries }: Repositories,
    running: TimeEntry,
    at: IsoUtc,
  ): Promise<void> {
    const saved = toEpochSeconds(running.lastActiveAt ?? running.start);
    const next = toEpochSeconds(at);
    if (next > saved || saved > toEpochSeconds(this.clock.read())) {
      await entries.save([
        { ...running, lastActiveAt: fromEpochSeconds(next) },
      ]);
    }
  }
}

async function readState({
  entries,
  settings,
  state,
}: Repositories): Promise<RuntimeState> {
  const notice = await state.awayNotice();
  return {
    running: await entries.running(),
    awaitingReturn: notice !== null && notice.returnedAt === null,
    thresholdMinutes: (await settings.get()).idleThresholdMinutes,
  };
}

/** Saves the ended entry and its notice if `resolveIdle` ends the entry. */
async function stopIfAway(
  repos: Repositories,
  running: TimeEntry,
  settings: Settings,
  away: {
    readonly signal: IdleSignal;
    readonly at: IsoUtc;
    readonly returnedAt?: IsoUtc;
  },
): Promise<boolean> {
  const project = await projectOf(running, repos);
  const resolution = resolveIdle(
    running,
    away.signal,
    away.at,
    settings,
    project,
  );
  if (!resolution || resolution.entry.end === null) {
    return false;
  }
  await repos.entries.save([resolution.entry]);
  await repos.state.saveAwayNotice({
    entryId: running.id,
    action: resolution.action,
    reason: away.signal.type,
    stoppedAt: resolution.entry.end,
    returnedAt: away.returnedAt ?? null,
  });
  return true;
}

/** The first sign of a return counts, unless it is older than the stop. */
async function saveReturn({ state }: Repositories, at: IsoUtc): Promise<void> {
  const notice = await state.awayNotice();
  if (
    notice?.returnedAt === null &&
    toEpochSeconds(at) >= toEpochSeconds(notice.stoppedAt)
  ) {
    await state.saveAwayNotice({ ...notice, returnedAt: at });
  }
}

/** The later of the stored heartbeat and the tab's last tick. A heartbeat after the event says nothing about it. */
function lastAliveAt(running: TimeEntry, event: ActivityEvent): IsoUtc {
  const stored = running.lastActiveAt ?? running.start;
  if (event.type !== 'away' || event.signal.type !== 'sleep') {
    return stored;
  }
  const { lastTickAt } = event.signal;
  const usable =
    toEpochSeconds(stored) > toEpochSeconds(lastTickAt) &&
    toEpochSeconds(stored) <= toEpochSeconds(event.at);
  return usable ? stored : lastTickAt;
}
