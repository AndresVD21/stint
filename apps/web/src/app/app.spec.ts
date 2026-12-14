import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App shell', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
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

  it('shows the timer bar', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const timer = (fixture.nativeElement as HTMLElement).querySelector(
      '[aria-label="Timer"]',
    );
    expect(timer?.textContent).toContain('0:00:00');
  });
});
