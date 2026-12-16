import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState, PageTitle } from '@tt/ui';

@Component({
  selector: 'tt-settings-page',
  imports: [EmptyState, PageTitle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 ttPageTitle>Settings</h1>
    <tt-empty-state class="mt-6" heading="No settings yet"
      >Hourly rate, currency, week start, rounding and idle threshold. Arrives
      in Phase 2.</tt-empty-state
    >
  `,
})
export class SettingsPage {}
