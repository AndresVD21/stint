import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ErrorHandler,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { isActive, Router, RouterLink } from '@angular/router';
import {
  AwayStore,
  EntriesStore,
  ProjectsStore,
  TIMER,
  TimerRuntime,
} from '@tt/data-access';
import type { Task } from '@tt/domain';
import { Button, DurationPipe, ElapsedDisplay, Icon } from '@tt/ui';
import { newEntryFor } from './new-entry';
import { isTimerKey, isPickerKey } from './shortcuts';
import { TaskPicker } from './task-picker';

/**
 * The timer on every page: task, time, Start/Stop, and their shortcuts.
 * Look and states: docs/design/components.md, section 4.
 */
@Component({
  selector: 'tt-timer-bar',
  imports: [Button, Icon, RouterLink, TaskPicker, ElapsedDisplay],
  templateUrl: './timer-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents', '(document:keydown)': 'onKeydown($event)' },
})
export class TimerBar {
  private readonly timer = inject(TIMER);
  private readonly runtime = inject(TimerRuntime);
  private readonly entries = inject(EntriesStore);
  private readonly projects = inject(ProjectsStore);
  private readonly away = inject(AwayStore);
  private readonly errorHandler = inject(ErrorHandler);

  private readonly picker = viewChild(TaskPicker);
  private readonly onToday = isActive('/', inject(Router), {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  });

  protected readonly groups = this.projects.groups;
  protected readonly elapsed = this.timer.elapsed;
  protected readonly storageError = this.runtime.storageError;
  protected readonly isRunning = computed(() => this.timer.running() !== null);
  protected readonly canStart = computed(
    () => this.runtime.ready() && !this.storageError(),
  );
  protected readonly showAway = computed(
    () => this.away.notice() !== null && !this.onToday(),
  );
  /** Until `ready`, `0:00:00` could be wrong, so nothing is shown. */
  protected readonly hasReading = computed(
    () => this.isRunning() || this.canStart(),
  );

  private readonly busy = signal(false);
  /** The last command wasn't saved. */
  protected readonly failed = signal(false);
  protected readonly announcement = signal('');

  /** The task to start, or the running one. Keeps the last one after a stop. */
  protected readonly task = linkedSignal<
    { readonly id?: string; readonly task?: Task } | null,
    Task | null
  >({
    source: () => {
      const running = this.timer.running();
      return running && { id: running.taskId, task: this.find(running.taskId) };
    },
    computation: (running, previous) => {
      const last = previous?.value ?? null;
      if (!running) {
        return last;
      }
      // The list may arrive after the entry that uses it.
      return running.task ?? (last?.id === running.id ? last : null);
    },
  });
  protected readonly project = computed(() => {
    const id = this.task()?.projectId;
    return id === undefined
      ? undefined
      : (this.groups().find((group) => group.project?.id === id)?.project ??
          this.entries.today().find((row) => row.project?.id === id)?.project);
  });

  /** Whether the button said Stop when the current press began. */
  private pressedStop: boolean | null = null;

  protected onPress(event?: Event): void {
    if (!(event instanceof KeyboardEvent && event.repeat)) {
      this.pressedStop = this.isRunning();
    }
  }

  /**
   * After waking, the press itself can end the entry. The button then says
   * Start before the release, which must not start a timer.
   */
  protected onClick(): void {
    const meant = this.pressedStop ?? this.isRunning();
    this.pressedStop = null;
    if (meant === this.isRunning()) {
      void this.toggleTimer();
    }
  }

  protected toggleTimer(): Promise<void> {
    return this.isRunning() ? this.stop() : this.start();
  }

  protected async pick(task: Task | null): Promise<void> {
    const running = this.timer.running();
    if (!running) {
      this.task.set(task);
      return;
    }
    if (!task || task.id === running.taskId) {
      return;
    }
    if (running.taskId === undefined && running.projectId === undefined) {
      await this.run(() => this.entries.assign(running.id, task.id));
    } else if (await this.run(() => this.timer.switch(newEntryFor(task)))) {
      this.announcement.set(`Timer started: ${task.name}`);
    }
  }

  protected async create(name: string): Promise<void> {
    let created: Task | undefined;
    await this.run(async () => {
      created = await this.projects.createGeneralTask(name);
    });
    if (created) {
      await this.pick(created);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (isPickerKey(event)) {
      const picker = this.picker();
      if (picker && this.canStart()) {
        event.preventDefault();
        picker.toggle();
      }
    } else if (isTimerKey(event) && !this.picker()?.expanded()) {
      if (this.isRunning() || this.canStart()) {
        event.preventDefault();
        void this.toggleTimer();
      }
    }
  }

  private async start(): Promise<void> {
    const task = this.task();
    const started = await this.run(() =>
      task ? this.timer.start(newEntryFor(task)) : this.timer.start(),
    );
    if (started) {
      this.announcement.set(
        task ? `Timer started: ${task.name}` : 'Timer started',
      );
    }
  }

  private async stop(): Promise<void> {
    const elapsed = new DurationPipe().transform(this.elapsed());
    if (await this.run(() => this.timer.stop())) {
      this.announcement.set(`Timer stopped at ${elapsed}`);
    }
  }

  /** One command at a time: a second `S` must not act on the state before the first. */
  private async run(command: () => Promise<void>): Promise<boolean> {
    if (this.busy()) {
      return false;
    }
    this.busy.set(true);
    try {
      await command();
      this.failed.set(false);
      return true;
    } catch (error) {
      this.failed.set(true);
      this.errorHandler.handleError(error);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private find(id: string | undefined): Task | undefined {
    if (id === undefined) {
      return undefined;
    }
    return (
      this.groups()
        .flatMap((group) => group.tasks)
        .find((task) => task.id === id) ??
      this.entries.today().find((row) => row.task?.id === id)?.task
    );
  }
}
