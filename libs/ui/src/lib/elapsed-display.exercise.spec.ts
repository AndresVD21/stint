// HANDS-ON E2b: the ElapsedDisplay tests for docs/exercises/E2b-tab-title-and-elapsed-display.md.
// Don't change them. Run one criterion: pnpm exec nx run ui:exercise -- -t B3
import { TestBed } from '@angular/core/testing';
import { DurationPipe } from './duration.pipe';
import { ElapsedDisplay } from './elapsed-display';

/** Renders the component with only the inputs given. */
function render(inputs: { seconds?: number; running?: boolean }) {
  const fixture = TestBed.createComponent(ElapsedDisplay);
  const set = (name: string, value: unknown) => {
    fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  return { host, set, text: () => host.textContent?.trim() };
}

describe('ElapsedDisplay (E2b)', () => {
  describe('B3: digits', () => {
    it('B3: shows 2527 seconds as 0:42:07', () => {
      expect(render({ seconds: 2527 }).text()).toBe('0:42:07');
    });

    it.each([0, 59, 3600, 360_000])(
      'B3: shows %d seconds like the duration pipe does',
      (seconds) => {
        expect(render({ seconds }).text()).toBe(
          new DurationPipe().transform(seconds),
        );
      },
    );

    it('B3: updates when seconds changes', () => {
      const { set, text } = render({ seconds: 2527 });
      set('seconds', 2528);
      expect(text()).toBe('0:42:08');
    });

    it('B3: seconds is required', () => {
      expect(
        () => render({}),
        'without seconds the component should fail, not show a made-up time',
      ).toThrow(/NG0950/);
    });
  });

  describe('B4: host element', () => {
    it('B4: has role="timer"', () => {
      expect(render({ seconds: 0 }).host.getAttribute('role')).toBe('timer');
    });

    it.each(['font-mono', 'tabular-nums'])('B4: has the class %s', (name) => {
      expect([...render({ seconds: 0 }).host.classList]).toContain(name);
    });

    it('B4: has data-running while running', () => {
      const { host } = render({ seconds: 5, running: true });
      expect(host.hasAttribute('data-running')).toBe(true);
    });

    it('B4: has no data-running when running is not given', () => {
      const { host } = render({ seconds: 5 });
      expect(
        host.hasAttribute('data-running'),
        `the attribute must be absent, but it is data-running="${host.getAttribute('data-running')}". The style applies whenever it is present, whatever its value`,
      ).toBe(false);
    });

    it('B4: data-running comes and goes with running', () => {
      const { host, set } = render({ seconds: 5, running: true });
      set('running', false);
      expect(
        host.hasAttribute('data-running'),
        `the timer stopped, but the host still has data-running="${host.getAttribute('data-running')}"`,
      ).toBe(false);
      set('running', true);
      expect(host.hasAttribute('data-running')).toBe(true);
    });
  });
});
