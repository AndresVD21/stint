import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SystemClock } from './system-clock';

describe('SystemClock', () => {
  let visibility: DocumentVisibilityState;

  function setVisibility(state: DocumentVisibilityState): void {
    visibility = state;
    TestBed.inject(DOCUMENT).dispatchEvent(new Event('visibilitychange'));
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-01-15T09:00:00.400Z') });
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(
      () => visibility,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('read() is the exact time; now() waits for a tick', () => {
    const clock = TestBed.inject(SystemClock);
    vi.advanceTimersByTime(5000);
    expect(clock.read()).toBe('2026-01-15T09:00:05.400Z');
    expect(clock.now()).toBe('2026-01-15T09:00:00.400Z');
  });

  it('ticks at once and then at the start of every second while ticking', () => {
    const clock = TestBed.inject(SystemClock);
    vi.advanceTimersByTime(5000);
    clock.setTicking(true);
    expect(clock.now()).toBe('2026-01-15T09:00:05.400Z');
    vi.advanceTimersByTime(600);
    expect(clock.now()).toBe('2026-01-15T09:00:06.000Z');
    vi.advanceTimersByTime(1000);
    expect(clock.now()).toBe('2026-01-15T09:00:07.000Z');
  });

  it('ticks once a minute while nothing runs', () => {
    const clock = TestBed.inject(SystemClock);
    vi.advanceTimersByTime(59_600);
    expect(clock.now()).toBe('2026-01-15T09:01:00.000Z');
    clock.setTicking(true);
    clock.setTicking(false);
    vi.advanceTimersByTime(59_000);
    expect(clock.now()).toBe('2026-01-15T09:01:00.000Z');
    vi.advanceTimersByTime(1000);
    expect(clock.now()).toBe('2026-01-15T09:02:00.000Z');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('ticks when the page becomes visible, not when it is hidden', () => {
    const clock = TestBed.inject(SystemClock);
    vi.advanceTimersByTime(1000);
    setVisibility('hidden');
    expect(clock.now()).toBe('2026-01-15T09:00:00.400Z');
    setVisibility('visible');
    expect(clock.now()).toBe('2026-01-15T09:00:01.400Z');
  });

  it('keeps one timer when the page becomes visible while ticking', () => {
    TestBed.inject(SystemClock).setTicking(true);
    setVisibility('visible');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('stops everything when the injector is destroyed', () => {
    const clock = TestBed.inject(SystemClock);
    clock.setTicking(true);
    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
    vi.setSystemTime(new Date('2026-01-15T10:00:00.000Z'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(clock.now()).toBe('2026-01-15T09:00:00.400Z');
  });
});
