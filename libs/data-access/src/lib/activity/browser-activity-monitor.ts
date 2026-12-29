import { DestroyRef, DOCUMENT, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { toEpochSeconds, type IsoUtc } from '@tt/domain';
import {
  BehaviorSubject,
  distinctUntilChanged,
  EMPTY,
  map,
  Observable,
  switchMap,
} from 'rxjs';
import { CLOCK } from '../time/clock';
import type {
  ActivityEvent,
  ActivityMonitor,
  IdleCapability,
} from './activity-monitor';
import { idleDetectorOf, type IdleDetector } from './idle-detector';

const TICK_MS = 1000;
/** Longer than a throttled background tab waits between ticks (one minute). */
const SLEEP_GAP_SECONDS = 90;
const ALIVE_SECONDS = 30;
const ACTIVITY_SECONDS = 10;

/** `ActivityMonitor` for browsers: a heartbeat everywhere, plus `IdleDetector` where allowed. */
@Injectable()
export class BrowserActivityMonitor implements ActivityMonitor {
  private readonly clock = inject(CLOCK);
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly detectorClass = idleDetectorOf(this.window);
  private readonly capabilityChanges = new BehaviorSubject<IdleCapability>(
    this.detectorClass ? 'prompt' : 'unsupported',
  );

  readonly capability = toSignal(this.capabilityChanges, {
    requireSync: true,
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    if (this.detectorClass) {
      void this.followPermission(destroyRef);
    }
  }

  async requestPermission(): Promise<void> {
    if (this.detectorClass) {
      this.capabilityChanges.next(await this.detectorClass.requestPermission());
    }
  }

  watch(thresholdMinutes: number): Observable<ActivityEvent> {
    return new Observable<ActivityEvent>((subscriber) => {
      const start = this.clock.read();
      let lastTickAt = start;
      let lastAliveAt = start;
      let lastActivityAt: IsoUtc | null = null;
      /** An `away` was sent and no `returned` since. */
      let away = false;

      const emitAway = (event: ActivityEvent & { type: 'away' }) => {
        away = true;
        subscriber.next(event);
      };
      const emitAlive = (at: IsoUtc) => {
        lastAliveAt = at;
        subscriber.next({ type: 'alive', at });
      };
      const emitReturned = (at: IsoUtc) => {
        away = false;
        subscriber.next({ type: 'returned', at });
      };

      /**
       * Comes before everything else: after waking, any event can arrive before
       * the next tick, and it must not hide the gap. Returns the current time.
       */
      const checkGap = (): IsoUtc => {
        const at = this.clock.read();
        const gap = secondsBetween(lastTickAt, at);
        const signal = { type: 'sleep', lastTickAt } as const;
        lastTickAt = at;
        if (gap < 0) {
          // The clock moved backwards: measure everything from here.
          lastAliveAt = at;
          lastActivityAt = null;
        } else if (gap > SLEEP_GAP_SECONDS) {
          emitAway({ type: 'away', signal, at });
        }
        return at;
      };

      const onTick = () => {
        const at = checkGap();
        if (secondsBetween(lastAliveAt, at) >= ALIVE_SECONDS) {
          emitAlive(at);
        }
      };
      const onActivity = () => {
        const at = checkGap();
        if (
          away ||
          lastActivityAt === null ||
          secondsBetween(lastActivityAt, at) >= ACTIVITY_SECONDS
        ) {
          lastActivityAt = at;
          emitAlive(at);
          emitReturned(at);
        }
      };
      const onVisibilityChange = () => {
        const at = checkGap();
        if (this.document.visibilityState === 'hidden') {
          emitAlive(at);
        }
      };
      const onPageHide = () => emitAlive(checkGap());
      const onDetector = ({ detector, initial }: DetectorReport) => {
        const at = checkGap();
        const userIdle = detector.userState === 'idle';
        if (detector.screenState === 'locked') {
          emitAway({ type: 'away', signal: { type: 'locked', userIdle }, at });
        } else if (userIdle) {
          emitAway({ type: 'away', signal: { type: 'idle' }, at });
        } else if (!initial) {
          // At the start, "active" may be as old as the threshold: no sign of a return.
          emitReturned(at);
        }
      };

      const listeners = new AbortController();
      const { signal } = listeners;
      // Capture on `window`: runs before any handler that starts or stops the timer.
      const capture = { capture: true, passive: true, signal };
      this.window?.addEventListener('pointerdown', onActivity, capture);
      this.window?.addEventListener('keydown', onActivity, capture);
      // Assistive technology can click without a pointer or key event.
      this.window?.addEventListener('click', onActivity, capture);
      this.window?.addEventListener('focus', checkGap, { signal });
      this.window?.addEventListener('pagehide', onPageHide, { signal });
      this.document.addEventListener('visibilitychange', onVisibilityChange, {
        signal,
      });

      const interval = setInterval(onTick, TICK_MS);
      const detector = this.capabilityChanges
        .pipe(
          map((capability) => capability === 'granted'),
          distinctUntilChanged(),
          switchMap((granted) =>
            granted ? this.detect(thresholdMinutes) : EMPTY,
          ),
        )
        .subscribe(onDetector);

      return () => {
        clearInterval(interval);
        listeners.abort();
        detector.unsubscribe();
      };
    });
  }

  /** Runs an `IdleDetector` while subscribed. */
  private detect(thresholdMinutes: number): Observable<DetectorReport> {
    const Detector = this.detectorClass;
    if (!Detector) {
      return EMPTY;
    }
    return new Observable<DetectorReport>((subscriber) => {
      const controller = new AbortController();
      const { signal } = controller;
      const detector = new Detector();
      detector.addEventListener(
        'change',
        () => subscriber.next({ detector, initial: false }),
        { signal },
      );
      detector.start({ threshold: thresholdMinutes * 60_000, signal }).then(
        () => subscriber.next({ detector, initial: true }),
        () => {
          // Stopped before it started, or the permission was withdrawn. The heartbeat goes on.
        },
      );
      return () => controller.abort();
    });
  }

  private async followPermission(destroyRef: DestroyRef): Promise<void> {
    try {
      const status = await this.window?.navigator.permissions.query({
        name: 'idle-detection' as PermissionName,
      });
      if (!status || destroyRef.destroyed) {
        return;
      }
      const update = () => this.capabilityChanges.next(status.state);
      update();
      status.addEventListener('change', update);
      destroyRef.onDestroy(() => status.removeEventListener('change', update));
    } catch {
      // The state can't be read: stay at 'prompt' until the user asks for it.
    }
  }
}

interface DetectorReport {
  readonly detector: IdleDetector;
  /** The state when the detector started, not a change. */
  readonly initial: boolean;
}

function secondsBetween(from: IsoUtc, to: IsoUtc): number {
  return toEpochSeconds(to) - toEpochSeconds(from);
}
