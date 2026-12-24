import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ErrorHandler,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import {
  ACTIVITY_MONITOR,
  SettingsStore,
  TimerRuntime,
  type IdleCapability,
} from '@tt/data-access';
import {
  IDLE_THRESHOLD_MAX_MINUTES,
  IDLE_THRESHOLD_MIN_MINUTES,
  isValidIdleThreshold,
  type IdleAction,
} from '@tt/domain';
import { Button, EmptyState, Loading, PageTitle } from '@tt/ui';

interface DetectionState {
  readonly state: string;
  readonly text: string;
}

const DETECTION: Record<IdleCapability, DetectionState> = {
  granted: {
    state: 'On',
    text: 'Stint can tell when your screen locks or you step away.',
  },
  prompt: {
    state: 'Off',
    text: 'Turn it on to stop the timer when your screen locks or you step away.',
  },
  denied: {
    state: 'Blocked',
    text: "Your browser blocks idle detection for Stint. Allow it in the browser's site settings, then reload.",
  },
  unsupported: {
    state: 'Not available',
    text: 'Chrome and Edge on a computer can tell when your screen locks or you step away. Sleep is detected here too.',
  },
};

const ACTIONS: readonly {
  readonly value: IdleAction;
  readonly label: string;
  readonly description: string;
}[] = [
  {
    value: 'stop',
    label: 'Stop the timer',
    description:
      "Time away isn't counted. You can add it back when you return.",
  },
  {
    value: 'ask',
    label: 'Ask me',
    description:
      'The timer still stops. When you return, you choose if the time away counts.',
  },
];

/** Everything is saved as soon as it changes. Copy: docs/design/components.md, section 10. */
@Component({
  selector: 'tt-settings-page',
  imports: [Button, EmptyState, Loading, PageTitle],
  templateUrl: './settings-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  private readonly store = inject(SettingsStore);
  private readonly monitor = inject(ACTIVITY_MONITOR);
  private readonly errorHandler = inject(ErrorHandler);

  protected readonly settings = this.store.settings;
  protected readonly storageError = inject(TimerRuntime).storageError;
  protected readonly actions = ACTIONS;
  protected readonly capability = this.monitor.capability;
  protected readonly detection = computed(() => DETECTION[this.capability()]);
  protected readonly min = IDLE_THRESHOLD_MIN_MINUTES;
  protected readonly max = IDLE_THRESHOLD_MAX_MINUTES;

  private readonly savedMinutes = computed(
    () => this.settings()?.idleThresholdMinutes,
  );
  /** What is in the field; goes back to the saved value when that changes. */
  protected readonly minutes = linkedSignal(() =>
    String(this.savedMinutes() ?? ''),
  );
  private readonly minutesProblem = signal<'invalid' | 'failed' | null>(null);
  protected readonly minutesError = computed(() => {
    const problem = this.minutesProblem();
    if (!problem) {
      return null;
    }
    const start =
      problem === 'invalid'
        ? `Enter a whole number from ${this.min} to ${this.max}.`
        : "Couldn't save.";
    return `${start} Still using ${this.savedMinutes()} minutes.`;
  });
  protected readonly actionFailed = signal(false);

  protected onMinutesInput(text: string): void {
    this.minutes.set(text);
    if (parseMinutes(text) !== null) {
      this.minutesProblem.set(null);
    }
  }

  protected async saveMinutes(): Promise<void> {
    const minutes = parseMinutes(this.minutes());
    if (minutes === null) {
      this.minutesProblem.set('invalid');
      return;
    }
    this.minutes.set(String(minutes));
    if (minutes === this.savedMinutes()) {
      return;
    }
    try {
      await this.store.updateIdle({ idleThresholdMinutes: minutes });
      this.minutesProblem.set(null);
    } catch (error) {
      this.minutesProblem.set('failed');
      this.errorHandler.handleError(error);
    }
  }

  protected async saveAction(
    action: IdleAction,
    group: HTMLElement,
  ): Promise<void> {
    try {
      await this.store.updateIdle({ idleAction: action });
      this.actionFailed.set(false);
    } catch (error) {
      this.actionFailed.set(true);
      this.errorHandler.handleError(error);
      // The setting didn't change, so Angular won't move the radio back by itself.
      for (const radio of group.querySelectorAll('input')) {
        radio.checked = radio.value === this.settings()?.idleAction;
      }
    }
  }

  /** The browser asks only if nothing comes between the click and this call. */
  protected enableIdleDetection(): void {
    this.monitor
      .requestPermission()
      .catch((error: unknown) => this.errorHandler.handleError(error));
  }
}

/** `null` if the text isn't a threshold that can be saved. */
function parseMinutes(text: string): number | null {
  const minutes = /^\d+$/.test(text.trim()) ? Number(text) : Number.NaN;
  return isValidIdleThreshold(minutes) ? minutes : null;
}
