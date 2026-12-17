# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Operations engineers, agricultural meteorology analysts, and government/enterprise teams using the QingTongxia DeepSeek Harness (DSH) workspace to run multi-turn AI conversations, inspect tool trajectories and code artifacts, and operate domain workbenches (GIS parcel maps, weather telemetry, growth monitoring, and knowledge governance).

## Product Purpose

Provide a durable, high-trust AI agent workbench that pairs structured multi-turn conversation and tool execution with domain-specific analytical panels while maintaining clear visual hierarchy during long operational sessions and executive demonstrations.

## Positioning

A plugin-composed Cordis agent workbench with native session replay, inspectable tool runs, and integrated agricultural/meteorological GIS workbenches—combining daily operational clarity with command-center technical presence.

## Operating Context

Used primarily in Chromium-based desktop browsers (`apps/web`) and the packaged desktop shell (`apps/desktop`) across standard office monitors, wide displays, and demonstration screens. Sessions involve reading dense Markdown reports, code blocks, JSON/tool outputs, tabular weather/crop metrics, and interactive map layers.

## Capabilities and Constraints

- Preserve existing DSH conversation, sidebar, right-sidebar, settings, and agricultural workbench layout structures and interaction contracts.
- All styling uses CSS Modules + `clsx` backed by `packages/client/ui-theme` (`--dsw-*` static scale and `--dsw-alias-*` semantic aliases). No Tailwind or external UI component libraries.
- Feature stylesheets consume `--dsw-alias-*` / `--dsw-specific-*` tokens only (enforced by `packages/client/ui-theme/tests/color-tokens.client.spec.ts`).
- Neutral borders and elevation strokes follow DSH's `0.5px` hairline and shadow contract (`elevation-styles.client.spec.ts`), `corner-shape: round` pairing for circles/pills, and `font-weight <= 500` in feature CSS.
- Both dark (default) and light palettes remain fully usable with accessible contrast.

## Brand Commitments

- Default visual identity: **Precision Industrial / Palantir Command Console in Classic Tech Blue** (`#0A1C3A` base, `#102A54` panels, `#00D4FF` electric cyan accent).
- Existing product copy remains locale-owned through typed i18n dictionaries.

## Product Principles

- Operational clarity over decorative flourish: every hairline, glow, and accent must separate surfaces or signal state.
- Precision through restraint: high-contrast ice-white text on deep tech blue, crisp `0.5px` luminous seams, and disciplined elevation tiers.
- Single source of visual truth: express the visual identity primarily through `ui-theme` tokens so all 60+ client plugins inherit a coherent command-console skin automatically.
- Familiar ergonomics: preserve DSH's established layout geometry, keyboard focus rings, and interactive affordances.

## Accessibility & Inclusion

- Body and secondary text meet WCAG AA contrast (`>= 4.5:1`); large text and UI controls meet `>= 3:1` in both dark tech-blue and cool-blue light palettes.
- Keyboard focus rings remain unmistakably visible; hover effects stay gated under `@media (hover: hover)`; reduced-motion preferences are respected.
