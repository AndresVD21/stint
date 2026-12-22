import type { EnvironmentProviders } from '@angular/core';
import { notImplemented } from './internal/not-implemented';

/**
 * Provides `CLOCK`, `TIMER_GATE`, `ACTIVITY_MONITOR` and the repositories, and
 * starts `TimerRuntime` with the app. `TIMER` is not included: `app.config.ts`
 * provides it, because that line changes when exercise E2a is connected.
 */
export function provideDataAccess(): EnvironmentProviders {
  return notImplemented();
}
