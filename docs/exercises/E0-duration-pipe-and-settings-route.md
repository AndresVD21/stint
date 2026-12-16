# E0 — `DurationPipe` + lazy `/settings` route

**Phase:** 0 · **Time:** ~45 min · **Mode:** Guided
**Concept:** pure standalone pipes for display formatting, and lazy routes with `loadComponent`.

## Why this matters in the app

Every screen shows durations: the timer bar, the daily totals, the entry log and the reports. They all need the same `h:mm:ss` format and the same handling of odd values. Without one shared pipe, each screen formats durations its own way, and in Phase 2 the code runs again on every tick.
Settings is the last page in the nav without a route. Right now clicking it falls into the `**` wildcard and sends you back to Today. Making it lazy keeps the first download small as the app grows.

## Concept primer

### A. Pure standalone pipes

A pipe is a class with a `transform` method that turns a value into display text: `{{ value | myPipe }}`. Since Angular 19 every pipe is **standalone** by default, so you don't need an NgModule. A component that uses the pipe lists it in its own `imports` array.

Pipes are **pure** by default (`pure: true`). Angular calls `transform` again only when the input changes (a new primitive value or a new object reference). If the input hasn't changed, Angular reuses the last result.

A tiny example that has nothing to do with this app:

```ts
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'initials' })
export class InitialsPipe implements PipeTransform {
  transform(fullName: string | null | undefined): string {
    if (fullName == null) return '';
    return fullName
      .split(' ')
      .filter((word) => word.length > 0)
      .map((word) => word[0].toUpperCase())
      .join('');
  }
}
```

```ts
@Component({
  selector: 'demo-badge',
  imports: [InitialsPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span>{{ author() | initials }}</span>`, // "Ada Lovelace" -> "AL"
})
export class Badge {
  readonly author = input<string | null>(null);
}
```

**Why a pipe instead of a method call like `{{ initialsOf(author()) }}`?**
This app is zoneless and every component uses `OnPush`. Angular checks a component when one of these happens:

- a signal read in its template changes,
- one of its inputs changes,
- an event fires inside it.

Each check re-runs _every_ method call in that template, even when the method's argument is the same as last time. A pure pipe is different: each binding remembers its last input and skips `transform` when the input is the same.

This matters here. In Phase 2 the shell template changes every second while a timer runs. A method there would run on every tick for every binding, and a pure pipe runs only for the binding whose value actually changed. A pipe is also reusable across components, and you can test it with plain `new InitialsPipe()`, without TestBed.

(For a value that only one component needs, `computed()` is the other idiomatic choice. A pipe wins when many templates need the same formatting.)

Docs: [Pipes overview](https://angular.dev/guide/templates/pipes) · [`@Pipe` API](https://angular.dev/api/core/Pipe) · [`PipeTransform`](https://angular.dev/api/core/PipeTransform) · [Zoneless](https://angular.dev/guide/zoneless)

### B. Lazy routes with `loadComponent`

`component: X` is eager: `X` is bundled into the main JavaScript file that every visitor downloads. `loadComponent` takes a function that returns a dynamic `import()`. The builder turns that file into a separate **lazy chunk**, and the router downloads it the first time someone navigates there.

An unrelated example, the "about" page of some blog:

```ts
// eager: AboutPage ships in the main bundle
{ path: 'about', component: AboutPage }

