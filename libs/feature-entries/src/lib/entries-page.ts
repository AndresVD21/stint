import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState } from '@tt/ui';

@Component({
  selector: 'tt-entries-page',
  imports: [EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="text-2xl font-semibold tracking-tight">Entries</h1>
    <tt-empty-state class="mt-6" heading="No entries yet"
      >Every tracked block of time shows up here, grouped by day. Arrives in
      Phase 4.</tt-empty-state
    >
  `,
})
export class EntriesPage {}
