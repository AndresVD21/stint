// Public API of @tt/domain. Export only what other projects may use.
// Contracts: docs/phases/phase-1.md. Decisions: docs/adr/.

// Models
export type {
  Cents,
  CurrencyCode,
  IsoUtc,
  LocalDate,
  Seconds,
  TimeZone,
} from './lib/models/primitives';
export { createId } from './lib/models/ids';
export type { EntryId, ProjectId, TaskId } from './lib/models/ids';
export { createProject } from './lib/models/project';
export type {
  CreateContext,
  NewProjectInput,
  Project,
} from './lib/models/project';
export { createTask } from './lib/models/task';
export type { NewTaskInput, Task } from './lib/models/task';
export type {
  IdleStopReason,
  NewEntryInput,
  StopReason,
  TimeEntry,
} from './lib/models/time-entry';
export { defaultSettings } from './lib/models/settings';
export type {
  IdleAction,
  RoundingRule,
  Settings,
  WeekStartsOn,
} from './lib/models/settings';

// Time
export { fromEpochSeconds, toEpochSeconds } from './lib/time/instant';
export {
  addDays,
  dayOfWeek,
  isLocalDate,
  localDateOf,
  startOfLocalDay,
} from './lib/time/local-date';
export { durationOf } from './lib/time/duration';
export { splitByLocalDay } from './lib/time/split-by-local-day';
export type { DaySlice } from './lib/time/split-by-local-day';
export { bucket } from './lib/time/bucket';
export type { Bucket, Granularity } from './lib/time/bucket';

// Ranges
export { customRange, presetRange, rangeBounds } from './lib/ranges/date-range';
export type { DateRange, RangePreset } from './lib/ranges/date-range';

// Billing
export { effectiveRate } from './lib/billing/effective-rate';
export type { EffectiveRate } from './lib/billing/effective-rate';
export { roundDuration } from './lib/billing/round-duration';
export { billableAmount } from './lib/billing/billable-amount';
export type { BillableAmountInput } from './lib/billing/billable-amount';

// Timer
export { startTimer, stopEntry } from './lib/timer/timer';
export type {
  RateSource,
  StartTimerContext,
  StartTimerResult,
} from './lib/timer/timer';

// Idle
export { keepIdleTime, resolveIdle } from './lib/idle/idle';
export type { IdleResolution, IdleSignal } from './lib/idle/idle';
