/** The Idle Detection API (Chromium only); TypeScript has no types for it. */
export interface IdleDetector extends EventTarget {
  readonly userState: 'active' | 'idle' | null;
  readonly screenState: 'locked' | 'unlocked' | null;
  /** `threshold` in milliseconds, at least 60 000. Aborting `signal` stops the detector. */
  start(options: {
    readonly threshold: number;
    readonly signal: AbortSignal;
  }): Promise<void>;
}

export interface IdleDetectorConstructor {
  new (): IdleDetector;
  /** Needs a user action. */
  requestPermission(): Promise<PermissionState>;
}

export function idleDetectorOf(
  window: Window | null,
): IdleDetectorConstructor | undefined {
  return (window as { IdleDetector?: IdleDetectorConstructor } | null)
    ?.IdleDetector;
}
