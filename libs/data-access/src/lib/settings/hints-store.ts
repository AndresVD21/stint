import { computed, inject, Injectable, type Signal } from '@angular/core';
import { DATABASE } from '../storage/database';
import { watchSignal } from '../storage/watch-signal';

/** One-time hints: the "Enable idle detection" prompt, and the tip for browsers without it. */
export type HintId = 'idle-prompt' | 'idle-unsupported';

@Injectable({ providedIn: 'root' })
export class HintsStore {
  private readonly database = inject(DATABASE);
  private readonly ids = watchSignal(({ state }) => state.dismissedHints());

  /** `undefined` while loading, so a dismissed hint doesn't flash. */
  readonly dismissed: Signal<ReadonlySet<HintId> | undefined> = computed(() => {
    const ids = this.ids();
    return ids && new Set(ids);
  });

  dismiss(id: HintId): Promise<void> {
    return this.database.write(async ({ state }) => {
      const ids = new Set(await state.dismissedHints());
      await state.saveDismissedHints([...ids.add(id)]);
    });
  }
}
