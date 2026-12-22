import { inject, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, type Observable } from 'rxjs';
import { DATABASE, type Repositories } from './database';
import { StorageStatus } from './storage-status';

/** The live result of `query`; `undefined` while loading. Call it in an injection context. */
export function watchSignal<T>(
  query: (repos: Repositories) => Promise<T>,
): Signal<T | undefined> {
  return storageSignal(inject(DATABASE).watch(query));
}

/** Like `toSignal`, but a storage error goes to `StorageStatus`: `toSignal` would throw it at every reader. */
export function storageSignal<T>(source: Observable<T>): Signal<T | undefined> {
  const status = inject(StorageStatus);
  return toSignal(
    source.pipe(
      catchError((error: unknown) => {
        status.reportReadError(error);
        return EMPTY;
      }),
    ),
  );
}
