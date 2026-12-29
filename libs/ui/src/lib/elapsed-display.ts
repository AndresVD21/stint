import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DurationPipe } from './duration.pipe';

/**
 * The timer's digits, e.g. `0:42:07`.
 * Usage: `<tt-elapsed-display [seconds]="2527" [running]="true" />`.
 * `seconds` is required, `running` is `false` unless given.
 * Look: docs/design/components.md, "Elapsed display".
 */
@Component({
  selector: 'tt-elapsed-display',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'font-mono tabular-nums whitespace-nowrap text-muted transition-colors duration-150 data-running:text-ink',
    role: 'timer',
    '[attr.data-running]': 'running() ? "" : null',
  },
  imports: [DurationPipe],
  template: `
    <span>
      {{ seconds() | duration }}
    </span>
  `,
})
export class ElapsedDisplay {
  readonly seconds = input.required<number>();
  readonly running = input(false);
}
