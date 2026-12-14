import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState } from '@tt/ui';

@Component({
  selector: 'tt-settings-page',
  imports: [EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="text-2xl font-semibold tracking-tight">Settings</h1>
    <tt-empty-state class="mt-6" heading="No settings yet"
      >Hourly rate, currency, week start, rounding and idle threshold. Arrives
      in Phase 2.</tt-empty-state
    >
  `,
})
export class SettingsPage {}
