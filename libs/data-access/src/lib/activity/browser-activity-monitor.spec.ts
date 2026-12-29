import { TestBed } from '@angular/core/testing';
import type { Subscription } from 'rxjs';
import { CLOCK } from '../time/clock';
import { SystemClock } from '../time/system-clock';
import type { ActivityEvent } from './activity-monitor';
import { BrowserActivityMonitor } from './browser-activity-monitor';

const START = '2026-01-15T14:00:00.000Z';
/** The time `seconds` after the start. */
const after = (seconds: number) =>
  new Date(Date.parse(START) + seconds * 1000).toISOString();

class FakeIdleDetector extends EventTarget {
  static instances: FakeIdleDetector[] = [];
  static initial: Pick<FakeIdleDetector, 'userState' | 'screenState'>;
  static requestPermission = vi.fn<() => Promise<PermissionState>>();

  userState: 'active' | 'idle' | null = null;
  screenState: 'locked' | 'unlocked' | null = null;
  threshold = 0;
  signal: AbortSignal | undefined;

  constructor() {
    super();
    FakeIdleDetector.instances.push(this);
  }

  async start(options: { threshold: number; signal: AbortSignal }) {
    this.threshold = options.threshold;
    this.signal = options.signal;
    Object.assign(this, FakeIdleDetector.initial);
  }

  change(
    userState: 'active' | 'idle',
    screenState: 'locked' | 'unlocked',
  ): void {
    Object.assign(this, { userState, screenState });
    this.dispatchEvent(new Event('change'));
  }
}

