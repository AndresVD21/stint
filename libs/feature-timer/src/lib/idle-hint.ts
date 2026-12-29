import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type { HintId } from '@tt/data-access';
import { Button } from '@tt/ui';

/** One quiet row about idle detection. Copy: docs/design/components.md, section 9. */
@Component({
  selector: 'tt-idle-hint',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  template: `
    <section
      aria-label="Idle detection"
      class="border-y border-line py-3 md:flex md:items-center md:justify-between md:gap-6"
    >
      <p class="text-subhead text-pretty text-ink">
        @if (hint() === 'idle-prompt') {
          Stint can stop the timer when your screen locks or you step away.
        } @else {
          This browser can't tell when your screen locks or you step away.
          Chrome and Edge on a computer can. Sleep is detected here too.
        }
      </p>
      <div
        class="mt-2 flex flex-wrap gap-2 @max-2xs:flex-col @max-2xs:items-start md:mt-0 md:shrink-0 md:flex-nowrap"
      >
        @if (hint() === 'idle-prompt') {
          <button type="button" ttButton="secondary" (click)="enabled.emit()">
            Enable idle detection
          </button>
        }
        <button
          type="button"
          ttButton="quiet"
          [class]="hint() === 'idle-prompt' ? '@max-2xs:-ml-4' : 'max-md:-ml-4'"
          (click)="dismissed.emit()"
        >
          Dismiss
        </button>
      </div>
    </section>
  `,
})
export class IdleHint {
  readonly hint = input.required<HintId>();

  /** Emitted inside the click, as the permission question needs. */
  readonly enabled = output<void>();
  readonly dismissed = output<void>();
}
