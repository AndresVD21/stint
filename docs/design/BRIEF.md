# Design brief — Stint

Paste this brief (or the parts that matter) into every Codex design prompt. The `designer` agent checks every mockup against it before the `ui-engineer` builds it.

## 1. Personality

**A precision instrument, not a dashboard.** Think of a good stopwatch or a studio mixer: calm, dense, exact, a little tactile. The running timer is the hero; everything else is quiet until you need it.

Three words: **precise · calm · tactile**.

## 2. Anti-goals: the "generic AI app" look we avoid

Reject a mockup if it relies on any of these:

- Purple/indigo → pink/blue gradients, gradient text, glowing blurred blobs
- Glassmorphism (frosted translucent panels)
- Everything wrapped in `rounded-2xl` cards with soft drop shadows
- Rows of four identical KPI cards ("Total hours / Projects / Tasks / Revenue")
- Inter or system font with slate-500 gray text on pure white
- Emoji or "sparkle" icons; decorative icons next to every label
- Huge padding with little information; everything centered
- Pill badges on everything; "pro tip" callouts; hero banners inside an app
- Default Tailwind palette colors used as-is (`indigo-600`, `slate-*`)

## 3. Direction

| Area          | Rule                                                                                                                                                                                                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Layout**    | Timer bar is always visible (top on desktop, bottom on mobile). Content is lists and tables with hairline dividers, not card grids. Left-aligned. Real information density.                                                                                                                                 |
| **Color**     | Warm paper-like neutral background (not pure white) and near-black ink. **One signal color** (a vivid vermilion/orange) reserved for "running" state and primary action. The only other colors are **project colors**, used as small dots and bar fills. Green/red only for real status (billable, errors). |
| **Type**      | One grotesk with character for UI (candidates: General Sans, Satoshi, Manrope, Schibsted Grotesk) + one monospace with tabular figures for every time and money value (candidates: JetBrains Mono, IBM Plex Mono, Geist Mono). Big timer digits are the largest thing on the screen.                        |
| **Shape**     | One small radius (≈6 px) everywhere; borders (1 px, low contrast) instead of shadows. Shadows only on floating layers (menus, dialogs).                                                                                                                                                                     |
| **Motion**    | Only where it means something: a slow pulse on the running indicator, digits ticking, 150 ms state transitions. Respects `prefers-reduced-motion`.                                                                                                                                                          |
| **Icons**     | One thin-stroke set (Lucide or Phosphor), used sparingly — only where a word would be worse.                                                                                                                                                                                                                |
| **Dark mode** | Designed, not inverted: deep warm charcoal, not pure black; signal color slightly desaturated.                                                                                                                                                                                                              |
| **Keyboard**  | Visible shortcuts (`S` start/stop, `⌘K` switch task). Focus rings are part of the design, not an afterthought.                                                                                                                                                                                              |

### Quality references (study, don't copy)

Linear (density, keyboard-first), Things 3 (calm hierarchy), Raycast (command palette), Teenage Engineering products (instrument feel, mono numerals), Stripe Dashboard (money tables).

## 4. Starting tokens (`libs/ui/src/styles/theme.css`)

Values are a starting point; the `designer` agent updates them from approved mockups.

```css
@import 'tailwindcss';

@theme {
  /* neutrals — warm */
  --color-paper: oklch(0.985 0.006 85);
  --color-surface: oklch(0.965 0.008 85);
  --color-line: oklch(0.9 0.01 85);
  --color-muted: oklch(0.55 0.015 85);
  --color-ink: oklch(0.22 0.015 85);

  /* signal — running state & primary action */
  --color-signal: oklch(0.66 0.2 38);
  --color-signal-soft: oklch(0.93 0.05 38);

  /* status */
  --color-ok: oklch(0.62 0.13 150);
  --color-error: oklch(0.58 0.19 27);

  --font-sans: 'General Sans', ui-sans-serif, system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;

  --radius-sm: 4px;
  --radius: 6px;

  --ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
}

/* dark theme overrides the same variables under [data-theme="dark"] */
```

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
