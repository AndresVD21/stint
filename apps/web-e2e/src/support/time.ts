import { expect } from '@playwright/test';

/** The day most tests happen on. The browser runs in Europe/Berlin (UTC+1 on this date). */
export const TODAY = '2026-03-10';
export const YESTERDAY = '2026-03-09';

/** UTC ISO string for a time of day in Berlin: `at('14:32')`, `at('23:30', YESTERDAY)`. */
export function at(time: string, day = TODAY): string {
  const withSeconds = time.length === 5 ? `${time}:00` : time;
  return new Date(`${day}T${withSeconds}+01:00`).toISOString();
}

export const minutes = (count: number) => count * 60_000;

/**
 * The clock keeps running between two steps of a test, so a moment "now" is
 * known to some seconds only. Everything the tests tell apart is minutes apart.
 */
const TOLERANCE_SECONDS = 30;

export function expectAround(
  actual: string | null | undefined,
  expected: string,
): void {
  const seconds = (Date.parse(String(actual)) - Date.parse(expected)) / 1000;
  expect(
    Math.abs(seconds),
    `${actual} should be about ${expected}`,
  ).toBeLessThanOrEqual(TOLERANCE_SECONDS);
}

/** Seconds in `1:02:03`. */
export function secondsOf(duration: string): number {
  const [hours, mins, secs] = duration.trim().split(':').map(Number);
  return hours * 3600 + mins * 60 + secs;
}
