import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { TaskGroup, TodayRow } from '@tt/data-access';
import type { LocalDate, StopReason, Task, TimeZone } from '@tt/domain';
import { Button, DurationPipe } from '@tt/ui';
import { earlierDay, rangeText, timeOfDay } from './format';
import { TaskPicker } from './task-picker';

const STOP_LABELS: Partial<Record<StopReason, string>> = {
  locked: 'Stopped: screen locked',
  idle: 'Stopped: no activity',
  sleep: 'Stopped: asleep',
  closed: 'Stopped: Stint closed',
};

/** Height of the Assign dialog with a full list, in px. */
const DIALOG_HEIGHT = 480;

/** One entry of Today, with Assign while it has no task. Look: docs/design/components.md, section 7. */
@Component({
  selector: 'tt-entry-row',
  imports: [Button, DurationPipe, TaskPicker],
  templateUrl: './entry-row.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'grid grid-cols-[0.5rem_minmax(0,1fr)_auto_auto] gap-x-3 py-3 md:min-h-11 md:grid-cols-[0.5rem_minmax(0,1fr)_auto_7rem_5.5rem] md:items-center md:gap-x-4 md:py-2',
  },
})
export class EntryRow {
  private readonly document = inject(DOCUMENT);

  readonly row = input.required<TodayRow>();
  readonly groups = input.required<readonly TaskGroup[]>();
  readonly timezone = input.required<TimeZone>();
  readonly today = input.required<LocalDate>();

  /** The picked task for this unassigned entry. */
  readonly assigned = output<Task>();
  /** The name of a new general task to assign. */
  readonly created = output<string>();

  private readonly name = viewChild.required<ElementRef<HTMLElement>>('name');
  private readonly assignButton = viewChild('assignButton', {
    read: ElementRef<HTMLElement>,
  });

  protected readonly assigning = signal(false);
  /** Wide screens: the dialog opens above the button if there is no room below. */
  protected readonly above = signal(false);

  protected readonly isRunning = computed(() => this.row().entry.end === null);
  protected readonly unassigned = computed(() => {
    const { projectId, taskId } = this.row().entry;
    return projectId === undefined && taskId === undefined;
  });
  protected readonly isGeneral = computed(() => {
    const { projectId, taskId } = this.row().entry;
    return projectId === undefined && taskId !== undefined;
  });
  protected readonly range = computed(() =>
    rangeText(this.row().entry, this.timezone(), this.today()),
  );
  protected readonly startedEarlier = computed(() => {
    const { start } = this.row().entry;
    const day = earlierDay(start, this.timezone(), this.today());
    return day && `Started ${day}, ${timeOfDay(start, this.timezone())}`;
  });
  protected readonly stopLabel = computed(() => {
    const { stopReason } = this.row().entry;
    return stopReason && STOP_LABELS[stopReason];
  });

  protected toggleAssign(button: HTMLElement): void {
    if (!this.assigning()) {
      const { top, bottom } = button.getBoundingClientRect();
      const room = (this.document.defaultView?.innerHeight ?? 0) - bottom;
      this.above.set(room < DIALOG_HEIGHT && top > room);
    }
    this.assigning.update((open) => !open);
  }

  protected onClosed(): void {
    // The focus goes back, unless the user moved it somewhere else.
    const active = this.document.activeElement;
    const button = this.assignButton()?.nativeElement;
    if (
      !active ||
      active === this.document.body ||
      button?.parentElement?.contains(active)
    ) {
      button?.focus();
    }
    this.assigning.set(false);
  }

  protected assign(task: Task | null): void {
    if (task) {
      this.name().nativeElement.focus();
      this.assigned.emit(task);
    }
  }

  protected create(name: string): void {
    this.name().nativeElement.focus();
    this.created.emit(name);
  }
}
