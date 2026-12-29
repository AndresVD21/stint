# Design brief — Stint

Paste this brief (or the parts that matter) into every Codex design prompt. The `designer` agent checks every mockup against it before the `ui-engineer` builds it.

## 1. Personality

**A precision instrument, not a dashboard.** Think of a good stopwatch or a studio mixer: calm, dense, exact, a little tactile. The running timer is the hero; everything else is quiet until you need it.

Three words: **precise · calm · tactile**.

**Foundations: Apple's Human Interface Guidelines** (ADR 0001). Navigation, controls, type scale, touch targets, contrast and materials follow the HIG, so the app feels at home on a Mac and an iPhone. The personality lives in the content layer: the type pairing, the warm paper and ink, the one signal color, the mono digits and the `stint.` wordmark. Familiar structure, unmistakable details.

## 2. Anti-goals: the "generic AI app" look we avoid

Reject a mockup if it relies on any of these:

- Purple/indigo → pink/blue gradients, gradient text, glowing blurred blobs
- Glassmorphism in the content layer: frosted cards, panels or dialogs. The only translucent surface is the `material-bar` on bars that float over scrolling content (header, tab bar, timer accessory), and it turns opaque under "reduce transparency"
- Everything wrapped in `rounded-2xl` cards with soft drop shadows
- Rows of four identical KPI cards ("Total hours / Projects / Tasks / Revenue")
- Inter or system font with slate-500 gray text on pure white
- Emoji or "sparkle" icons; decorative icons next to every label
- Huge padding with little information; everything centered
- Pill badges on everything; "pro tip" callouts; hero banners inside an app
- Default Tailwind palette colors or sizes used as-is (`indigo-600`, `slate-*`, `text-sm`); use the role tokens
- Navigation that scrolls sideways or hides sections off-screen on a phone
- Touch targets under 44 × 44 px on compact screens (28 px minimum on wide screens), text under 12 px, or state shown by color alone

## 3. Direction

| Area                | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Layout**          | Two layers. A floating layer (sticky header, tab bar, timer bar) over a content layer of lists and tables with hairline dividers, not card grids. Left-aligned, real information density. Content respects the safe areas (`viewport-fit=cover`, `env(safe-area-inset-*)`).                                                                                                                                                                        |
| **Navigation**      | Wide (≥ 768 px): one row in the sticky header (wordmark, five sections, theme button). Compact: a bottom **tab bar** with icon + one-word label for all five sections (Today, Projects, Entries, Reports, Settings), never more than five; the header keeps only the wordmark and the theme button. Tabs navigate, they never act. The current section shows by weight and color together, plus `aria-current="page"`.                             |
| **Timer bar**       | Always visible. Wide: the second row of the sticky header, digits at `text-timer` (40 px), the largest thing on screen. Compact: a floating **accessory** just above the tab bar (like a now-playing bar), `radius-float`, hairline and `shadow-float`. On compact screens the page title is larger than the accessory digits; the Today screen carries hero digits from Phase 2.                                                                  |
| **Color**           | Warm paper-like neutral background (not pure white) and near-black ink. **One signal color** (vermilion) reserved for "running" state and primary action. The only other colors are **project colors**, used as small dots and bar fills. Green/red only for real status (billable, errors). Every text pair reaches 4.5:1 in both themes (table in section 4).                                                                                    |
| **Type**            | Schibsted Grotesk for UI, JetBrains Mono with tabular figures for every time and money value. Sizes come from the role scale after Apple's text styles: body 17 px on compact screens, subhead 15 px on wide ones, caption 12 px as the floor; titles are large and bold on compact screens, one step smaller on wide ones (`h1[ttPageTitle]`). Sizes are in rem, so they follow the browser's text size. No light or thin weights for small text. |
| **Shape**           | One small radius (6 px) for controls and content. `radius-float` (14 px) only on floating layers that sit away from the edges (timer accessory, later menus and popovers). Borders (1 px, low contrast) instead of shadows; `shadow-float` only on floating layers.                                                                                                                                                                                |
| **Motion**          | Only where it means something: a slow pulse on the running indicator, digits ticking, 150 ms state transitions. Respects `prefers-reduced-motion`.                                                                                                                                                                                                                                                                                                 |
| **Icons**           | One line set in `tt-icon` (24 px grid, 1.75 px round stroke), used where a word alone would be worse: the compact tab bar and icon-only buttons. Icon-only buttons carry a visually hidden label and a `title`. A filled shape marks an "on" state.                                                                                                                                                                                                |
| **Appearance**      | Follows the OS (light or dark) until the user chooses with the theme button; the choice is saved and wins. Dark is designed, not inverted: deep warm charcoal, not pure black; signal slightly desaturated. `prefers-contrast: more` strengthens hairlines and secondary text in both themes.                                                                                                                                                      |
| **Keyboard & a11y** | Visible shortcuts (`S` start/stop, `⌘K` switch task). Focus rings (2 px signal, 2 px offset) are part of the design. A "Skip to content" link comes first. Every region and icon-only control has an accessible name.                                                                                                                                                                                                                              |

