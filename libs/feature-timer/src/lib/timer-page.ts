import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState, PageTitle } from '@tt/ui';

@Component({
  selector: 'tt-timer-page',
  imports: [EmptyState, PageTitle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 ttPageTitle>Today</h1>
    <tt-empty-state class="mt-6" heading="No time tracked today"
      >Start the timer to begin. Arrives in Phase 2.</tt-empty-state
    >
  `,
})
export class TimerPage {}
