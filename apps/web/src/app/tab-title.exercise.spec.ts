// HANDS-ON E2b: the TabTitle tests for docs/exercises/E2b-tab-title-and-elapsed-display.md.
// Don't change them. Run one criterion: pnpm exec nx run web:exercise --filter=B1
import { DOCUMENT, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FakeTimer, TIMER } from '@tt/data-access';
import type { TimeEntry } from '@tt/domain';
import { PAGE_TITLE } from './page-title';
import { TabTitle } from './tab-title';

const entry: TimeEntry = {
  id: 'a',
  start: '2026-01-15T09:00:00.000Z',
  end: null,
  billable: true,
};

function setup() {
  const timer = new FakeTimer();
  const pageTitle = signal('Today · Stint');
  TestBed.configureTestingModule({
    providers: [
      { provide: TIMER, useValue: timer },
      { provide: PAGE_TITLE, useValue: pageTitle },
    ],
  });
  const document = TestBed.inject(DOCUMENT);
  document.title = 'not set by TabTitle yet';
  TestBed.inject(TabTitle);

  return {
    timer,
    pageTitle,
    /** What the browser tab shows, once Angular has run the effects that are due. */
    tab(): string {
      TestBed.tick();
      return document.title;
    },
  };
}

describe('TabTitle (E2b)', () => {
  describe('B1: while the timer runs', () => {
    it('B1: shows the time before the page title', () => {
      const { timer, tab } = setup();
      timer.running.set(entry);
      timer.elapsed.set(2527);
      expect(tab()).toBe('0:42:07 · Today · Stint');
    });

    it('B1: follows elapsed', () => {
      const { timer, tab } = setup();
      timer.running.set(entry);
      timer.elapsed.set(2527);
      tab();
      timer.elapsed.set(2528);
      expect(
        tab(),
        'one more second passed, but the title did not change',
      ).toBe('0:42:08 · Today · Stint');
    });

    it('B1: shows the time in the very first second too', () => {
      const { timer, tab } = setup();
      timer.running.set(entry);
      expect(
        tab(),
        'the timer runs, and elapsed is 0: which of the two says whether it runs?',
      ).toBe('0:00:00 · Today · Stint');
    });
  });

  describe('B2: page title', () => {
    it('B2: shows only the page title when nothing runs', () => {
      const { tab } = setup();
      expect(tab()).toBe('Today · Stint');
    });

    it('B2: drops the time when the timer stops', () => {
      const { timer, tab } = setup();
      timer.running.set(entry);
      timer.elapsed.set(2527);
      tab();
      timer.running.set(null);
      timer.elapsed.set(0);
      expect(tab()).toBe('Today · Stint');
    });

    it('B2: follows a page change while stopped', () => {
      const { pageTitle, tab } = setup();
      tab();
      pageTitle.set('Reports · Stint');
      expect(tab()).toBe('Reports · Stint');
    });

    it('B2: follows a page change while running', () => {
      const { timer, pageTitle, tab } = setup();
      timer.running.set(entry);
      timer.elapsed.set(2527);
      tab();
      pageTitle.set('Reports · Stint');
      expect(tab()).toBe('0:42:07 · Reports · Stint');
    });
  });
});