### Quality references (study, don't copy)

Apple's Human Interface Guidelines (structure, sizes, materials), Linear (density, keyboard-first), Things 3 (calm hierarchy), Raycast (command palette), Teenage Engineering products (instrument feel, mono numerals), Stripe Dashboard (money tables).

## 4. Tokens (`libs/ui/src/styles/theme.css`)

The `designer` agent updates them from approved mockups. Use the Tailwind utilities they generate (`bg-paper`, `text-muted`, `text-body`, `rounded-float`, `shadow-float`, `h-tabbar` ...), never raw values.

| Token               | Light                   | Dark                   | Role, contrast                                                   |
| ------------------- | ----------------------- | ---------------------- | ---------------------------------------------------------------- |
| `paper`             | `oklch(0.985 0.006 85)` | `oklch(0.2 0.008 70)`  | Page background                                                  |
| `surface`           | `oklch(0.965 0.008 85)` | `oklch(0.24 0.009 70)` | Selected nav item, wells                                         |
| `line`              | `oklch(0.9 0.01 85)`    | `oklch(0.32 0.01 70)`  | Hairlines (decorative)                                           |
| `muted`             | `oklch(0.52 0.015 85)`  | `oklch(0.68 0.012 80)` | Secondary text: 5.3:1 / 6.3:1 on paper, 5.0:1 / 5.7:1 on surface |
| `ink`               | `oklch(0.22 0.015 85)`  | `oklch(0.94 0.008 85)` | Primary text: 16.6:1 / 15.3:1                                    |
| `signal`            | `oklch(0.57 0.19 36)`   | `oklch(0.7 0.17 40)`   | Running state, primary action, focus ring: 4.7:1 / 6.4:1 as text |
| `on-signal`         | `oklch(0.99 0.005 85)`  | `oklch(0.18 0.01 70)`  | Text on signal fills: 4.7:1 / 6.6:1                              |
| `signal-strong`     | `oklch(0.52 0.18 36)`   | `oklch(0.75 0.16 40)`  | Hover and press of a signal fill: `on-signal` 5.8:1 / 7.9:1      |
| `error`             | `oklch(0.56 0.19 27)`   | `oklch(0.68 0.16 27)`  | Error text: 4.9:1 / 5.9:1 on paper, 4.6:1 / 5.3:1 on surface     |
| `signal-soft`, `ok` | see file                | see file               | Tints and status dots only, never text                           |

Type roles (rem, line height in the file): `caption` 12 · `footnote` 13 · `subhead` 15 · `body` 17 · `title-2` 22 · `title` 28 · `large-title` 34 · `timer` 40 px.

Other tokens: `radius-sm` 4 px, `radius` 6 px, `radius-float` 14 px; `shadow-float`; `ease-out`, `duration-fast` 150 ms; `spacing-tabbar` 56 px. The `material-bar` utility (in `apps/web/src/styles.css`) is the only translucent surface.

Every time and money value uses `font-mono tabular-nums`.

## 5. Screens, by phase

| Phase | Screens to mock up in Codex                                                                 |
| ----- | ------------------------------------------------------------------------------------------- |
| 0     | App shell (nav + persistent timer bar), empty states, light + dark                          |
| 2     | Timer: idle, running, task picker open (`⌘K`), "You were away" banner, today's entries list |
| 3     | Projects list with today/week totals; project detail with tasks and rate                    |
| 4     | Entry log grouped by day; inline edit row; manual entry dialog                              |
| 5     | Reports: range picker, per-day bar chart, project → task breakdown, billing panel, export   |
| Any   | Settings (rate, currency, week start, rounding, idle threshold)                             |

Save each approved mockup as `docs/design/mockups/phase-N/<screen>.html` (plus a PNG screenshot).

## 6. Codex prompt template

```
You are designing one screen of Stint, a time-tracking web app. The wordmark is `stint.` in lowercase monospace with the dot in the signal color.

<paste sections 1–4 of docs/design/BRIEF.md>

Screen: <name>
Purpose: <what the user does here, in one sentence>
Content: <the real data shown, with realistic sample values: project names, durations like 01:42:07, amounts like $1,240.00>
States to show: <e.g. empty, running, hover/focus on one row>

Output: one self-contained HTML file using Tailwind v4 utility classes and ONLY the
tokens above (no default Tailwind palette colors, no component libraries, no images).
Include light and dark versions side by side. Use semantic HTML and real labels.
Before finishing, check the result against the anti-goals list and fix any violation.
```
