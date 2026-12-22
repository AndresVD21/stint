import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { AwayNotice } from '@tt/data-access';
import {
  toEpochSeconds,
  type IdleStopReason,
  type IsoUtc,
  type LocalDate,
  type Task,
  type TimeZone,
} from '@tt/domain';
import { Button, type ButtonVariant } from '@tt/ui';
import { earlierDay, minutesBetween, minutesText, timeOfDay } from './format';

export type AwayChoice = 'resume' | 'keep' | 'keepGoing' | 'dismiss';

interface ChoiceButton {
  readonly choice: AwayChoice;
  readonly variant: ButtonVariant;
  readonly label: string;
}

const REASONS: Record<IdleStopReason, string> = {
  locked: 'Screen locked',
  idle: 'No activity',
  sleep: 'Computer asleep',
  closed: 'Stint was closed',
};

/**
 * Says why the timer stopped and offers what to do with the time away.
 * Stays on the page without a notice, so that a new one is announced.
 * Copy and variants: docs/design/components.md, section 8.
 */
@Component({
  selector: 'tt-away-banner',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  template: `
    @let shown = notice();
    <section
      [attr.aria-label]="shown ? 'You were away' : null"
      [class]="
        shown
          ? 'mt-6 rounded border border-line bg-surface p-4 md:flex md:items-center md:justify-between md:gap-6'
          : ''
      "
    >
      <div role="status" class="min-w-0">
        @if (shown) {
          <p class="text-body text-pretty text-ink md:text-subhead">
            <span class="font-semibold">
              @if (task(); as task) {
                <span
                  class="inline-block max-w-full truncate align-bottom @max-2xs:inline @max-2xs:wrap-break-word @max-2xs:whitespace-normal md:max-w-72"
                  >{{ task.name }}</span
                >
              } @else {
                Timer
              }
              {{ stopped() }}
            </span>
            {{ reason() }}
          </p>
          @if (explanation(); as text) {
            <p class="mt-1 text-footnote text-pretty text-muted">{{ text }}</p>
          }
        }
      </div>
      @if (shown) {
        <div
          class="mt-4 gap-2 @max-2xs:flex @max-2xs:flex-col @max-2xs:items-stretch md:my-0 md:flex md:shrink-0"
          [class]="
            buttons().length > 2
              ? 'grid grid-cols-2 max-md:-mb-2'
              : 'flex flex-wrap'
          "
        >
          @for (button of buttons(); track button.choice) {
            <button
              type="button"
              [ttButton]="button.variant"
              [size]="
                buttons().length > 2 && button.variant !== 'quiet'
                  ? 'half'
                  : 'regular'
              "
              [class]="
                button.variant !== 'quiet'
                  ? ''
                  : buttons().length === 2
                    ? '@max-2xs:-ml-4 @max-2xs:self-start'
                    : 'max-md:-ml-4 max-md:justify-self-start @max-2xs:self-start'
              "
              [disabled]="saving()"
              (click)="chosen.emit(button.choice)"
            >
              {{ button.label }}
            </button>
          }
        </div>
      }
    </section>
  `,
})
export class AwayBanner {
  readonly notice = input.required<AwayNotice | null>();
  /** What the stopped entry was about; `null` if it has no task. */
  readonly task = input.required<Task | null>();
  readonly keepableUntil = input.required<IsoUtc | null>();
  /** Keep going would run the entry again. Otherwise `ask` offers what `stop` does. */
  readonly canKeepGoing = input.required<boolean>();
  /** Another entry runs: only Keep and Dismiss make sense. */
  readonly running = input.required<boolean>();
  readonly timezone = input.required<TimeZone>();
  readonly today = input.required<LocalDate>();
  readonly saving = input(false);

  readonly chosen = output<AwayChoice>();

  private readonly asks = computed(
    () =>
      this.notice()?.action === 'ask' && this.canKeepGoing() && !this.running(),
  );

  /** When the timer stopped, such as `14:32`. */
  private readonly time = computed(() => {
    const notice = this.notice();
    return notice ? timeOfDay(notice.stoppedAt, this.timezone()) : '';
  });
  /** The day it stopped, unless that is today. */
  private readonly earlierDay = computed(() => {
    const notice = this.notice();
    return notice
      ? earlierDay(notice.stoppedAt, this.timezone(), this.today())
      : null;
  });

  /** Whole minutes away; `null` until the user is back. */
  private readonly minutes = computed(() => {
    const notice = this.notice();
    return notice?.returnedAt
      ? minutesBetween(notice.stoppedAt, notice.returnedAt)
      : null;
  });

  /** Follows the task's name, or `Timer`. */
  protected readonly stopped = computed(() => {
    const day = this.earlierDay();
    if (!day) {
      return `stopped at ${this.time()}.`;
    }
    return day === 'yesterday'
      ? `stopped yesterday at ${this.time()}.`
      : `stopped on ${day} at ${this.time()}.`;
  });

  protected readonly reason = computed(() => {
    const notice = this.notice();
    if (!notice) {
      return '';
    }
    const minutes = this.minutes();
    const reason = REASONS[notice.reason];
    if (minutes === null) {
      return `${reason}.`;
    }
    return `${reason} for ${minutes < 1 ? 'less than 1 min' : minutesText(minutes)}.`;
  });

  /** What Keep would add, such as `47 min` or `first 12 min`; `null` hides Keep. */
  private readonly keepable = computed(() => {
    const notice = this.notice();
    const until = this.keepableUntil();
    if (!notice || !until || this.asks()) {
      return null;
    }
    const minutes = minutesBetween(notice.stoppedAt, until);
    if (minutes < 1) {
      return null;
    }
    const limited =
      notice.returnedAt !== null &&
      toEpochSeconds(until) < toEpochSeconds(notice.returnedAt);
    return `${limited ? 'first ' : ''}${minutesText(minutes)}`;
  });

  protected readonly explanation = computed(() => {
    if (this.asks()) {
      // No length: the entry runs on, so the time counted grows until the press.
      const day = this.earlierDay();
      const since = day ? `${day} at ${this.time()}` : this.time();
      return `Keep going counts everything since ${since}. Resume starts a new entry without it.`;
    }
    const keepable = this.keepable();
    return keepable && `Keep adds the ${keepable} to that entry.`;
  });

  protected readonly buttons = computed<readonly ChoiceButton[]>(() => {
    const notice = this.notice();
    if (!notice) {
      return [];
    }
    if (this.asks()) {
      return [
        { choice: 'keepGoing', variant: 'strong', label: 'Keep going' },
        {
          choice: 'resume',
          variant: 'secondary-on-surface',
          label: 'Resume without it',
        },
        {
          choice: 'dismiss',
          variant: 'quiet',
          label: `Stop at ${this.time()}`,
        },
      ];
    }
    const resume: ChoiceButton[] = this.running()
      ? []
      : [{ choice: 'resume', variant: 'strong', label: 'Resume' }];
    const keepable = this.keepable();
    const keep: ChoiceButton[] = keepable
      ? [
          {
            choice: 'keep',
            variant: 'secondary-on-surface',
            label: `Keep the ${keepable}`,
          },
        ]
      : [];
    return [
      ...resume,
      ...keep,
      { choice: 'dismiss', variant: 'quiet', label: 'Dismiss' },
    ];
  });
}
