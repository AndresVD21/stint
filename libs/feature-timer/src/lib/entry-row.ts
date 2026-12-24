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
import { type DialogPlace, placeDialog } from './dialog-place';
import { earlierDay, rangeText, timeOfDay } from './format';
import { TaskPicker } from './task-picker';

const STOP_LABELS: Partial<Record<StopReason, string>> = {
  locked: 'Stopped: screen locked',
  idle: 'Stopped: no activity',
  sleep: 'Stopped: asleep',
  closed: 'Stopped: Stint closed',
};

/** One entry of Today, with Assign while it has no task. Look: docs/design/components.md, section 7. */
@Component({
  selector: 'tt-entry-row',
  imports: [Button, DurationPipe, TaskPicker],
  templateUrl: './entry-row.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
})
export class EntryRow {
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly row = input.required<TodayRow>();
  readonly groups = input.required<readonly TaskGroup[]>();
  readonly timezone = input.required<TimeZone>();
  readonly today = input.required<LocalDate>();

  /** The picked task for this unassigned entry. */
  readonly assigned = output<Task>();
  /** The name of a new general task to assign. */
  readonly created = output<string>();

  private readonly name = viewChild.required<ElementRef<HTMLElement>>('name');
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly assignButton = viewChild('assignButton', {
    read: ElementRef<HTMLElement>,
  });

  protected readonly assigning = signal(false);
  /** Wide screens only; measured when the dialog opens. */
  protected readonly place = signal<DialogPlace>({ above: false, room: 0 });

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

  protected toggleAssign(): void {
    if (!this.assigning()) {
      const header = this.document.querySelector('[data-sticky-header]');
      this.place.set(
        placeDialog(
          this.host.nativeElement.getBoundingClientRect(),
          header?.getBoundingClientRect().bottom ?? 0,
          this.document.defaultView?.innerHeight ?? 0,
        ),
      );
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
      this.dialog()?.nativeElement.contains(active)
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
