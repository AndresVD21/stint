import { Injectable, type Signal } from '@angular/core';
import { notImplemented } from '../internal/not-implemented';

/** One-time hints: the "Enable idle detection" prompt, and the tip for browsers without it. */
export type HintId = 'idle-prompt' | 'idle-unsupported';

@Injectable({ providedIn: 'root' })
export class HintsStore {
  /** `undefined` while loading, so a dismissed hint doesn't flash. */
  readonly dismissed: Signal<ReadonlySet<HintId> | undefined> =
    notImplemented();

  dismiss(id: HintId): Promise<void> {
    return notImplemented(id);
  }
}
