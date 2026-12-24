import {
  DestroyRef,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
  type EnvironmentProviders,
} from '@angular/core';
import { ACTIVITY_MONITOR } from './activity/activity-monitor';
import { BrowserActivityMonitor } from './activity/browser-activity-monitor';
import { DATABASE } from './storage/database';
import { DexieDatabase } from './storage/dexie-database';
import { CLOCK } from './time/clock';
import { SystemClock, TICKER } from './time/system-clock';
import { DatabaseTimerGate } from './timer/database-timer-gate';
import { TIMER_GATE } from './timer/timer-gate';
import { TimerRuntime } from './timer/timer-runtime';

/**
 * Provides `CLOCK`, `TIMER_GATE`, `ACTIVITY_MONITOR` and the repositories, and
 * starts `TimerRuntime` with the app. `TIMER` is not included: `app.config.ts`
 * provides it, because that line changes when exercise E2a is connected.
 */
export function provideDataAccess(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: CLOCK, useExisting: SystemClock },
    { provide: TICKER, useExisting: SystemClock },
    { provide: DATABASE, useFactory: openDatabase },
    { provide: TIMER_GATE, useClass: DatabaseTimerGate },
    { provide: ACTIVITY_MONITOR, useClass: BrowserActivityMonitor },
    // Doesn't wait for storage: the app renders while `ready` is still false.
    provideAppInitializer(() => {
      inject(TimerRuntime);
    }),
  ]);
}

function openDatabase(): DexieDatabase {
  const database = new DexieDatabase();
  inject(DestroyRef).onDestroy(() => database.close());
  return database;
}
