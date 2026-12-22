// Public API of @tt/data-access. Export only what other projects may use.
// Contracts: docs/phases/phase-2.md.

export { provideDataAccess } from './lib/provide-data-access';

// Time
export { CLOCK } from './lib/time/clock';
export type { Clock } from './lib/time/clock';

// Timer
export { TIMER } from './lib/timer/timer';
export type { Timer } from './lib/timer/timer';
export { TIMER_GATE } from './lib/timer/timer-gate';
export type { TimerGate, TimerState } from './lib/timer/timer-gate';
export { PendingTimer } from './lib/timer/pending-timer';
export { TimerStore } from './lib/timer/timer-store';
export { TimerRuntime } from './lib/timer/timer-runtime';

// Activity
export { ACTIVITY_MONITOR } from './lib/activity/activity-monitor';
export type {
  ActivityEvent,
  ActivityMonitor,
  IdleCapability,
} from './lib/activity/activity-monitor';
export { AwayStore } from './lib/activity/away-store';
export type { AwayNotice } from './lib/activity/away-store';

// Stores
export { EntriesStore } from './lib/entries/entries-store';
export type { TodayRow } from './lib/entries/entries-store';
export { ProjectsStore } from './lib/projects/projects-store';
export type { TaskGroup } from './lib/projects/projects-store';
export { SettingsStore } from './lib/settings/settings-store';
export { HintsStore } from './lib/settings/hints-store';
export type { HintId } from './lib/settings/hints-store';

// Fakes for tests. Plain classes without Vitest imports; unused in the app, so builds drop them.
export { FakeActivityMonitor } from './lib/testing/fake-activity-monitor';
export { FakeClock } from './lib/testing/fake-clock';
export { FakeTimer } from './lib/testing/fake-timer';
export type { FakeTimerCall } from './lib/testing/fake-timer';
export { FakeTimerGate } from './lib/testing/fake-timer-gate';
