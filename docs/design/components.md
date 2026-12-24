# Component specs: Phase 2

Build from this document; there are no mockups for this phase. Behaviour comes from `docs/phases/phase-2.md`, look and rules from `BRIEF.md`.

- **Compact** is under 768 px, checked at 390 × 844. **Wide** is `md:` and up.
- **Large text** is `@max-2xs:`, a container query in rem on the component (under 18 rem, so from about 125 % text on a phone). Side-by-side parts get lines of their own there. Digits, tab labels and the Start/Stop icon button stop growing at a share of the screen width, such as `min(1.375rem,10vw)`.
- Classes are written compact first. Light and dark use the same classes unless a line says otherwise: the tokens change, the markup doesn't.
- Copy in `code quotes` or tables is final. `{…}` marks a value.

## 1. Rules for every component

**Where signal goes.** Only on: the Start button, the running dot, the word `Running`, the wordmark dot and focus rings. Start is the only button with a signal fill, so there is never more than one on screen. The main action elsewhere uses ink.

**Contrast limits.** Both themes pass AA if you keep to these:

| Token         | Use on                                                     | Don't                                                   |
| ------------- | ---------------------------------------------------------- | ------------------------------------------------------- |
| `text-ink`    | anything except `ink` and `signal` fills                   |                                                         |
| `text-muted`  | `paper`, `surface`                                         | `signal-soft` (4.3:1 in light)                          |
| `text-signal` | `paper`                                                    | `surface` (4.4:1 in light)                              |
| `text-error`  | `paper`, `surface`                                         |                                                         |
| `bg-ok`       | dots, next to a word                                       | text (3.3:1 in light)                                   |
| `border-line` | dividers, and edges of controls that text already explains | the only edge of an input; use `border-muted` for those |

Never fade text with opacity, except on disabled controls.

**Shared states**

| State    | Treatment                                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hover    | Color only, `transition-colors duration-150`. Nothing moves or grows.                                                                             |
| Focus    | The global ring (2 px signal, 2 px offset). A field that wraps an input takes the ring itself: see Task picker.                                   |
| Active   | Buttons: `enabled:active:translate-y-px`.                                                                                                         |
| Disabled | `disabled:opacity-50`, no hover or press change. The picker input stays focusable and gets `aria-disabled`, so style it with `aria-disabled:` too |

**Time formats**

| Value          | Format                                                                                                        | Example                      |
| -------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Duration       | `duration` pipe or elapsed display, `font-mono tabular-nums`                                                  | `0:42:07`                    |
| Time of day    | 24-hour `HH:mm` in the settings' time zone, `font-mono tabular-nums` (in a sentence and on buttons: `inline`) | `14:32`                      |
| Range          | en dash, no spaces                                                                                            | `09:05–10:47`, `14:02–now`   |
| Length in text | Whole minutes, rounded down. From one hour: hours and minutes, without zero minutes                           | `47 min`, `2 h 5 min`, `2 h` |

**New icons for `tt-icon`** (24 px grid, same stroke):

| Name      | Paths                                                                  |
| --------- | ---------------------------------------------------------------------- |
| `play`    | `<path d="M8 5.5v13l10.5-6.5z"/>`, used filled                         |
| `stop`    | `<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>`, used filled |
| `chevron` | `<path d="M7 10l5 5 5-5"/>`, points down; `rotate-180` for up          |
| `check`   | `<path d="M5 12.5l4.5 4.5L19 7.5"/>`                                   |
| `plus`    | `<path d="M12 5.5v13M5.5 12h13"/>`                                     |

## 2. Buttons

Base: `inline-flex min-h-11 items-center justify-center gap-2 rounded px-4 py-2 text-center text-body font-medium transition-colors duration-150 enabled:active:translate-y-px disabled:opacity-50 md:h-8 md:min-h-0 md:px-3 md:py-0 md:text-subhead md:whitespace-nowrap`. Labels may wrap on compact. Two buttons side by side in equal columns use `px-2 text-balance` there.

