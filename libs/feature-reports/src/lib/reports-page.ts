import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState, PageTitle } from '@tt/ui';

@Component({
  selector: 'tt-reports-page',
  imports: [EmptyState, PageTitle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 ttPageTitle>Reports</h1>
    <tt-empty-state class="mt-6" heading="Nothing to report yet"
      >Totals by day, week, month or any range, and what to bill. Arrives in
      Phase 5.</tt-empty-state
    >
  `,
})
export class ReportsPage {}
