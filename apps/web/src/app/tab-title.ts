import { computed, effect, inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { PAGE_TITLE } from './page-title';
import { TIMER } from '@tt/data-access';
import { DurationPipe } from '@tt/ui';

/**
 * Keeps the browser tab's title up to date for as long as the app is open:
 * `0:42:07 · Today · Stint` while the timer runs, `Today · Stint` when it doesn't.
 * Has no public members. Injecting it once is enough to start it.
 */
@Injectable({ providedIn: 'root' })
export class TabTitle {
  private readonly browserTitle = inject(Title);
  private pageTitle = inject(PAGE_TITLE);
  private timer = inject(TIMER);
  private durationPipe = new DurationPipe();

  private readonly text = computed(() => {
    const page = this.pageTitle();
    if (!this.timer.running()) return page;
    return `${this.durationPipe.transform(this.timer.elapsed())} · ${page}`;
  });

  constructor() {
    effect(() => this.browserTitle.setTitle(this.text()));
  }
}
