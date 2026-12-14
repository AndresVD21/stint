import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState } from '@tt/ui';

@Component({
  selector: 'tt-reports-page',
  imports: [EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="text-2xl font-semibold tracking-tight">Reports</h1>
    <tt-empty-state class="mt-6" heading="Nothing to report yet"
      >Totals by day, week, month or any range, and what to bill. Arrives in
      Phase 5.</tt-empty-state
    >
  `,
})
export class ReportsPage {}
