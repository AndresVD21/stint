import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Quiet placeholder for screens and lists with nothing to show yet. */
@Component({
  selector: 'tt-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block border-t border-line pt-8 pb-10' },
  template: `
    <p class="text-body font-semibold md:text-subhead">{{ heading() }}</p>
    <p
      class="mt-1 max-w-prose text-body text-pretty text-muted md:text-subhead"
    >
      <ng-content />
    </p>
  `,
})
export class EmptyState {
  readonly heading = input.required<string>();
}
