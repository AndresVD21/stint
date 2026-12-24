import type { Page } from '@playwright/test';

interface FakeWindow {
  fakeIdle: {
    /** How often the page asked for the permission. */
    requests: number;
    /** Thresholds of the detectors that run now, in milliseconds. */
    running(): number[];
    change(state: Partial<IdleState>): void;
  };
}

export interface IdleState {
  userState: 'active' | 'idle';
  screenState: 'locked' | 'unlocked';
}

/**
 * Replaces `window.IdleDetector` and its permission, which Playwright can't
 * grant. Call it before the page loads. `answer` is what the user replies to
 * the browser's question.
 */
export async function fakeIdleDetector(
  page: Page,
  permission: PermissionState = 'granted',
  answer: PermissionState = 'granted',
) {
  await page.addInitScript(
    ({ permission, answer }) => {
      const state: IdleState = { userState: 'active', screenState: 'unlocked' };
      const running = new Map<EventTarget, number>();
      const status = Object.assign(new EventTarget(), { state: permission });

      class FakeIdleDetector extends EventTarget {
        static async requestPermission(): Promise<PermissionState> {
          fake.requests += 1;
          status.state = answer;
          status.dispatchEvent(new Event('change'));
          return answer;
        }
        get userState() {
          return state.userState;
        }
        get screenState() {
          return state.screenState;
        }
        async start(options: { threshold: number; signal: AbortSignal }) {
          if (status.state !== 'granted') {
            throw new DOMException('Not allowed', 'NotAllowedError');
          }
          options.signal.throwIfAborted();
          running.set(this, options.threshold);
          options.signal.addEventListener('abort', () => running.delete(this));
        }
      }

      const fake: FakeWindow['fakeIdle'] = {
        requests: 0,
        running: () => [...running.values()],
        change: (next) => {
          Object.assign(state, next);
          for (const detector of running.keys()) {
            detector.dispatchEvent(new Event('change'));
          }
        },
      };
      Object.assign(window, { IdleDetector: FakeIdleDetector, fakeIdle: fake });

      const query = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = async (descriptor) =>
        (descriptor.name as string) === 'idle-detection'
          ? (status as unknown as PermissionStatus)
          : query(descriptor);
    },
    { permission, answer },
  );

  return {
    /** The system reports a new state to every running detector. */
    change: (state: Partial<IdleState>) =>
      page.evaluate(
        (next) => (window as unknown as FakeWindow).fakeIdle.change(next),
        state,
      ),
    running: () =>
      page.evaluate(() => (window as unknown as FakeWindow).fakeIdle.running()),
    requests: () =>
      page.evaluate(() => (window as unknown as FakeWindow).fakeIdle.requests),
  };
}
