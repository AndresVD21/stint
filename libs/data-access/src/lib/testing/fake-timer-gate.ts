import { defaultSettings, type TimeEntry } from '@tt/domain';
import { latestById } from '../internal/latest-by-id';
import type { TimerGate, TimerState } from '../timer/timer-gate';

/**
 * The `TimerGate` contract in memory, without a database.
 * It knows one project, `runningProject`, and forgets it when the running entry
 * is no longer in that project.
 */
export class FakeTimerGate implements TimerGate {
  private state: TimerState = {
    running: null,
    settings: defaultSettings('UTC'),
  };
  private readonly saved: (readonly TimeEntry[])[] = [];
  private nextError: Error | undefined;

  /** Defaults: nothing running, `defaultSettings('UTC')`. */
  constructor(initial: Partial<TimerState> = {}) {
    this.setState(initial);
  }

  /** One item per `change` call that succeeded: the entries it saved (possibly none). */
  get saves(): readonly (readonly TimeEntry[])[] {
    return [...this.saved];
  }

  async change(
    decide: (state: TimerState) => readonly TimeEntry[],
  ): Promise<TimeEntry | null> {
    const error = this.nextError;
    this.nextError = undefined;
    // Like the real gate, never answers in the same step as the call.
    await Promise.resolve();

    const decided: unknown = decide({ ...this.state });
    if (error) {
      throw error;
    }
    if (!Array.isArray(decided)) {
      throw new TypeError(
        'FakeTimerGate: decide must return an array of entries, and must not be async',
      );
    }
    const entries = latestById(decided);
    const running = runningAfter(this.state.running, entries);

    this.state = withRunning(this.state, running);
    this.saved.push(entries);
    return running;
  }

  /**
   * Changes what is stored, as another tab would. Throws if `running` has
   * ended, or `runningProject` is not the running entry's project.
   */
  setState(patch: Partial<TimerState>): void {
    const running =
      patch.running === undefined ? this.state.running : patch.running;
    if (running && running.end !== null) {
      throw new Error(
        `FakeTimerGate: entry '${running.id}' can't be the running one, its end is ${running.end}`,
      );
    }
    const project = patch.runningProject;
    if (project && project.id !== running?.projectId) {
      throw new Error(
        `FakeTimerGate: runningProject '${project.id}' is not the project of the running entry (${running ? `its projectId is ${running.projectId}` : 'nothing is running'})`,
      );
    }
    this.state = withRunning({ ...this.state, ...patch }, running);
  }

  /** Makes the next `change` reject with `error` and save nothing. */
  failNext(error: Error): void {
    this.nextError = error;
  }
}

function runningAfter(
  before: TimeEntry | null,
  saved: readonly TimeEntry[],
): TimeEntry | null {
  const untouched =
    before && !saved.some((entry) => entry.id === before.id) ? [before] : [];
  const running = [...untouched, ...saved].filter(
    (entry) => entry.end === null,
  );
  if (running.length > 1) {
    const ids = running.map((entry) => `'${entry.id}'`).join(', ');
    throw new Error(
      `FakeTimerGate: only one entry can run, but these would: ${ids}. Nothing was saved.`,
    );
  }
  return running[0] ?? null;
}

function withRunning(
  { runningProject, settings }: TimerState,
  running: TimeEntry | null,
): TimerState {
  return {
    running,
    ...(runningProject && runningProject.id === running?.projectId
      ? { runningProject }
      : {}),
    settings,
  };
}
