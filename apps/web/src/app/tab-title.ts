// HANDS-ON E2b
// Guide: docs/exercises/E2b-tab-title-and-elapsed-display.md
import { Injectable } from '@angular/core';

/**
 * Keeps the browser tab's title up to date for as long as the app is open:
 * `0:42:07 · Today · Stint` while the timer runs, `Today · Stint` when it doesn't.
 * Has no public members. Injecting it once is enough to start it.
 */
@Injectable({ providedIn: 'root' })
export class TabTitle {
  constructor() {
    // HANDS-ON E2b
    throw new Error('HANDS-ON E2b: not implemented yet (TabTitle)');
  }
}
