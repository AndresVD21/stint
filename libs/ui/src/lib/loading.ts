import { ChangeDetectionStrategy, Component } from '@angular/core';

/** `Loading…`, shown only if loading takes long enough to notice (400 ms). */
@Component({
  selector: 'tt-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block text-subhead text-muted' },
  template: `
    @defer (on timer(400ms)) {
      <p>Loading…</p>
    }
  `,
})
export class Loading {}
