import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Quiet placeholder for screens and lists with nothing to show yet. */
@Component({
  selector: 'tt-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block border-t border-line py-10' },
  template: `
    <p class="text-sm font-medium">{{ heading() }}</p>
    <p class="mt-1 max-w-prose text-sm text-muted"><ng-content /></p>
  `,
})
export class EmptyState {
  readonly heading = input.required<string>();
}