| Variant     | Add                                                                                             | Used for                                                    |
| ----------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `signal`    | `bg-signal text-on-signal enabled:hover:bg-signal-strong enabled:active:bg-signal-strong`       | Start, nothing else                                         |
| `strong`    | `bg-ink text-paper enabled:hover:bg-ink/90`                                                     | Stop; Resume or Keep going in the banner                    |
| `secondary` | `border border-line text-ink enabled:hover:bg-surface` (on a `surface` panel: `hover:bg-paper`) | Keep, Resume without it, Enable idle detection              |
| `quiet`     | `text-muted enabled:hover:text-ink underline-offset-4 enabled:hover:underline`                  | Dismiss, Stop at 14:32, Assign (Assign rests at `text-ink`) |

- Native `<button type="button">`, native `disabled`.
- Text labels only. The icons on Start and Stop are the one exception.
- `Space` and `Enter` press the focused button. `S` also works while a button has focus (U2, U3).

**Shortcut key** (`kbd`): `rounded-sm border border-line px-1 font-mono text-caption text-muted max-md:hidden`, `aria-hidden="true"`. Inside a filled button use `border-current text-current`. The control carries `aria-keyshortcuts`.

## 3. Elapsed display (exercise E2b)

Look only. The component is the user's to write.

| Part                   | Classes                                                              |
| ---------------------- | -------------------------------------------------------------------- |
| Host, always           | `font-mono tabular-nums whitespace-nowrap text-muted`                |
| Host, running          | `data-running:text-ink`                                              |
| Host, change of state  | `transition-colors duration-150`                                     |
| Size, set by the usage | see below; the component sets no size, so it can't fight its context |

| Where                 | Size classes on the element                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------- |
| Timer bar             | `min-w-[7ch] text-right text-[min(1.375rem,10vw)] font-medium md:text-timer md:font-normal md:tracking-tight` |
| Today, hero (compact) | `text-[min(2.5rem,14vw)] leading-none font-normal tracking-tight`                                             |

- Stopped shows `0:00:00` in muted. Digits are never signal-colored: they are ink when running, and the dot carries the color.
- `role="timer"` is silent in screen readers, which is right. Don't add `aria-live`.
- Until E2b is connected, the `duration` pipe in a `<span>` with the same classes stands in.

## 4. Timer bar

On every page. Keeps the `<section aria-label="Timer">` landmark and the position of the current shell.

```
Wide      ● Write proposal            ● Acme  ⌘K ⌄   You were away   0:42:07  [■ Stop S]
Compact   ( ● Write propo… ⌄        0:42:07  [■] )
```

| Part            | Compact                                                                         | Wide                                          |
| --------------- | ------------------------------------------------------------------------------- | --------------------------------------------- |
| Container       | As now, but `min-h-14 flex-wrap gap-2 pl-4 pr-1.5` instead of `h-14 gap-3 px-4` | As now, `md:flex-nowrap md:gap-4 md:pb-4`     |
| Status dot      | `size-2 shrink-0 rounded-full`, `aria-hidden="true"`                            | same                                          |
| Task picker     | `min-w-28 flex-1`                                                               | `md:min-w-0`                                  |
| You were away   | Own line on top: `order-first basis-full h-11 border-b border-line`             | Inline before the digits, `h-8`               |
| Elapsed display | `text-title-2`                                                                  | `text-timer`                                  |
| Start / Stop    | Icon only, `size-[min(2.75rem,14vw)]`, icon 20 px filled, hidden label, `title` | `h-10 px-4`: icon 16 px filled, word, `S` key |

- Digits and Start/Stop are one group, `ml-auto flex shrink-0 items-center gap-2 md:gap-4`, that never splits. With large text it moves to a second line as a whole.
- The compact bar can be two or three lines tall: the bottom padding of `main` is `10rem` plus the tab bar, so the last row clears it.
- Compact: solid paper lies behind the floating bar and the tab bar, and fades out over the last 1.25 rem above the bar, so list text doesn't show in the gaps. It lets taps through (`pointer-events-none`).

**States**

| State           | Dot                                   | Picker                       | Digits                | Button            |
| --------------- | ------------------------------------- | ---------------------------- | --------------------- | ----------------- |
| Stopped         | `bg-muted opacity-40`                 | Last task, or placeholder    | `0:00:00` muted       | `signal`, `Start` |
| Running         | `bg-signal motion-safe:animate-pulse` | Running task, or placeholder | Ink, ticking          | `strong`, `Stop`  |
| Not ready       | `bg-muted opacity-40`                 | `invisible`                  | `invisible`           | `Start`, disabled |
| Storage failure | `bg-muted opacity-40`                 | Replaced by the message      | Hidden unless running | `Start`, disabled |

