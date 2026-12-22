import { Injectable, type Signal } from '@angular/core';
import type { Settings } from '@tt/domain';
import { notImplemented } from '../internal/not-implemented';

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  /** `undefined` while loading. */
  readonly settings: Signal<Settings | undefined> = notImplemented();

  /** Rejects with `RangeError` if the threshold fails the domain's `isValidIdleThreshold`. */
  updateIdle(
    patch: Partial<Pick<Settings, 'idleThresholdMinutes' | 'idleAction'>>,
  ): Promise<void> {
    return notImplemented(patch);
  }
}
