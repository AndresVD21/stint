import { inject, Injectable, type Signal } from '@angular/core';
import { isValidIdleThreshold, type Settings } from '@tt/domain';
import { DATABASE } from '../storage/database';
import { watchSignal } from '../storage/watch-signal';

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly database = inject(DATABASE);

  /** `undefined` while loading. */
  readonly settings: Signal<Settings | undefined> = watchSignal(
    ({ settings }) => settings.get(),
  );

  /** Rejects with `RangeError` if the threshold fails the domain's `isValidIdleThreshold`. */
  updateIdle(
    patch: Partial<Pick<Settings, 'idleThresholdMinutes' | 'idleAction'>>,
  ): Promise<void> {
    return this.database.write(async ({ settings }) => {
      const updated = { ...(await settings.get()), ...patch };
      if (!isValidIdleThreshold(updated.idleThresholdMinutes)) {
        throw new RangeError(
          `Invalid idle threshold (minutes): ${updated.idleThresholdMinutes}`,
        );
      }
      await settings.save(updated);
    });
  }
}
