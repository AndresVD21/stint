import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState, PageTitle } from '@tt/ui';

@Component({
  selector: 'tt-entries-page',
  imports: [EmptyState, PageTitle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 ttPageTitle>Entries</h1>
    <tt-empty-state class="mt-6" heading="No entries yet"
      >Every tracked block of time shows up here, grouped by day. Arrives in
      Phase 4.</tt-empty-state
    >
  `,
})
export class EntriesPage {}
