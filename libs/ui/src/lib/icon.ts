import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'clock'
  | 'folder'
  | 'list'
  | 'chart'
  | 'sliders'
  | 'moon'
  | 'play'
  | 'stop'
  | 'chevron'
  | 'check'
  | 'plus';

/**
 * The app's small line-icon set: 24 px grid, 1.75 px round stroke, drawn to
 * match the weight of the text beside it. Decorative only: the control that
 * holds an icon carries the accessible name.
 */
@Component({
  selector: 'tt-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true' },
  template: `
    <svg
      viewBox="0 0 24 24"
      [attr.width]="size()"
      [attr.height]="size()"
      [attr.fill]="filled() ? 'currentColor' : 'none'"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      @switch (name()) {
        @case ('clock') {
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" fill="none" />
        }
        @case ('folder') {
          <path
            d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"
          />
        }
        @case ('list') {
          <path d="M9 6.5h11M9 12h11M9 17.5h11M4 6.5h1M4 12h1M4 17.5h1" />
        }
        @case ('chart') {
          <path d="M4 20h16M7 16.5v-5M12 16.5v-10M17 16.5v-7" />
        }
        @case ('sliders') {
          <path d="M4 7.5h7M15 7.5h5M4 16.5h3M11 16.5h9" />
          <circle cx="13" cy="7.5" r="2" fill="none" />
          <circle cx="9" cy="16.5" r="2" fill="none" />
        }
        @case ('moon') {
          <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />
        }
        @case ('play') {
          <path d="M8 5.5v13l10.5-6.5z" />
        }
        @case ('stop') {
          <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" />
        }
        @case ('chevron') {
          <path d="M7 10l5 5 5-5" />
        }
        @case ('check') {
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        }
        @case ('plus') {
          <path d="M12 5.5v13M5.5 12h13" />
        }
      }
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  /** Edge length in CSS px. */
  readonly size = input(24);
  /** Solid shape instead of outline, for a selected or "on" state. */
  readonly filled = input(false);
}
