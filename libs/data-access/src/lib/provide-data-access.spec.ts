import 'fake-indexeddb/auto'; // first: Dexie looks for IndexedDB when it loads
import { TestBed } from '@angular/core/testing';
import { Dexie } from 'dexie';
import { ACTIVITY_MONITOR } from './activity/activity-monitor';
import { AwayStore } from './activity/away-store';
import { EntriesStore } from './entries/entries-store';
import { ProjectsStore } from './projects/projects-store';
import { provideDataAccess } from './provide-data-access';
import { HintsStore } from './settings/hints-store';
import { SettingsStore } from './settings/settings-store';
import { FakeTimer } from './testing/fake-timer';
import { CLOCK } from './time/clock';
import { TIMER } from './timer/timer';
import { TIMER_GATE } from './timer/timer-gate';
import { TimerRuntime } from './timer/timer-runtime';

describe('provideDataAccess', () => {
  it('starts the runtime with the app and provides everything else', async () => {
    const timer = new FakeTimer();
    TestBed.configureTestingModule({
      providers: [provideDataAccess(), { provide: TIMER, useValue: timer }],
    });
    const gate = TestBed.inject(TIMER_GATE);
    await vi.waitFor(() =>
      expect(timer.calls[0]).toEqual({ method: 'sync', running: null }),
    );
    expect(TestBed.inject(TimerRuntime).ready()).toBe(true);

    const now = TestBed.inject(CLOCK).read();
    await gate.change(() => [
      { id: 'a', start: now, end: null, billable: true, lastActiveAt: now },
    ]);
    await vi.waitFor(() =>
      expect(TestBed.inject(EntriesStore).today()).toHaveLength(1),
    );
    expect(TestBed.inject(ACTIVITY_MONITOR).capability()).toBe('unsupported');
    expect(TestBed.inject(AwayStore).notice()).toBeNull();
    expect(TestBed.inject(ProjectsStore).groups()).toEqual([]);
    TestBed.inject(SettingsStore);
    TestBed.inject(HintsStore);

    TestBed.resetTestingModule();
    await Dexie.delete('stint');
  });
});