- Use `motion-safe:` on the pulse. The global reduced-motion rule only shortens animations, which would make an endless one flicker.
- `invisible` keeps the space, so nothing jumps when the state arrives. Never show `0:00:00` before `ready`: it would be a false reading.

**Storage failure message:** `Time can't be saved in this browser.` in `min-w-0 flex-1 text-subhead text-error`, wrapping to two lines if needed. If a write fails while an entry runs, the digits stay and Stop stays enabled so the user can try again.

**You were away:** link to `/`, text `You were away`, `inline-flex items-center text-subhead font-medium text-ink underline underline-offset-4 decoration-muted hover:decoration-ink`. Shown while a notice exists and the page isn't Today.

**Accessibility**

- DOM and Tab order: picker, You were away, digits, Start/Stop. On compact the link is drawn first with `order-first`; its Tab position stays second.
- Button: name is `Start` or `Stop`, `aria-keyshortcuts="S"`. It is one button whose label changes, so focus stays on it.
- The bar has one hidden, permanent `<span class="sr-only" aria-live="polite">`. It says `Timer started: {task}`, `Timer started` (no task) or `Timer stopped at {0:42:07}` after a command. This is how `S` gives feedback.
- The storage message sits in a permanent `role="alert"` element that is empty until needed.
- The "You were away" link sits in a permanent `aria-live="polite"` element.

## 5. Task picker

Used in the timer bar and by Assign. One component; the differences are in the last table.

### Field

`flex h-11 items-center gap-2 rounded md:h-10 md:px-2 md:hover:bg-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal`

| Part         | Classes and content                                                                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Input        | `min-w-0 flex-1 truncate bg-transparent text-body text-ink outline-none placeholder:text-muted md:text-subhead`. 17 px on phones also stops iOS from zooming in on focus |
| Project      | `max-lg:hidden max-w-48 truncate text-subhead text-muted`, project dot before it. Hidden while the picker is open and for general tasks                                  |
| Shortcut key | `⌘K` on Apple devices, `Ctrl K` elsewhere                                                                                                                                |
| Chevron      | 20 px, `text-muted`, `rotate-180` while open. A plain click target for the field, `aria-hidden="true"`, not a tab stop                                                   |

- Placeholder: `No task`. While open: `Find or create a task`.
- Compact field: `px-1.5`, and the focus ring is drawn inside it (`-outline-offset-2`), clear of the dot and the digits.
- Closed, the input shows the task name. While open, a long name shows its start, not its end. Opening by click, `⌘K` or `↓` selects that text and lists **everything**; filtering starts with the first keystroke. Closing without a pick restores the name.
- Angular Aria doesn't open an editable combobox on click, so the field has to do that.
- Disabled (not ready, storage failure): hidden or replaced as in section 4, and `⌘K` does nothing.

### Popup

