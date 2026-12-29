import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FakeData } from '@tt/feature-timer';
import { App } from './app';
import { providePageTitle } from './title-strategy';

describe('App shell', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        providePageTitle(),
        // Includes TIMER, as a FakeTimer.
        new FakeData().providers,
      ],
    }).compileComponents();
  });

  it('renders the main navigation', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const links = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll('nav a'),
    ].map((a) => a.textContent?.trim());
    expect(links).toEqual([
      'Today',
      'Projects',
      'Entries',
      'Reports',
      'Settings',
    ]);
  });

  it('names the icon-only theme button and reports its state', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'header button',
    );
    expect(button?.textContent?.trim()).toBe('Dark mode');
    expect(button?.getAttribute('aria-pressed')).toMatch(/^(true|false)$/);
  });

  it('shows the timer bar', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const timer = (fixture.nativeElement as HTMLElement).querySelector(
      '[aria-label="Timer"]',
    );
    expect(timer?.textContent).toContain('0:00:00');
  });
});
