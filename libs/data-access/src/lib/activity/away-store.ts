import { computed, inject, Injectable, type Signal } from '@angular/core';
import {
  createId,
  durationOf,
  keepableUntil,
  keepIdleTime,
  reopenEntry,
  startTimer,
  type EntryId,
  type IdleAction,
  type IdleStopReason,
  type IsoUtc,
  type Task,
  type TimeEntry,
} from '@tt/domain';
import { DATABASE, type Repositories } from '../storage/database';
import { watchSignal } from '../storage/watch-signal';
import { CLOCK } from '../time/clock';

/** Saved together with an idle stop; stays until answered or replaced by a newer one (ADR 0008). */
export interface AwayNotice {
  readonly entryId: EntryId;
  /** The `idleAction` setting at the time of the stop. */
  readonly action: IdleAction;
  readonly reason: IdleStopReason;
  readonly stoppedAt: IsoUtc;
  /**
   * First sign that the user was back; `null` until then. After sleep that is
   * the waking, so the time Keep offers can't grow while the banner waits.
   */
  readonly returnedAt: IsoUtc | null;
}

/** A notice with what its choices need. */
interface AwayState {
  readonly notice: AwayNotice;
  /** `null` if the entry is gone, or is no longer as the idle stop left it. */
  readonly entry: TimeEntry | null;
  /** The task of the stopped entry, also if the entry changed since. `null` if it has none. */
  readonly task: Task | null;
  /** The running entry, and those that ended after the stop. */
  readonly others: readonly TimeEntry[];
}

/** State and choices of the "You were away" banner. Every choice removes the notice. */
@Injectable({ providedIn: 'root' })
export class AwayStore {
  private readonly database = inject(DATABASE);
  private readonly clock = inject(CLOCK);
  private readonly stored = watchSignal(readAwayState);

  readonly notice: Signal<AwayNotice | null> = computed(
    () => this.stored()?.notice ?? null,
  );
  /** The task of the entry that was stopped, which may be from another day. `null` if it has none. */
  readonly stoppedTask: Signal<Task | null> = computed(
    () => this.stored()?.task ?? null,
  );
  /**
   * Where "Keep" would end the entry: the domain's `keepableUntil` for
   * `returnedAt`. `null` hides Keep, also while the user isn't back yet: the
   * button must not offer a time that is still growing.
   */
  readonly keepableUntil: Signal<IsoUtc | null> = computed(() => {
    const stored = this.stored();
    return stored ? keepEnd(stored) : null;
  });

  /**
   * Whether `keepGoing` would run the entry again. `false` once another entry
   * was tracked since the stop: then it only does what `keep` does.
   */
  readonly canKeepGoing: Signal<boolean> = computed(() => {
    const stored = this.stored();
    return (
      stored?.notice.action === 'ask' &&
      stored.entry !== null &&
      !trackedSince(stored, this.clock.now())
    );
  });

  /**
   * Starts a new entry with the same project, task, note and billable flag.
   * If something is already running, it stays as it is and nothing starts.
   */
  resume(): Promise<void> {
    return this.answer(async ({ entry, others }, { entries, settings }) => {
      if (!entry || others.some((other) => other.end === null)) {
        return;
      }
      const { projectId, taskId, note, billable } = entry;
      const { started } = startTimer(
        null,
        { projectId, taskId, note, billable },
        this.clock.read(),
        { id: createId(), settings: await settings.get() },
      );
      await entries.save([started]);
    });
  }

  /** Counts the away time up to `keepableUntil`. Doesn't start or stop anything. */
  keep(): Promise<void> {
    return this.answer((state, repos) => this.saveKept(state, repos));
  }

  /**
   * `'ask'` only: the same entry runs again. If another entry was started since
   * the stop, does what `keep` does, so no time is counted twice.
   */
  keepGoing(): Promise<void> {
    return this.answer(async (state, repos) => {
      const { notice, entry } = state;
      if (notice.action !== 'ask') {
        throw new Error("Keep going is only available with idleAction 'ask'");
      }
      const now = this.clock.read();
      if (trackedSince(state, now)) {
        await this.saveKept(state, repos);
      } else if (entry) {
        await repos.entries.save([reopenEntry(entry, now)]);
      }
    });
  }

  /** Leaves the entry as it was stopped. */
  dismiss(): Promise<void> {
    return this.answer(async () => undefined);
  }

  /**
   * Runs `choice` and removes the notice in one transaction. Does nothing if
   * the stored notice is not the one on screen: another tab answered it, or a
   * newer stop replaced it and the user hasn't seen that question yet.
   */
  private answer(
    choice: (state: AwayState, repos: Repositories) => Promise<void>,
  ): Promise<void> {
    const shown = this.notice();
    return this.database.write(async (repos) => {
      const state = await readAwayState(repos);
      if (
        !state ||
        state.notice.entryId !== shown?.entryId ||
        state.notice.stoppedAt !== shown.stoppedAt
      ) {
        return;
      }
      await choice(state, repos);
      await repos.state.saveAwayNotice(null);
    });
  }

  private async saveKept(
    state: AwayState,
    { entries }: Repositories,
  ): Promise<void> {
    const end = keepEnd(state);
    if (state.entry && end) {
      await entries.save([keepIdleTime(state.entry, end)]);
    }
  }
}

/** Another entry runs, or has counted time since the stop. */
function trackedSince({ others }: AwayState, now: IsoUtc): boolean {
  return others.some(
    (other) => other.end === null || durationOf(other, now) > 0,
  );
}

function keepEnd({ notice, entry, others }: AwayState): IsoUtc | null {
  return entry && notice.returnedAt
    ? keepableUntil(entry, others, notice.returnedAt)
    : null;
}

async function readAwayState({
  entries,
  state,
  tasks,
}: Repositories): Promise<AwayState | null> {
  const notice = await state.awayNotice();
  if (!notice) {
    return null;
  }
  const entry = await entries.get(notice.entryId);
  const task = entry?.taskId ? await tasks.get(entry.taskId) : undefined;
  const running = await entries.running();
  const ended = (await entries.endedAfter(notice.stoppedAt)).filter(
    (other) => other.id !== notice.entryId,
  );
  return {
    notice,
    entry:
      entry?.end === notice.stoppedAt && entry.stopReason === notice.reason
        ? entry
        : null,
    task: task ?? null,
    others: running ? [running, ...ended] : ended,
  };
}
