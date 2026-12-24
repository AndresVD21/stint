import { computed, Directive, input } from '@angular/core';

/** `signal` is for Start only: never more than one signal fill on screen. */
export type ButtonVariant =
  'signal' | 'strong' | 'secondary' | 'secondary-on-surface' | 'quiet';
/** `half`: two side by side on a phone. `timer`: Start/Stop in the timer bar, icon only on compact screens. `inline`: inside a list row. */
export type ButtonSize = 'regular' | 'half' | 'timer' | 'inline';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded text-center text-body font-medium transition-colors duration-150 enabled:active:translate-y-px disabled:opacity-50 md:text-subhead md:whitespace-nowrap';

const VARIANTS: Record<ButtonVariant, string> = {
  signal:
    'bg-signal text-on-signal enabled:hover:bg-signal-strong enabled:active:bg-signal-strong',
  strong: 'bg-ink text-paper enabled:hover:bg-ink/90',
  secondary: 'border border-line text-ink enabled:hover:bg-surface',
  'secondary-on-surface': 'border border-line text-ink enabled:hover:bg-paper',
  quiet:
    'text-muted underline-offset-4 enabled:hover:text-ink enabled:hover:underline',
};

const SIZES: Record<ButtonSize, string> = {
  regular: 'min-h-11 px-4 py-2 md:h-8 md:min-h-0 md:px-3 md:py-0',
  half: 'min-h-11 px-2 py-2 text-balance md:h-8 md:min-h-0 md:px-3 md:py-0',
  // An icon doesn't need to grow with the text: the cap leaves room for the digits.
  timer: 'size-[min(2.75rem,14vw)] shrink-0 md:h-10 md:w-auto md:px-4',
  inline: 'h-11 px-2 md:h-7',
};

/** Look of every button. Usage: `<button type="button" ttButton="strong">Stop</button>`. */
@Directive({
  selector: 'button[ttButton]',
  host: { '[class]': 'classes()' },
})
export class Button {
  readonly variant = input.required<ButtonVariant>({ alias: 'ttButton' });
  readonly size = input<ButtonSize>('regular');

  protected readonly classes = computed(
    () => `${BASE} ${VARIANTS[this.variant()]} ${SIZES[this.size()]}`,
  );
}