| Property | Compact                                                                                                 | Wide                                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Position | Above the whole bar, same width: `absolute inset-x-0 bottom-full mb-2` (field wrapper isn't positioned) | Under the field, left edges aligned: wrapper `md:relative`, popup `md:inset-x-auto md:left-0 md:top-full md:bottom-auto md:mt-1 md:mb-0` |
| Size     | `max-h-[min(20rem,40dvh)]` (320 px)                                                                     | `w-112 max-h-[min(24rem,60dvh)]`                                                                                                         |
| Surface  | `z-40 overflow-y-auto overscroll-contain rounded-float border border-line bg-paper p-1.5 shadow-float`  | same                                                                                                                                     |

Opaque, never `material-bar`. It appears at once, without an animation. The order of options is the same when it opens upwards, and the list starts scrolled to the selected option, or to the top. 320 px leaves room for the on-screen keyboard; check it once on a real iPhone.

### Options

Row: `flex min-h-11 cursor-default items-center gap-2 rounded px-2 text-body text-ink hover:bg-surface md:min-h-8 md:text-subhead`

| Element           | Look                                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leading slot      | `w-4 shrink-0`, centered. Empty for tasks, so names line up with headings; `plus` icon (16 px) for Create                                                        |
| Name              | `min-w-0 flex-1 truncate`                                                                                                                                        |
| Active (keyboard) | `data-[active=true]:bg-surface data-[active=true]:outline-2 data-[active=true]:-outline-offset-2 data-[active=true]:outline-signal`. The fill alone is too faint |
| Selected          | `aria-selected:font-medium` and a trailing `check` icon (16 px)                                                                                                  |
| Group heading     | `flex items-center gap-2 px-2 pt-3 pb-1 text-footnote font-semibold text-muted`, project dot in the leading slot. Not sticky, not uppercase                      |

Order and copy:

1. `No task`: only in the timer bar, and only while nothing is typed.
2. Heading `General tasks`, then its tasks.
3. One heading per project, with the project's name, then its tasks. If the typed text matches the project's name, all its tasks show.
4. `Create "{name}"`: last, `border-t border-line` with `mt-1` above it when other options show. `{name}` is trimmed. The words are ink, not signal.

| Situation                            | What shows                                                               |
| ------------------------------------ | ------------------------------------------------------------------------ |
| No tasks exist, nothing typed        | `No task`, then a line `Type a name to create your first task.`          |
| Nothing matches                      | Line `No tasks match "{text}".`, then Create, which is the active option |
| Some match                           | The first match is active. Create is last and is never active by itself  |
| A general task has exactly this name | No Create                                                                |

Lines: `px-2 py-2 text-footnote text-muted`, outside the listbox element, because a listbox may only hold options and groups.

### Keyboard and accessibility

| Key               | Result                                                                |
| ----------------- | --------------------------------------------------------------------- |
| `⌘K` / `Ctrl+K`   | Focuses the timer bar's picker and opens it; pressed again, closes it |
| `↓` `↑`           | Moves the active option. Changes nothing else                         |
| `Enter`           | Picks the active option and closes; focus stays in the input          |
| `Escape`          | Closes, restores the name, focus stays in the input                   |
| `Tab`, click away | Closes without picking                                                |

- Input: `aria-label="Task"`, `aria-keyshortcuts="Meta+K Control+K"`. Listbox: `aria-label="Tasks"`.
- Groups: `role="group"` with `aria-labelledby` pointing to the heading. Dots and icons are `aria-hidden`.
- The "No tasks match" line is `aria-live="polite"` in an element that exists while the popup is open.

### Differences for Assign

| Property  | Compact                                                                                                                                                            | Wide                                                                                                                                                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Position  | Takes the place of the timer accessory: `fixed inset-x-3 bottom-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom)+0.5rem)]`, field at the bottom, list above | Under the row; above it if a full list doesn't fit below and there is more room above, counted from the bottom of the sticky header. The list shrinks to the room on that side, and the dialog scrolls under the header with the page (`md:z-10`) |
| Container | `flex flex-col-reverse`, popup surface as above                                                                                                                    | `flex flex-col w-112`, same surface                                                                                                                                                                                                               |
| Label     | `Assign {09:05–10:47}` in `text-footnote font-semibold text-muted px-2`, next to the field                                                                         | same                                                                                                                                                                                                                                              |
| Field     | `border border-muted px-3`, no project, no shortcut key                                                                                                            | same                                                                                                                                                                                                                                              |

The container is `role="dialog"` with `aria-label="Assign {09:05–10:47}"`. It opens with focus in the input and the list showing, without `No task`. `Escape` or a click outside closes it, and focus returns to Assign. After a pick, focus moves to the row's name (`tabindex="-1"`), because Assign is gone.

## 6. Today

```
Wide                                          Compact
Today                                         Today              large title
[away banner]                                 0:42:07            hero digits
[idle detection prompt or tip]                [away banner]
Total today                      5:12:40      [idle detection prompt or tip]
──────────────────────────────────────        Total today      5:12:40
entry rows                                    entry rows
```

- `h1[ttPageTitle]` with `tabindex="-1"`: focus lands here after a banner button removes the banner.
- Hero: `mt-1 md:hidden`, the running entry's elapsed time, `0:00:00` when stopped, `invisible` until ready. Its wrapper is `aria-hidden="true"`, because the timer bar already gives the same reading.
- Space between blocks: `mt-6`.

**Day total.** `flex items-baseline justify-between border-b border-line pb-2`.

- `<h2>`: `Total today`, `text-body font-semibold md:text-subhead`.
- Value: `duration` pipe, `font-mono text-title-2 font-medium tabular-nums text-ink`. It ticks while a timer runs, and has no live region.
- No card, no other figures beside it.

## 7. Entry row

`<ul>` with one `<li>` per row, `border-b border-line`. Rows can't be clicked in this phase, so they have no hover state.

```
Wide      ● Write proposal  Acme              Stopped: screen locked   09:05–10:47    1:42:07
          ○ Admin  General task                                        08:40–09:05    0:25:00
            No task  [Assign]                                Running   14:02–now      0:12:09

Compact   ● Write proposal                 1:42:07
            Acme
            09:05–10:47
            Stopped: screen locked
```

| Part     | Compact                                                                 | Wide                                                                                                  |
| -------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Row      | `grid grid-cols-[0.5rem_minmax(0,1fr)_auto_auto] gap-x-3 py-3`          | `md:grid-cols-[0.5rem_minmax(0,1fr)_auto_7rem_5.5rem] md:min-h-11 md:items-center md:gap-x-4 md:py-2` |
| Dot      | Centered on the first line                                              | Centered                                                                                              |
| Name     | `text-body font-medium`, `line-clamp-2`                                 | `text-subhead font-medium`, `truncate`                                                                |
| Project  | Own line, `text-subhead text-muted`                                     | After the name, same line, `text-subhead text-muted`                                                  |
| Range    | Own line, `font-mono text-footnote tabular-nums text-muted`             | Own column, right-aligned, `font-mono text-footnote`                                                  |
| Label    | Own line, `text-footnote text-muted`                                    | Own column before the range                                                                           |
| Assign   | `quiet` button in the third column, `h-11`, beside the text             | `quiet` button right after `No task`, `h-7 px-2`                                                      |
| Duration | Last column, right-aligned, `font-mono text-body tabular-nums text-ink` | `md:text-subhead`, right-aligned                                                                      |

**Large text:** two columns, the dot and the rest. Duration and Assign each get a line of their own under the label, left-aligned, and names aren't cut off.

**Project dot:** `size-2 shrink-0 rounded-full`, `aria-hidden="true"`. The project's name always stands beside it.

| Entry        | Dot                                           | Name                      | Project line         |
| ------------ | --------------------------------------------- | ------------------------- | -------------------- |
| In a project | Filled with `project.color` (a style binding) | Task name                 | Project name         |
| General task | Hollow: `border border-muted`                 | Task name                 | `General task`       |
| Unassigned   | None; the column stays empty                  | `No task` in `text-muted` | none; Assign instead |

**Label**

| Case               | Copy                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------- |
| Running            | `Running` in `font-medium text-signal`; the range ends in `now`                                                |
| `locked`           | `Stopped: screen locked`                                                                                       |
| `idle`             | `Stopped: no activity`                                                                                         |
| `sleep`            | `Stopped: asleep`                                                                                              |
| `closed`           | `Stopped: Stint closed`                                                                                        |
| Began before today | `Started yesterday, 23:30` or `Started 20 Dec, 23:30`. The range starts at `00:00`, so it matches the duration |
| Two at once        | Joined with `·`, the start first                                                                               |
| `manual`, `switch` | No label                                                                                                       |

**Accessibility:** Assign has `aria-label="Assign 09:05–10:47"` and `aria-haspopup="dialog"`. Before the range and duration, put hidden words: `From`, `Duration`. Durations use the pipe, not the elapsed display, so the list isn't full of `role="timer"`. Running time isn't announced.

## 8. Away banner

On Today only. `<section aria-label="You were away">`, `rounded border border-line bg-surface p-4`, `md:flex md:items-center md:justify-between md:gap-6`. No icon, no colored edge, no way to close it other than its buttons.

**Message:** one sentence for what and when, one for why. `text-body text-ink md:text-subhead`; the first sentence is `font-semibold`. It starts with the name of the stopped entry's task, or with `Timer` if it has none. The entry can be from another day (`AwayStore.stoppedTask`). A long name is cut off after one line (`md:max-w-72` on wide); with large text it wraps in full.

| Reason   | Copy                                                            |
| -------- | --------------------------------------------------------------- |
| `locked` | `Write proposal stopped at 14:32. Screen locked for 47 min.`    |
| `idle`   | `Write proposal stopped at 14:32. No activity for 47 min.`      |
| `sleep`  | `Write proposal stopped at 14:32. Computer asleep for 47 min.`  |
| `closed` | `Write proposal stopped at 14:32. Stint was closed for 47 min.` |

- The length is `returnedAt − stoppedAt`. Under one minute: `for less than 1 min`. No `returnedAt` yet: leave out the length (`Screen locked.`, `No activity.`, `Computer asleep.`, `Stint was closed.`).
- No task: `Timer stopped at 14:32.`
- Another day: `Write proposal stopped yesterday at 17:32.` or `Write proposal stopped on 20 Dec at 17:32.`

**Buttons,** in this order:

| Variant                                              | `strong`     | `secondary`         | `quiet`         | Extra line under the message (`text-footnote text-muted`)                         |
| ---------------------------------------------------- | ------------ | ------------------- | --------------- | --------------------------------------------------------------------------------- |
| `stop`                                               | `Resume`     | `Keep the 47 min`   | `Dismiss`       | `Keep adds the 47 min to that entry.`                                             |
| `ask`                                                | `Keep going` | `Resume without it` | `Stop at 14:32` | `Keep going counts everything since 14:32. Resume starts a new entry without it.` |
| `ask`, but something else was tracked since the stop | `Resume`     | `Keep the 47 min`   | `Dismiss`       | `Keep adds the 47 min to that entry.`                                             |
| Something is running (either mode)                   | none         | `Keep the 47 min`   | `Dismiss`       | `Keep adds the 47 min to that entry.`                                             |

- Keep is limited by another entry (`keepableUntil` before `returnedAt`): `Keep the first 12 min` and `Keep adds the first 12 min to that entry.`
- Keep is hidden when `keepableUntil` is null or leaves less than one minute, and so is its extra line. While something runs, that leaves only Dismiss.
- The `ask` line names the time it counts from, never a length: the entry runs on, so the amount grows until the press. On another day: `everything since yesterday at 17:32`.
- Keep is hidden until the user is back (`returnedAt`), so it never offers a time that is still growing.
- Compact, three buttons: the first two in two equal columns, the quiet one below, its text in line with the message. That quiet button gets less space under it (`-mb-2`). One or two buttons: side by side at their own width, from the left, with the same padding on all sides. Large text: one below the other. Wide: one row, right of the message.
- A choice that fails to save: `Couldn't save. Try again.` in `text-subhead text-error` under the banner, in a permanent `role="alert"`. The banner stays. The same line covers Assign and Dismiss on Today.
- While a choice is being saved, all buttons are disabled.

**Accessibility:** a permanent `role="status"` element on Today wraps the message only; the section's content goes in and out. The buttons sit outside it, so a screen reader reads the sentence and not a run of labels. The section never takes focus by itself. After a choice, focus moves to the `h1`.

## 9. Idle detection prompt and tip

One quiet row between hairlines: `border-y border-line py-3 md:flex md:items-center md:justify-between md:gap-6`. Text `text-subhead text-ink`; buttons `mt-2 flex gap-2 md:mt-0`. No icon, no fill, no "tip" label.

| Capability          | Shown when                                        | Copy                                                                                                                              | Buttons                                                |
| ------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `prompt`            | Today has an entry, no away notice, not dismissed | `Stint can stop the timer when your screen locks or you step away.`                                                               | `secondary` `Enable idle detection`, `quiet` `Dismiss` |
| `unsupported`       | Same                                              | `This browser can't tell when your screen locks or you step away. Chrome and Edge on a computer can. Sleep is detected here too.` | `quiet` `Dismiss`                                      |
| `granted`, `denied` | Never on Today; see Settings                      |                                                                                                                                   |                                                        |

- Render nothing while `HintsStore.dismissed` is `undefined`, so a dismissed row doesn't flash.
- `<section aria-label="Idle detection">`. No live region: it isn't urgent. After Dismiss or a permission answer, focus moves to the `h1`.

## 10. Settings

`h1` `Settings`, then one section. `<h2>` `Idle time`: `text-title-2 font-semibold md:text-body`. Three blocks, in this order: idle detection, number field, radio group. Idle detection comes first because the number depends on it. They are divided by `border-t border-line py-5`, in a `max-w-prose` column. Everything saves as soon as it changes; there is no Save button.

**Number field**

| Part   | Spec                                                                                                                                                                                                                                     |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Label  | `Stop after`, `text-body font-medium md:text-subhead`, above the field                                                                                                                                                                   |
| Input  | `h-11 w-20 rounded border border-muted bg-paper px-3 text-right font-mono text-body tabular-nums text-ink hover:border-ink md:h-8 md:text-subhead`, `type="text" inputmode="numeric"`                                                    |
| Suffix | `minutes without activity`, `text-body text-muted md:text-subhead`, on the same line                                                                                                                                                     |
| Hint   | `From 2 to 60 minutes.`, `text-footnote text-muted`. Off adds `While idle detection is off, this only covers sleep and closing Stint.` Blocked and Not available add `Without idle detection, this only covers sleep and closing Stint.` |
| Error  | Replaces the hint: `Enter a whole number from 2 to 60. Still using 10 minutes.`, `text-footnote font-medium text-error`; the input's border becomes `border-error`                                                                       |

- Saves on `Enter` or when leaving the field. Errors appear then too, never while typing; they go away as soon as the value is valid.
- A rejected value stays in the field so it can be corrected. The number after "Still using" is the saved one.
- A failed save: `Couldn't save. Still using {10} minutes.`, same look.
- `aria-describedby` points to the hint or error and suffix, `aria-invalid="true"` on error, and the error element is a permanent `aria-live="polite"`.

**Radio group.** `<fieldset>`, legend `When you've been away`, same style as a label.

| Value  | Label            | Description (`text-footnote text-muted`)                                      |
| ------ | ---------------- | ----------------------------------------------------------------------------- |
| `stop` | `Stop the timer` | `Time away isn't counted. You can add it back when you return.`               |
| `ask`  | `Ask me`         | `The timer still stops. When you return, you choose if the time away counts.` |

Native radios, `size-5 accent-ink md:size-4`. The whole `<label>` is the target: `flex min-h-11 items-start gap-3 py-2`, `md:min-h-8`, `hover:text-ink`. Arrow keys move the choice, as the browser does. A failed save moves the choice back and shows `Couldn't save. Try again.` below, in the error look of the number field.

**Idle detection.** Label `Idle detection`, then the state as a word, with an 8 px dot before it.

| Capability    | Dot                    | State           | Text (`text-footnote text-muted`)                                                                             | Button                              |
| ------------- | ---------------------- | --------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `granted`     | `bg-ok`                | `On`            | `Stint can tell when your screen locks or you step away.`                                                     | none                                |
| `prompt`      | hollow, `border-muted` | `Off`           | `Turn it on to stop the timer when your screen locks or you step away.`                                       | `secondary` `Enable idle detection` |
| `denied`      | hollow, `border-muted` | `Blocked`       | `Your browser blocks idle detection for Stint. Allow it in the browser's site settings, then reload.`         | none                                |
| `unsupported` | hollow, `border-muted` | `Not available` | `Chrome and Edge on a computer can tell when your screen locks or you step away. Sleep is detected here too.` | none                                |

The state text sits in an `aria-live="polite"` element, so the answer to the permission question is read out.

## 11. Empty, loading and storage failure

**Empty Today** (`ready`, no entries): `tt-empty-state`, no total and no list.

- Heading: `Nothing tracked today`
- Text, wide: `Press Start or S. You can pick a task now or later.`
- Text, compact: `Tap Start below. You can pick a task now or later.`

No second Start button: the timer bar has it.

**Loading** (not `ready`, or settings `undefined`): the title shows at once and the rest stays blank. Normal loads finish before anyone notices, so there are no skeletons or spinners. After 400 ms, show `Loading…` in `text-subhead text-muted` where the content will be, with `@defer (on timer(400ms))`. Never show the empty state before `ready`.

**Storage failure** (`storageError`): the timer bar as in section 4. On Today, `tt-empty-state` replaces the total and the list; the banner and prompt are hidden.

- Heading: `Stint can't save time here`
- Text: `This often happens in a private window or when site data is blocked. Open Stint in a normal window, or allow site data, then reload.`

Heading in ink: the red line in the timer bar is enough. Only the bar's message is an alert, so it is read once.

## 12. Check before review

- [ ] 390 × 844: picker open upwards and fully visible, every target at least 44 px, no sideways scroll with a 60-character task name and `100:00:00` on the timer.
- [ ] Wide at 768 px and 1280 px: bar on one line, digits the largest thing on screen.
- [ ] Light and dark: Today empty, running, each banner variant, picker open; Settings with an error.
- [ ] One signal-filled button at most, on every screen.
- [ ] Reduced motion: the running dot is still, not flickering.
- [ ] 390 px at 150 % and 200 % text: no sideways scroll, no overlap, and nothing cut off except a long task name in the timer bar and the picker.