describe('BrowserActivityMonitor', () => {
  let permission: EventTarget & { state: PermissionState };
  let events: ActivityEvent[];
  let subscription: Subscription | undefined;

  const flush = () => vi.advanceTimersByTimeAsync(0);
  const types = () => events.map((event) => event.type);
  /** The computer sleeps: time passes and no timer runs. */
  const sleepFor = (seconds: number) =>
    vi.setSystemTime(Date.now() + seconds * 1000);

  function create(detector: 'with detector' | 'without detector') {
    if (detector === 'with detector') {
      vi.stubGlobal('IdleDetector', FakeIdleDetector);
    }
    TestBed.configureTestingModule({
      providers: [
        BrowserActivityMonitor,
        { provide: CLOCK, useExisting: SystemClock },
      ],
    });
    return TestBed.inject(BrowserActivityMonitor);
  }

  function watch(monitor: BrowserActivityMonitor, minutes = 10): void {
    subscription = monitor.watch(minutes).subscribe((event) => {
      events.push(event);
    });
  }

  async function watchGranted(): Promise<FakeIdleDetector> {
    permission.state = 'granted';
    const monitor = create('with detector');
    await flush();
    watch(monitor);
    await flush();
    return FakeIdleDetector.instances[0];
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(START) });
    events = [];
    permission = Object.assign(new EventTarget(), {
      state: 'prompt' as PermissionState,
    });
    FakeIdleDetector.instances = [];
    FakeIdleDetector.initial = {
      userState: 'active',
      screenState: 'unlocked',
    };
    FakeIdleDetector.requestPermission.mockReset();
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: vi.fn(async () => permission) },
    });
  });

  afterEach(() => {
    subscription?.unsubscribe();
    subscription = undefined;
    Reflect.deleteProperty(navigator, 'permissions');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('permission', () => {
    it('M7: is unsupported without IdleDetector, and nothing throws', async () => {
      const monitor = create('without detector');
      watch(monitor);
      await monitor.requestPermission();
      expect(monitor.capability()).toBe('unsupported');
      expect(navigator.permissions.query).not.toHaveBeenCalled();
    });

    it('M7: reads the state without asking, and follows changes', async () => {
      permission.state = 'denied';
      const monitor = create('with detector');
      expect(monitor.capability()).toBe('prompt');
      await flush();
      expect(monitor.capability()).toBe('denied');
      permission.state = 'granted';
      permission.dispatchEvent(new Event('change'));
      expect(monitor.capability()).toBe('granted');
      expect(FakeIdleDetector.requestPermission).not.toHaveBeenCalled();
    });

    it('stays at prompt when the state cannot be read', async () => {
      vi.mocked(navigator.permissions.query).mockRejectedValue(new TypeError());
      const monitor = create('with detector');
      await flush();
      expect(monitor.capability()).toBe('prompt');
    });

    it('asks synchronously, and then starts the detector for a current watcher', async () => {
      const monitor = create('with detector');
      watch(monitor);
      await flush();
      expect(FakeIdleDetector.instances).toHaveLength(0);

      FakeIdleDetector.requestPermission.mockResolvedValue('granted');
      const asked = monitor.requestPermission();
      expect(FakeIdleDetector.requestPermission).toHaveBeenCalledTimes(1);
      await asked;
      expect(monitor.capability()).toBe('granted');
      expect(FakeIdleDetector.instances).toHaveLength(1);
    });
  });

  describe('heartbeat', () => {
    it('sends alive every 30 s and nothing else', () => {
      watch(create('without detector'));
      vi.advanceTimersByTime(90_000);
      expect(events).toEqual(
        [30, 60, 90].map((seconds) => ({ type: 'alive', at: after(seconds) })),
      );
    });

    it('M1: ticks 60 s apart are not sleep', () => {
      watch(create('without detector'), 2);
      for (let minute = 0; minute < 30; minute++) {
        sleepFor(59);
        vi.advanceTimersByTime(1000);
      }
      expect(types()).toEqual(Array(30).fill('alive'));
    });

    it('M2: reports a gap once, before the heartbeat', () => {
      watch(create('without detector'));
      vi.advanceTimersByTime(5000);
      sleepFor(47 * 60);
      vi.advanceTimersByTime(2000);
      const now = after(5 + 47 * 60 + 1);
      expect(events).toEqual([
        {
          type: 'away',
          signal: { type: 'sleep', lastTickAt: after(5) },
          at: now,
        },
        { type: 'alive', at: now },
      ]);
    });

    it.each(['pointerdown', 'keydown', 'click'])(
      'reports the gap before a %s, which is then the return',
      (type) => {
        watch(create('without detector'));
        window.dispatchEvent(new Event(type));
        events = [];
        sleepFor(47 * 60);
        document.body.dispatchEvent(new Event(type, { bubbles: true }));
        expect(types()).toEqual(['away', 'alive', 'returned']);
        vi.advanceTimersByTime(1000);
        expect(types()).toHaveLength(3);
      },
    );

    it.each([
      ['focus', () => window.dispatchEvent(new Event('focus'))],
      [
        'visibilitychange',
        () => document.dispatchEvent(new Event('visibilitychange')),
      ],
    ])('reports the gap on %s', (_, dispatch) => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
      watch(create('without detector'));
      sleepFor(47 * 60);
      dispatch();
      expect(types()).toEqual(['away']);
    });

    it('runs before a handler that stops the event', () => {
      const stop = (event: Event) => event.stopImmediatePropagation();
      document.addEventListener('keydown', stop, { capture: true });
      watch(create('without detector'));
      document.body.dispatchEvent(new Event('keydown', { bubbles: true }));
      document.removeEventListener('keydown', stop, { capture: true });
      expect(types()).toEqual(['alive', 'returned']);
    });

    it('sends activity at most every 10 s', () => {
      watch(create('without detector'));
      for (let second = 0; second < 20; second++) {
        window.dispatchEvent(new Event('keydown'));
        vi.advanceTimersByTime(1000);
      }
      expect(types()).toEqual(['alive', 'returned', 'alive', 'returned']);
    });

    it('sends alive when the page is hidden or closed', () => {
      const visibility = vi
        .spyOn(document, 'visibilityState', 'get')
        .mockReturnValue('hidden');
      watch(create('without detector'));
      document.dispatchEvent(new Event('visibilitychange'));
      visibility.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('pagehide'));
      expect(types()).toEqual(['alive', 'alive']);
    });

    it('only starts over when the clock moves backwards', () => {
      watch(create('without detector'));
      sleepFor(-3600);
      vi.advanceTimersByTime(30_000);
      expect(events).toEqual([]);
      vi.advanceTimersByTime(1000);
      expect(types()).toEqual(['alive']);
    });

    it('removes every timer and listener on unsubscribe', () => {
      const monitor = create('without detector');
      const before = vi.getTimerCount(); // the clock's own
      watch(monitor);
      subscription?.unsubscribe();
      expect(vi.getTimerCount()).toBe(before);
      for (const type of ['pointerdown', 'keydown', 'click', 'pagehide']) {
        window.dispatchEvent(new Event(type));
      }
      expect(events).toEqual([]);
    });
  });

  describe('detector', () => {
    it('runs only when granted, with the threshold in milliseconds', async () => {
      watch(create('with detector'));
      await flush();
      expect(FakeIdleDetector.instances).toHaveLength(0);
      permission.state = 'granted';
      permission.dispatchEvent(new Event('change'));
      expect(FakeIdleDetector.instances[0].threshold).toBe(600_000);
    });

    it('M5: reports idle, locked and the return', async () => {
      const detector = await watchGranted();
      expect(events).toEqual([]); // "active" at the start is no return
      detector.change('active', 'locked');
      detector.change('idle', 'locked');
      detector.change('idle', 'unlocked');
      detector.change('active', 'unlocked');
      expect(events).toEqual([
        {
          type: 'away',
          signal: { type: 'locked', userIdle: false },
          at: START,
        },
        { type: 'away', signal: { type: 'locked', userIdle: true }, at: START },
        { type: 'away', signal: { type: 'idle' }, at: START },
        { type: 'returned', at: START },
      ]);
    });

    it.each([
      ['idle', 'unlocked', { type: 'idle' }],
      ['active', 'locked', { type: 'locked', userIdle: false }],
    ] as const)(
      'reports %s and %s when it starts like that',
      async (userState, screenState, signal) => {
        FakeIdleDetector.initial = { userState, screenState };
        await watchGranted();
        expect(events).toEqual([{ type: 'away', signal, at: START }]);
      },
    );

    it('M3: reports the gap before a locked event', async () => {
      const detector = await watchGranted();
      sleepFor(47 * 60);
      detector.change('active', 'locked');
      expect(events).toEqual([
        {
          type: 'away',
          signal: { type: 'sleep', lastTickAt: START },
          at: after(47 * 60),
        },
        {
          type: 'away',
          signal: { type: 'locked', userIdle: false },
          at: after(47 * 60),
        },
      ]);
    });

    it('M8: each subscription has its own detector, stopped on unsubscribe', async () => {
      const first = await watchGranted();
      subscription?.unsubscribe();
      expect(first.signal?.aborted).toBe(true);
      first.change('idle', 'unlocked');
      expect(events).toEqual([]);

      watch(TestBed.inject(BrowserActivityMonitor), 5);
      expect(FakeIdleDetector.instances[1].threshold).toBe(300_000);
    });

    it('stops when the permission is withdrawn; the heartbeat goes on', async () => {
      const detector = await watchGranted();
      permission.state = 'denied';
      permission.dispatchEvent(new Event('change'));
      expect(detector.signal?.aborted).toBe(true);
      vi.advanceTimersByTime(30_000);
      expect(types()).toEqual(['alive']);
    });

    it('survives a detector that cannot start', async () => {
      vi.spyOn(FakeIdleDetector.prototype, 'start').mockRejectedValue(
        new DOMException('no', 'NotAllowedError'),
      );
      await watchGranted();
      vi.advanceTimersByTime(30_000);
      expect(types()).toEqual(['alive']);
    });
  });
});
