import {
  Combobox,
  ComboboxPopup,
  ComboboxWidget,
} from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { TaskGroup } from '@tt/data-access';
import { findGeneralTask, type Project, type Task } from '@tt/domain';
import { Icon } from '@tt/ui';

const NONE = 'none';
const CREATE = 'create';
const optionOf = (task: Task) => `task:${task.id}`;

/**
 * Finds a task by typing, or offers to create a general one. It only reports
 * the choice; what that means (select, assign, switch) is up to the parent.
 * Look and copy: docs/design/components.md, section 5.
 */
@Component({
  selector: 'tt-task-picker',
  imports: [Combobox, ComboboxPopup, ComboboxWidget, Icon, Listbox, Option],
  templateUrl: './task-picker.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]':
      'inBar() ? "block min-w-28 flex-1 md:relative md:min-w-0" : "flex flex-col-reverse gap-1.5 md:flex-col"',
  },
})
export class TaskPicker {
  readonly groups = input.required<readonly TaskGroup[]>();
  readonly selected = input<Task | null>(null);
  /** The project of `selected`, shown beside its name. */
  readonly project = input<Project | undefined>();
  readonly disabled = input(false);
  /**
   * `bar`: a field that opens a popup. `assign`: the content of the Assign
   * dialog; opens by itself, and has no "No task".
   */
  readonly variant = input<'bar' | 'assign'>('bar');
  /** Visible line above the field. */
  readonly heading = input<string>();

  /** `null` is "No task". Not emitted when the option was already selected. */
  readonly picked = output<Task | null>();
  /** The name for a new general task, trimmed. */
  readonly created = output<string>();
  /** After every close, before the choice if there is one. */
  readonly closed = output<void>();

  protected readonly inBar = computed(() => this.variant() === 'bar');
  protected readonly NONE = NONE;
  protected readonly CREATE = CREATE;
  protected readonly optionOf = optionOf;
  protected readonly shortcut = /mac|iphone|ipad/i.test(
    inject(DOCUMENT).defaultView?.navigator.platform ?? '',
  )
    ? '⌘K'
    : 'Ctrl K';

  private readonly field =
    viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly listbox = viewChild(Listbox);
  private readonly isExpanded = signal(false);
  /** `null` until the first keystroke, so that opening lists everything. */
  private readonly typed = signal<string | null>(null);

  private choice: { readonly value: string | undefined } | null = null;

  readonly expanded = this.isExpanded.asReadonly();

  protected readonly name = computed(() => this.selected()?.name ?? '');
  protected readonly text = computed(() => this.typed() ?? this.name());
  protected readonly query = computed(() => (this.typed() ?? '').trim());

  protected readonly visible = computed<readonly TaskGroup[]>(() => {
    const query = this.query().toLowerCase();
    if (query === '') {
      return this.groups();
    }
    const matches = (name: string) => name.toLowerCase().includes(query);
    return this.groups()
      .map((group) =>
        group.project && matches(group.project.name)
          ? group
          : { ...group, tasks: group.tasks.filter((t) => matches(t.name)) },
      )
      .filter((group) => group.tasks.length > 0);
  });
  protected readonly showNone = computed(
    () => this.inBar() && this.query() === '',
  );
  protected readonly canCreate = computed(
    () =>
      this.query() !== '' &&
      !findGeneralTask(
        this.groups().flatMap((group) => group.tasks),
        this.query(),
      ),
  );

  /**
   * Only what is on the list: Aria removes a value without an option and
   * reports that as a change, which would look like a choice.
   */
  protected readonly selectedOptions = computed<string[]>(() => {
    const selected = this.selected();
    if (!selected) {
      return this.showNone() ? [NONE] : [];
    }
    const listed = this.visible().some((group) =>
      group.tasks.some((task) => task.id === selected.id),
    );
    return listed ? [optionOf(selected)] : [];
  });

  constructor() {
    afterNextRender(() => {
      if (!this.inBar()) {
        this.open();
      }
    });
    // Aria keeps the active option while the list changes; typing starts again at the first match.
    afterRenderEffect({
      mixedReadWrite: () => {
        const typed = this.typed();
        untracked(() => {
          if (typed !== null) {
            this.listbox()?.gotoFirst();
          }
        });
      },
    });
    afterRenderEffect({
      read: () => {
        const listbox = this.listbox();
        if (listbox?.activeDescendant()) {
          untracked(() => listbox.scrollActiveItemIntoView());
        }
      },
    });
  }

  /** Focuses the field and lists every task. */
  open(): void {
    if (this.disabled()) {
      return;
    }
    this.field().nativeElement.focus();
    if (!this.isExpanded()) {
      this.onExpandedChange(true);
    }
  }

  /** For the ⌘K shortcut. */
  toggle(): void {
    if (this.isExpanded()) {
      this.close();
    } else {
      this.open();
    }
  }

  protected onExpandedChange(expanded: boolean): void {
    if (!expanded) {
      this.close();
      return;
    }
    this.isExpanded.set(true);
    const field = this.field().nativeElement;
    // Not when a keystroke opened it: the next one would replace the first.
    if (field.value === this.name()) {
      // Backwards, so that a long name shows its start.
      field.setSelectionRange(0, field.value.length, 'backward');
      field.scrollLeft = 0;
    }
  }

  protected onTyped(text: string): void {
    this.typed.set(text);
  }

  /** Keeps the focus in the input when something around it is pressed. */
  protected keepFocus(event: Event): void {
    if (event.target !== this.field().nativeElement) {
      event.preventDefault();
    }
  }

  protected onFieldClick(event: Event): void {
    if (event.target === this.field().nativeElement) {
      this.open();
    } else {
      this.toggle();
    }
  }

  /**
   * Aria reports a change in two steps: first it clears the old value, then it
   * sets the new one. Only the last value of the event is the choice.
   */
  protected onValueChange([value]: string[]): void {
    if (this.choice === null) {
      queueMicrotask(() => {
        const last = this.choice?.value;
        this.choice = null;
        this.choose(last);
      });
    }
    this.choice = { value };
  }

  /** No value means the selected option was chosen again: close, no change. */
  private choose(value: string | undefined): void {
    if (!this.isExpanded()) {
      return;
    }
    const name = this.query();
    const task = this.groups()
      .flatMap((group) => group.tasks)
      .find((candidate) => optionOf(candidate) === value);
    this.close();

    if (value === CREATE) {
      this.created.emit(name);
    } else if (value === NONE) {
      this.picked.emit(null);
    } else if (task) {
      this.picked.emit(task);
    }
  }

  private close(): void {
    if (!this.isExpanded()) {
      return;
    }
    this.isExpanded.set(false);
    this.typed.set(null);
    this.closed.emit();
  }
}
