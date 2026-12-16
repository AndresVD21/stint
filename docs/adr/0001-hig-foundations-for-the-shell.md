# ADR 0001: Apple HIG as the foundation of the app shell

- Status: accepted
- Date: 2026-12-16
- Area: design (`docs/design/BRIEF.md`, `libs/ui`, `apps/web` shell)

## Context

The Phase 0 shell followed the brief's personality (precise · calm · tactile) but a review against Apple's Human Interface Guidelines found real problems: on a phone, two of the five sections were hidden in a sideways-scrolling header; nav links, the theme button and the wordmark were 20 to 28 px tall, under the 44 px touch target; secondary text on `surface` reached only 4.4:1 and white text on `signal` 3.3:1; the timer bar scrolled away on wide screens although the brief says it is always visible; there was no type scale, no safe-area handling, no skip link, and the theme ignored OS changes.

## Decision

Use the HIG as the structural foundation and keep the brief's personality in the content layer:

1. **Navigation:** a bottom tab bar on compact screens (icon + label, five sections); one row in a sticky header on wide screens. One `<nav>` element restyled by breakpoint, so there is one accessible landmark.
2. **Timer bar:** sticky under the header on wide screens; a floating accessory above the tab bar on compact screens.
3. **Material:** bars that float over scrolling content use one translucent `material-bar`, opaque under "reduce transparency". This narrows the brief's "no glassmorphism" anti-goal to the content layer instead of dropping it.
4. **Tokens:** a role-based type scale after Apple's text styles; `muted` and `signal` darkened in light mode to pass 4.5:1; `radius-float` and `shadow-float` for floating layers only; `prefers-contrast: more` overrides.
5. **Appearance:** follow the OS until the user chooses. The HIG advises against an app-specific appearance switch; we keep the existing theme button (a tested feature), and it only overrides the OS once pressed.

## Consequences

- Phase 2+ screens build on `h1[ttPageTitle]`, `tt-icon`, the role type tokens and the two layers; mockups are checked against the updated brief.
- Feature content must leave room for the compact floating layer (`main` already pads for it).
- A "Use system appearance" option in Settings would remove the last HIG deviation; consider it when Settings is built.
