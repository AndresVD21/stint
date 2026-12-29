import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  ErrorHandler,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  ACTIVITY_MONITOR,
  AwayStore,
  CLOCK,
  EntriesStore,
  HintsStore,
  ProjectsStore,
  SettingsStore,
  TIMER,
  TimerRuntime,
  type HintId,
} from '@tt/data-access';
import { localDateOf, type EntryId, type Task } from '@tt/domain';
import {
  DurationPipe,
  ElapsedDisplay,
  EmptyState,
  Loading,
  PageTitle,
} from '@tt/ui';
import { AwayBanner, type AwayChoice } from './away-banner';
import { EntryRow } from './entry-row';
import { IdleHint } from './idle-hint';

/** Today: what is running, what happened while you were away, and the day's entries. */
@Component({
  selector: 'tt-timer-page',
  imports: [
    AwayBanner,
    DurationPipe,
    EmptyState,
    EntryRow,
    IdleHint,
    Loading,
    PageTitle,
    ElapsedDisplay,
  ],
  templateUrl: './timer-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimerPage {
  private readonly timer = inject(TIMER);
  private readonly runtime = inject(TimerRuntime);
  private readonly clock = inject(CLOCK);
  private readonly entries = inject(EntriesStore);
  private readonly projects = inject(ProjectsStore);
  private readonly away = inject(AwayStore);
  private readonly hints = inject(HintsStore);
  private readonly monitor = inject(ACTIVITY_MONITOR);
  private readonly settings = inject(SettingsStore).settings;
  private readonly errorHandler = inject(ErrorHandler);

  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  protected readonly elapsed = this.timer.elapsed;
  protected readonly isRunning = computed(() => this.timer.running() !== null);
  protected readonly rows = this.entries.today;
  protected readonly total = this.entries.todayTotal;
  protected readonly groups = this.projects.groups;
  protected readonly notice = this.away.notice;
  protected readonly stoppedTask = this.away.stoppedTask;
  protected readonly keepableUntil = this.away.keepableUntil;
  protected readonly canKeepGoing = this.away.canKeepGoing;
  protected readonly storageError = this.runtime.storageError;

  /** The settings' day; `null` while loading. */
  protected readonly day = computed(() => {
    const timezone = this.settings()?.timezone;
    return this.runtime.ready() && this.entries.loaded() && timezone
      ? { timezone, today: localDateOf(this.clock.now(), timezone) }
      : null;
  });

  protected readonly hint = computed<HintId | null>(() => {
    const dismissed = this.hints.dismissed();
    // One question at a time: the away notice comes first.
    if (!dismissed || this.notice() || this.rows().length === 0) {
      return null;
    }
    const capability = this.monitor.capability();
    const hint: HintId | null =
      capability === 'prompt'
        ? 'idle-prompt'
        : capability === 'unsupported'
          ? 'idle-unsupported'
          : null;
    return hint && !dismissed.has(hint) ? hint : null;
  });

  protected readonly answering = signal(false);
  protected readonly failed = signal(false);

  protected async answer(choice: AwayChoice): Promise<void> {
    if (this.answering()) {
      return;
    }
    this.answering.set(true);
    await this.run(() => this.away[choice]());
    this.answering.set(false);
    this.focusTitle();
  }

  /** The browser asks only if nothing comes between the click and this call. */
  protected enableIdleDetection(): void {
    const answered = this.monitor.requestPermission();
    void this.run(() => answered, 'silent').then(() => {
      if (!this.hint()) {
        this.focusTitle();
      }
    });
  }

  protected async dismissHint(hint: HintId): Promise<void> {
    await this.run(() => this.hints.dismiss(hint));
    this.focusTitle();
  }

  protected assign(id: EntryId, task: Task): void {
    void this.run(() => this.entries.assign(id, task.id));
  }

  protected createAndAssign(id: EntryId, name: string): void {
    void this.run(async () => {
      const task = await this.projects.createGeneralTask(name);
      await this.entries.assign(id, task.id);
    });
  }

  /** `silent`: nothing was going to be saved, so don't say that it wasn't. */
  private async run(
    command: () => Promise<void>,
    failure: 'shown' | 'silent' = 'shown',
  ): Promise<void> {
    this.failed.set(false);
    try {
      await command();
    } catch (error) {
      this.failed.set(failure === 'shown');
      this.errorHandler.handleError(error);
    }
  }

  private focusTitle(): void {
    this.title().nativeElement.focus();
  }
}
