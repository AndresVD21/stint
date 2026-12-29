import {
  computed,
  ErrorHandler,
  inject,
  Injectable,
  signal,
} from '@angular/core';

/** Whether storage works. The first of a series of failures goes to Angular's `ErrorHandler`. */
@Injectable({ providedIn: 'root' })
export class StorageStatus {
  private readonly errorHandler = inject(ErrorHandler);
  private readonly readFailed = signal(false);
  private readonly writeFailed = signal(false);

  readonly failed = computed(() => this.readFailed() || this.writeFailed());

  /** A live query ended with an error. It doesn't restart, so this lasts until a reload. */
  reportReadError(error: unknown): void {
    this.report(error);
    this.readFailed.set(true);
  }

  reportWriteError(error: unknown): void {
    this.report(error);
    this.writeFailed.set(true);
  }

  reportWriteSuccess(): void {
    this.writeFailed.set(false);
  }

  private report(error: unknown): void {
    if (!this.failed()) {
      this.errorHandler.handleError(error);
    }
  }
}
