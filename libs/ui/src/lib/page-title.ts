import { Directive } from '@angular/core';

/**
 * A screen's title. Large and bold on compact screens, one step smaller on
 * wide ones, where the timer digits stay the largest thing on screen.
 * Usage: `<h1 ttPageTitle>Projects</h1>`.
 */
@Directive({
  selector: 'h1[ttPageTitle]',
  host: {
    class:
      'text-large-title font-bold tracking-tight text-balance md:text-title md:font-semibold',
  },
})
export class PageTitle {}