// lazy: AboutPage gets its own chunk, loaded on first visit
{ path: 'about', loadComponent: () => import('./about/about-page').then((m) => m.AboutPage) }
```

Three router rules you need:

- **Order matters.** The router tries routes from top to bottom and uses the first match. `**` matches every URL, so any route after it can never be reached.
- **Paths have no leading slash** in the config (`'about'`, not `'/about'`).
- **`title`** on a route sets `document.title` after navigation (the default `TitleStrategy` does this).

**Seeing the chunk.** Run the production build and read the table it prints:

```bash
pnpm exec nx build web
```

Look at two parts of the table:

- **Initial chunk files** ends with an _Initial total_. Note the number before your change.
- **Lazy chunk files** lists one row per lazy page. The library pages show up as `index` because they are imported from a library's `index.ts`.

After your change, a new lazy row should appear for the settings page (most likely named after its file), and the Initial total should stay about the same. You can also run `pnpm exec nx serve web`, open DevTools → Network → JS and click **Settings**: a new `chunk-*.js` file loads at that moment, not before.

**Testing routes.** The exercise spec uses `RouterTestingHarness`. It boots a real router with your `appRoutes`, navigates, and lets you query the page that was rendered.

Docs: [Lazy loading routes](https://angular.dev/guide/routing/define-routes#lazily-loaded-components) · [Route order and wildcards](https://angular.dev/guide/routing/define-routes) · [Page titles](https://angular.dev/guide/routing/define-routes#page-titles) · [Testing routing](https://angular.dev/guide/routing/testing)

## Your task

### Part A — `DurationPipe`

Files:

- `libs/ui/src/lib/duration.pipe.ts` is marked `// HANDS-ON E0`. It is already exported from `libs/ui/src/index.ts`, so you can use it anywhere as `import { DurationPipe } from '@tt/ui'`.
- `libs/ui/src/lib/duration.pipe.exercise.spec.ts` holds the tests (read them, don't change the existing ones).

Contract (don't change the signatures):

```ts
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(seconds: number | null | undefined): string;
}
```

The stub has an `// eslint-disable-next-line @typescript-eslint/no-unused-vars` line above `transform`, so lint passes while `seconds` is unused. **Delete that line (and the `HANDS-ON` comment) once you implement the method.** Otherwise ESLint warns about an unused disable directive.

### Part B — lazy `/settings` route

Files:

- `apps/web/src/app/app.routes.ts` has the marker `// HANDS-ON E0 — add the lazy /settings route here`. Write your route there and delete the marker.
- The page already exists: `SettingsPage` in `apps/web/src/app/settings/settings-page.ts`. You don't need to edit it.
- `apps/web/src/app/app.routes.exercise.spec.ts` holds the tests.

Contract: a `Route` in `appRoutes` with path `settings` that lazy-loads `SettingsPage` and has the title `Settings · Stint`.

## Acceptance criteria

Part A, from `duration.pipe.exercise.spec.ts`:

- [x] `6127` → `"1:42:07"`
- [x] `59` → `"0:00:59"` (minutes and seconds are always two digits, hours are not padded)
- [x] `0` → `"0:00:00"`
- [x] `36000` → `"10:00:00"`
- [x] `360000` (100 h) → `"100:00:00"` (hours never wrap into days)
- [x] `90.9` → `"0:01:30"` (fractions are floored)
- [x] a negative number → `"0:00:00"`
- [x] `null` → `""`
- [x] `undefined` → `""`
- [x] `NaN` → `""`

Part A, final step (do it after the spec is green; checked in review):

- [x] The timer bar in `apps/web/src/app/app.html` uses the `duration` pipe instead of the hard-coded `0:00:00`. The existing `apps/web/src/app/app.spec.ts` test "shows the timer bar" still passes.
- [x] You added **one test of your own** to `duration.pipe.exercise.spec.ts` for a case you choose. Pick a boundary the given tests don't cover.

Part B, from `app.routes.exercise.spec.ts`:

- [x] `appRoutes` has a route with path `settings`
- [x] it uses `loadComponent`, not `component`, so the page is lazy
- [x] its title is `Settings · Stint`
- [x] it is declared before the `**` wildcard
- [x] navigating to `/settings` renders the "Settings" heading

Part B, final step (checked in review):

- [x] `pnpm exec nx build web` shows a new lazy chunk for the settings page, and the Initial total stays about the same.

Run:

```bash
pnpm exec nx run ui:exercise     # Part A
pnpm exec nx run web:exercise    # Part B
pnpm exec nx run-many -t lint test build   # must stay green
```

## Hints

### Part A — `DurationPipe`

<details><summary>Hint 1 — direction</summary>

Split the problem into steps and solve them in this order:

1. Decide what counts as "no value" and return early.
2. Turn whatever number is left into one clean, whole, non-negative number of seconds.
3. Split that number into hours, minutes and seconds. Two of these units "wrap around" and one never does. Which one?
4. Format the result. Only some of the parts need padding.

Watch the order of steps 1 and 2. Some odd inputs mean "show nothing", and others mean "show zero".
</details>

<details><summary>Hint 2 — the API to use</summary>

- `Number.isNaN(x)` is true only for `NaN`. The loose check `x == null` matches both `null` and `undefined`.
- Careful: `0` is falsy. A check like `if (!seconds)` treats zero as "no value", but zero must show `0:00:00`.
- `Math.floor` drops the fraction. `Math.max(a, b)` clamps a number to a minimum.
- The remainder operator `%` gives you "what is left over" after taking out whole hours or whole minutes.
- `String(n).padStart(2, '0')` turns `7` into `"07"`.
- In the template, add `DurationPipe` to the component's `imports` array, then write `{{ someNumber | duration }}`. There is no timer state yet, so a literal number of seconds is fine for now. Phase 2 will feed it a signal.

</details>

<details><summary>Hint 3 — the shape of the solution (no full code)</summary>

`transform` is about five short statements:

1. A guard that returns `''` for the three "no value" inputs.
2. One `const` holding the cleaned-up total: floored and never below zero.
3. Hours: the total divided by the seconds in an hour, rounded down. Don't take a remainder here, so 100 hours stays 100.
4. Minutes: the seconds left after removing whole hours, divided by 60, rounded down. Seconds: what is left after removing whole minutes.
5. One template literal joining the three parts with `:`, padding only minutes and seconds.

A small helper for the padding (a local arrow function or a private method) keeps the return line readable.
</details>

### Part B — lazy `/settings` route

<details><summary>Hint 1 — direction</summary>

You don't have to invent anything new. Look at the four routes already in `app.routes.ts`: yours follows the same pattern. Then think about _where_ in the array it goes, and why the marker comment sits exactly there.
</details>

<details><summary>Hint 2 — the API to use</summary>

- A `Route` here needs three properties: `path`, `title` and `loadComponent`.
- `loadComponent` is a function returning a Promise of the component class. `import('…')` returns a Promise of the _module_, so you pick the class out of the module with `.then(...)`.
- The other pages come from libraries (`@tt/feature-…`). `SettingsPage` lives inside the app, so its import path is relative to `app.routes.ts`, starting with `./`.

</details>

<details><summary>Hint 3 — the shape of the solution (no full code)</summary>

It is one object literal placed directly above the `**` route, in place of the marker comment:

- the path: the word from the URL, without a slash,
- the title: copied exactly from the acceptance criteria (note the `·` middle dot),
- the loader: an arrow function that dynamically imports the settings page file (no `.ts` extension) and returns its `SettingsPage` export.

Then run the build and find your new lazy chunk.
</details>

## Stretch (optional)

1. Write a second spec for the pipe that renders it inside a tiny host component with `TestBed`. Give the host a `signal` of seconds, change the signal, and check that the DOM updates. This is the zoneless way to test a pipe in a real template.
2. In `pnpm exec nx serve web`, watch the Network tab while you click **Settings** for the first time and then a second time. When does the chunk download, and does it download again? Then read about [`withPreloading(PreloadAllModules)`](https://angular.dev/api/router/withPreloading) and explain in one sentence what it would change, and why this app might not want it yet.

## Compare with (added after review)

Reviewed and approved on 2026-12-16. The exercise specs now run in CI as `libs/ui/src/lib/duration.pipe.spec.ts` and `apps/web/src/app/app.routes.spec.ts`.

### Your solution, in short

- **Pipe:** a guard (`seconds == null || Number.isNaN(seconds) || !Number.isFinite(seconds)`) returns `''`, an early return turns negatives into `0:00:00`, then hours, minutes and seconds are each floored from the raw input and padded with `padStart`. You added your own tests for 3599 / 3600 (both sides of the hour boundary) and for `Infinity`, which caught a real gap the given tests missed.
- **Route:** one `loadComponent` object above `**`, with a relative dynamic import. The build shows a separate `settings-page` lazy chunk, and the Initial total did not grow.
- **Timer bar:** `{{ 0 | duration }}` with `DurationPipe` in `App.imports`. Phase 2 replaces the literal with a signal.

### Alternative A: normalize once, then split

```ts
transform(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '';

  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  return `${h}:${pad(m)}:${pad(s)}`;
}
```

Trade-offs compared with your version:

- **One cleaning step.** `total` is whole and never negative, so the separate `if (seconds < 0)` and the three scattered `Math.floor` calls disappear, along with the `hours` / `hoursFixed` naming split. Every line below `total` can trust its input.
- **Shorter guard.** `Number.isFinite(NaN)` is `false`, so `!Number.isFinite` already covers `NaN` and both infinities. Your explicit `Number.isNaN` reads more literally, which some teams prefer; it is redundant, not wrong.
- **What it costs.** The clamp `Math.max(0, …)` hides the "negatives show zero" rule inside an expression. Your early return states that rule as its own line, which is easier to spot when reading. Both are tested by the `-5` case, so either is safe.

### Alternative B: default export for the lazy page

If `settings-page.ts` used `export default class SettingsPage`, the route could drop the `.then`:

```ts
{ path: 'settings', title: 'Settings · Stint', loadComponent: () => import('./settings/settings-page') }
```

The router unwraps `default` for you. It is shorter, but this codebase uses named exports everywhere (libraries re-export pages from `index.ts`, and a library can have only one default export), so your `.then((m) => m.SettingsPage)` matches the other four routes. Consistency wins here.
