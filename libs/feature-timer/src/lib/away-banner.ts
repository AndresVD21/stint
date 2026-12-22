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
  sleep: 'Asleep',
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
  host: { class: 'block' },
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
      <div role="status">
        @if (shown) {
          <p class="text-body text-pretty text-ink md:text-subhead">
            <span class="font-semibold">{{ stopped() }}</span>
            {{ reason() }}
          </p>
          @if (explanation(); as text) {
            <p class="mt-1 text-footnote text-pretty text-muted">{{ text }}</p>
          }
        }
      </div>
      @if (shown) {
        <div
          class="mt-4 flex flex-wrap gap-2 *:grow md:mt-0 md:shrink-0 md:flex-nowrap md:*:grow-0"
        >
          @for (button of buttons(); track button.choice) {
            <button
              type="button"
              [ttButton]="button.variant"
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

  /** Whole minutes away; `null` until the user is back. */
  private readonly minutes = computed(() => {
    const notice = this.notice();
    return notice?.returnedAt
      ? minutesBetween(notice.stoppedAt, notice.returnedAt)
      : null;
  });

  protected readonly stopped = computed(() => {
    const notice = this.notice();
    if (!notice) {
      return '';
    }
    const time = timeOfDay(notice.stoppedAt, this.timezone());
    const day = earlierDay(notice.stoppedAt, this.timezone(), this.today());
    if (!day) {
      return `Timer stopped at ${time}.`;
    }
    return day === 'yesterday'
      ? `Timer stopped yesterday at ${time}.`
      : `Timer stopped on ${day} at ${time}.`;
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

  protected readonly explanation = computed(() => {
    const minutes = this.minutes();
    return this.asks() && minutes
      ? `Keep going counts the ${minutesText(minutes)}. Resume starts a new entry without it.`
      : null;
  });

  private readonly keep = computed<ChoiceButton[]>(() => {
    const notice = this.notice();
    const until = this.keepableUntil();
    if (!notice || !until) {
      return [];
    }
    const minutes = minutesBetween(notice.stoppedAt, until);
    if (minutes < 1) {
      return [];
    }
    const limited =
      notice.returnedAt !== null &&
      toEpochSeconds(until) < toEpochSeconds(notice.returnedAt);
    return [
      {
        choice: 'keep',
        variant: 'secondary-on-surface',
        label: `Keep the ${limited ? 'first ' : ''}${minutesText(minutes)}`,
      },
    ];
  });

  protected readonly buttons = computed<readonly ChoiceButton[]>(() => {
    const notice = this.notice();
    if (!notice) {
      return [];
    }
    if (this.asks()) {
      const time = timeOfDay(notice.stoppedAt, this.timezone());
      return [
        { choice: 'keepGoing', variant: 'strong', label: 'Keep going' },
        {
          choice: 'resume',
          variant: 'secondary-on-surface',
          label: 'Resume without it',
        },
        { choice: 'dismiss', variant: 'quiet', label: `Stop at ${time}` },
      ];
    }
    const resume: ChoiceButton[] = this.running()
      ? []
      : [{ choice: 'resume', variant: 'strong', label: 'Resume' }];
    return [
      ...resume,
      ...this.keep(),
      { choice: 'dismiss', variant: 'quiet', label: 'Dismiss' },
    ];
  });
}
