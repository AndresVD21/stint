// HANDS-ON E2b
// Guide: docs/exercises/E2b-tab-title-and-elapsed-display.md
import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The timer's digits, e.g. `0:42:07`.
 * Usage: `<tt-elapsed-display [seconds]="2527" [running]="true" />`.
 * `seconds` is required, `running` is `false` unless given.
 * Look: docs/design/components.md, "Elapsed display".
 */
@Component({
  selector: 'tt-elapsed-display',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // HANDS-ON E2b
  template: '',
})
export class ElapsedDisplay {
  constructor() {
    // HANDS-ON E2b: delete this constructor when you start.
    throw new Error('HANDS-ON E2b: not implemented yet (ElapsedDisplay)');
  }
}
