import {
  computed,
  inject,
  Injectable,
  signal,
  type Signal,
} from '@angular/core';
import {
  createId,
  durationOf,
  startTimer,
  stopEntry,
  type NewEntryInput,
  type Seconds,
  type TimeEntry,
} from '@tt/domain';
import type { Timer } from './timer';
import { CLOCK } from '../time/clock';
import { TIMER_GATE, TimerState } from './timer-gate';

/**
 * The app's timer: which entry runs, how long it has run, and the commands
 * that change it. What each member must do is documented on `Timer`.
 */
@Injectable({ providedIn: 'root' })
export class TimerStore implements Timer {
  private readonly _running = signal<TimeEntry | null>(null);
  readonly running: Signal<TimeEntry | null> = this._running.asReadonly();

  readonly elapsed: Signal<Seconds> = computed(() => {
    const current = this.running();
    if (!current) {
      return 0;
    }
    return durationOf(current, this.clock.now());
  });

  private clock = inject(CLOCK);
  private timerGate = inject(TIMER_GATE);

  startNewTimer(state: TimerState, next?: NewEntryInput) {
    const newTimer = startTimer(state.running, next || {}, this.clock.read(), {
      ...state,
      id: createId(),
    });
    if (newTimer.stopped) {
      return [newTimer.started, newTimer.stopped];
    }
    return [newTimer.started];
  }

  async start(next?: NewEntryInput): Promise<void> {
    const timerChange = await this.timerGate.change((state) => {
      return this.startNewTimer(state, next);
    });
    this._running.set(timerChange);
  }

  async stop(): Promise<void> {
    const timerChange = await this.timerGate.change((state) => {
      if (!state.running) {
        return [];
      }
      return [
        stopEntry(state.running, this.clock.read(), 'manual', {
          settings: state.settings,
          project: state.runningProject,
        }),
      ];
    });

    this._running.set(timerChange);
  }

  async switch(next: NewEntryInput): Promise<void> {
    const timerChange = await this.timerGate.change((state) => {
      if (!state.running) {
        return [];
      }
      return this.startNewTimer(state, next);
    });
    this._running.set(timerChange);
  }

  sync(running: TimeEntry | null): void {
    if (!running) {
      this._running.set(null);
      return;
    } else {
      this._running.set(running);
    }
  }
}
