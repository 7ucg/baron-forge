---
name: ui-design
description: "UI/UX/layout decisions for Baron's own apps (Flutter, React, Rust/Tauri desktop). Dispatches to the right already-installed design skill/tool instead of re-deriving design rules — use before building or restyling any screen, component, or dashboard."
---

# ui-design

Generic UI/UX/visual-design rulebooks already exist as separate installed skills (see table below) — reading all of them in depth here would duplicate thousands of lines for no gain. This skill's job is narrower: route the task to the right one, and add the parts specific to Baron's own stack that none of them cover.

## Dispatch — pick the narrowest fit

| Task | Use |
|------|-----|
| New visual design / canvas prototype from scratch | `frontend-design` skill, or `superdesign` for an explorable canvas |
| Flutter screen/widget (layout, state wiring) | `flutter-skills:flutter-screen`, `flutter-skills:flutter-feature`; architecture rules: `flutter:flutter-architecture`, `flutter:design-system-structure`, `flutter:adaptive-layout` |
| React/web component or page | `frontend-design` for the visual pass, then this project's own `fullstack` skill for the React conventions already in the repo |
| Chart, graph, dashboard, KPI tile | `dataviz` skill — has a validated accessible color palette and form heuristics, don't invent your own |
| Spacing, typography, color system, forms, motion, empty states, a11y details | `vectorlab-ux-skills` — one focused skill per concern (`spacing`, `typography`, `colour-palette`, `forms`, `motion`, `empty-states`, `anti-slop`, etc.) |
| Design tokens / theme (light+dark, brand colors) | `ui-theme-designer` skill, or `anthropic-skills:theme-factory` |
| Structured design critique / handoff doc for others | `design:design-critique`, `design:design-handoff`, `design:accessibility-review` |
| Visual QA of a running app (screenshot, click-through) | `browser-use` (web) or the project's `run` skill to launch it, then look at the result — don't guess from code alone |

Load the matching skill before writing CSS/widget code from memory. If two skills overlap (e.g. `frontend-design` and `superdesign` for a prototype), default to whichever the user already has open or named; otherwise `frontend-design` for a one-shot page, `superdesign` for something iterated on visually over several turns.

## Tools — current landscape (checked 2026-12)

- **Figma** stays the default handoff tool — token-based design systems, real-time collaboration, the format most clients/designers already use. Use it when Baron needs to exchange a design with someone else, not as a step in a solo build.
- **Penpot** is the credible open-source/self-hosted alternative when a client file can't go through a third party (compliance, or Baron just wants to own the file).
- For a prototype that only needs to exist as code, skip both and go straight to `superdesign`/`frontend-design` — no round-trip through an external tool is needed for work nobody but Baron reviews.
- **Flutter**: Material 3 and Cupertino widget catalogs are the baseline component library — don't hand-roll a widget Flutter already ships. `dart-flutter:flutter-add-widget-preview` gives a fast visual-iteration loop without a full rebuild.
- **React/web**: Tailwind for utility styling, shadcn/ui (Radix-based, copy-in not a dependency) for accessible unstyled-by-default primitives — matches the "installed dep / stdlib before new code" reuse order from `operator`. Don't add a component library when shadcn already covers the primitive.
- **Color/contrast check**: use `vectorlab-ux-skills:colour-palette`'s 60-30-10 rule plus a contrast check before shipping a palette — don't eyeball it.

## What this skill does NOT do

No new design-rule content lives here — that's the job of the skills it dispatches to, and duplicating it would drift out of sync with them. If a dispatched skill is missing or disabled, say so and ask whether to install it rather than inventing the rules inline.
