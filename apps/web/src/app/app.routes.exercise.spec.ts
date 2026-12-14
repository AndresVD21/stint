// HANDS-ON E0: exercise spec for the lazy /settings route.
// Guide: docs/exercises/E0-duration-pipe-and-settings-route.md
// Run: pnpm exec nx run web:exercise
import { TestBed } from '@angular/core/testing';
import { provideRouter, Route } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from './app.routes';

const MISSING = 'appRoutes has no route with path "settings" yet';

function settingsRoute(): Route | undefined {
  return appRoutes.find((route) => route.path === 'settings');
}

describe('/settings route (E0)', () => {
  it('declares a route with path "settings"', () => {
    expect(settingsRoute(), MISSING).toBeDefined();
  });

  it('is lazy: it uses loadComponent, not component', () => {
    const route = settingsRoute();
    expect(route, MISSING).toBeDefined();
    expect(
      route?.loadComponent,
      'the settings route should have a loadComponent function',
    ).toBeTypeOf('function');
    expect(
      route?.component,
      'an eager `component` would put the page in the main bundle',
    ).toBeUndefined();
  });

  it('sets the page title to "Settings · Time Tracker"', () => {
    const route = settingsRoute();
    expect(route, MISSING).toBeDefined();
    expect(route?.title).toBe('Settings · Time Tracker');
  });

  it('is declared before the "**" wildcard, so the wildcard does not swallow it', () => {
    const settingsIndex = appRoutes.findIndex(
      (route) => route.path === 'settings',
    );
    const wildcardIndex = appRoutes.findIndex((route) => route.path === '**');
    expect(settingsIndex, MISSING).toBeGreaterThanOrEqual(0);
    expect(
      wildcardIndex,
      'the "**" wildcard route should still exist',
    ).toBeGreaterThanOrEqual(0);
    expect(settingsIndex).toBeLessThan(wildcardIndex);
  });

  it('renders the "Settings" heading when navigating to /settings', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(appRoutes)] });
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/settings');

    const heading = (
      harness.routeNativeElement as HTMLElement | null
    )?.querySelector('h1');
    expect(heading?.textContent?.trim()).toBe('Settings');
  });
});
