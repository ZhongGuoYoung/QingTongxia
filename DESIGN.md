---
name: DSH Precision Tech-Blue Command Console
description: Precision industrial Palantir-inspired command console visual skin in Classic Tech Blue for DeepSeek Harness.
colors:
  command-canvas: "#0a1c3a"
  rail-abyss: "#081731"
  panel-layer-1: "#102a54"
  panel-layer-2: "#153466"
  panel-layer-3: "#1b407a"
  electric-cyan: "#00d4ff"
  signal-blue: "#38bdf8"
  cobalt-pulse: "#258bff"
  ice-ink-primary: "#edf5ff"
  ice-ink-secondary: "#a9c5e8"
  ice-ink-tertiary: "#7399c9"
  ink-on-cyan: "#051226"
  telemetry-success: "#10e5a1"
  telemetry-warn: "#ffb830"
  telemetry-error: "#ff5a6e"
  telemetry-done: "#a78bfa"
  light-canvas: "#f3f7fc"
  light-sidebar: "#e9f1fb"
  light-surface: "#ffffff"
  light-brand: "#0d5bd9"
  light-ink-primary: "#0c1e38"
  light-ink-secondary: "#3b5678"
typography:
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"
    fontSize: "20px"
    fontWeight: 500
    lineHeight: 1.4
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.71
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.54
  code:
    fontFamily: "'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.72
rounded:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  panel: "28px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.electric-cyan}"
    textColor: "{colors.ink-on-cyan}"
    rounded: "{rounded.sm}"
    padding: "6px 14px"
  button-primary-hover:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.ink-on-cyan}"
  composer-card:
    backgroundColor: "{colors.panel-layer-1}"
    textColor: "{colors.ice-ink-primary}"
    rounded: "{rounded.panel}"
    padding: "8px 0 0"
  code-card:
    backgroundColor: "{colors.rail-abyss}"
    textColor: "{colors.ice-ink-primary}"
    rounded: "{rounded.lg}"
    padding: "10px 18px"
  sidebar-rail:
    backgroundColor: "{colors.rail-abyss}"
    textColor: "{colors.ice-ink-primary}"
    padding: "6px 8px"
---

# Design System: DSH Precision Tech-Blue Command Console

## Overview

**Creative North Star: "The Precision Blue Command Deck"**

This design system translates Palantir-grade operational rigor into a Classic Tech Blue command console without altering DeepSeek Harness's proven conversation and workbench layout. Instead of flat charcoal or gaudy 2018-era dashboard ornaments (corner brackets, heavy neon boxes, tiled grids), technical authority comes from disciplined navy-blue surface stepping, razor-sharp `0.5px` luminous cyan-blue hairlines, ice-white typography, and deliberate electric-cyan focal points.

Every surface sits on a clear depth ladder from the recessed sidebar rail (`#081731`) and primary command canvas (`#0A1C3A`) up through raised interactive modules (`#102A54` → `#153466` → `#1B407A`). Electric Cyan (`#00D4FF`) is strictly rationed for primary actions, active focus, live selection, and telemetry emphasis so the interface stays authoritative and comfortable across multi-hour operational sessions.

**Key Characteristics:**
- Deep Classic Tech Blue stepped canvas (`#0A1C3A`) with cool-blue tinted neutral scale — zero muddy warm grays.
- Crisp `0.5px` translucent cyan-blue hairlines (`rgba(56, 189, 248, 0.14–0.36)`) separating panels, inputs, code cards, and sidebar rails.
- Electric Cyan (`#00D4FF`) primary accent paired with deep navy ink (`#051226`) for AAA contrast on filled controls.
- Cohesive cool-blue light mode (`#F3F7FC` canvas, `#E9F1FB` rail, `#0D5BD9` cobalt accent) for bright environments.

## Colors

A precision navy-blue tonal hierarchy anchored by electric cyan telemetry accents and cool ice-white inks.

### Primary
- **Electric Cyan** (`#00d4ff`): Primary buttons, active switches/checkboxes, active focus accents, and live command indicators in dark mode.
- **Signal Blue** (`#38bdf8`): Links, hover transitions, active tabs, and luminous hairline tinting.
- **Cobalt Pulse** (`#258bff`): Secondary info accents, trajectories, and light-mode primary cobalt (`#0d5bd9`).

### Neutral (Dark Command Palette — Default)
- **Rail Abyss** (`#081731`): Left sidebar rail, recessed code block wells, and deep telemetry surfaces.
- **Command Canvas** (`#0a1c3a`): Primary conversation and workbench page canvas, boot background.
- **Panel Layer 1** (`#102a54`): Composer card, user message bubbles, primary raised cards, and input containers.
- **Panel Layer 2** (`#153466`): Nested cards, code block headers, hover cards, and active selection fills.
- **Panel Layer 3** (`#1b407a`): Highest inline controls, tooltips, active sidebar items, and interactive hover surfaces.
- **Ice Ink Primary** (`#edf5ff`): Primary text (~14.5:1 on `#0A1C3A`).
- **Ice Ink Secondary** (`#a9c5e8`): Secondary labels, metadata, and subtitles (~8.9:1 on `#0A1C3A`).
- **Ice Ink Tertiary** (`#7399c9`): Captions, timestamps, muted icons (~5.2:1 on `#0A1C3A`).

### Semantic Telemetry
- **Telemetry Success** (`#10e5a1`): Healthy status dots, completed checks, added diff markers.
- **Telemetry Warn** (`#ffb830`): Advisory notices, weather alerts, pending approvals.
- **Telemetry Error** (`#ff5a6e`): Failures, severe alerts, deleted diff markers.
- **Telemetry Done** (`#a78bfa`): Completed agent/tool states.

### Named Rules
**The Rationed Cyan Rule.** Never wash large surfaces in saturated cyan. Reserve `#00D4FF` for primary actions, focus indicators, active tab accents, and `0.5px` luminous strokes; keep 85%+ of pixels in stepped command blues (`#081731`–`#1B407A`).
**The Blue-Tinted Hairline Rule.** In dark mode, borders and separators always use cool cyan-blue alpha (`rgba(56, 189, 248, ...)` / `rgba(125, 211, 252, ...)`), never flat gray or opaque white.

## Typography

**Body / UI Font:** System sans stack (`-apple-system`, `Segoe UI`, `PingFang SC`, `Microsoft YaHei`, `sans-serif`) for crisp CJK + Latin legibility at dense workbench scales.
**Code / Telemetry Font:** `'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas, Menlo` with `font-variant-numeric: tabular-nums` on numerical readouts, timestamps, and badges.

### Hierarchy
- **Headline** (`500`, `20px / 28px`): Workbench and page titles.
- **Body / Conversation** (`400`, `14px / 24px`, user-scalable `10–22px`): Chat prose and Markdown output.
- **UI Label / Controls** (`500`, `13px / 20px`): Sidebar items, tabs, buttons, form controls (`font-weight <= 500` in feature CSS).
- **Code / Telemetry** (`400`, `11px–12px / 19px`): Code cards, tool logs, JSON trees, terminal outputs.

## Layout

Preserves DSH's three-column `AppFrame` grid (`sidebarCol` + `centerCol` + optional `rightSidebar`), responsive drawer collapse, and `ui-agri-scene` workbench grids without structural changes. Spacing follows `4px / 8px / 12px / 16px / 24px` rhythm.

## Elevation & Depth

Surfaces separate through stepped navy luminance plus a `0.5px` luminous cyan-blue stroke inside DSH's elevation shadow tokens (`--dsw-elevation-stroke`, `--dsw-elevation-panel`, `--dsw-elevation-prominent`, `--dsw-elevation-soft`), paired with deep abyss drop shadows (`rgba(2, 10, 24, 0.36–0.52)`) and subtle inner/outer cyan edge definition on key command surfaces (composer card, active sidebar selection, elevated menus).

- **Translucent Menus:** `rgba(12, 32, 66, 0.78)` dark / `rgba(246, 250, 255, 0.82)` light paired with `backdrop-filter: blur(40px) saturate(150%)`.
- **Ambient Canvas Depth:** A restrained top-edge radial tech-blue illumination on `body[data-ds-dark-theme]` (`radial-gradient` from `rgba(0, 212, 255, 0.08)` fading cleanly into `#0A1C3A`) adds depth without distracting from prose or maps.

## Shapes

Retains DSH's unified superellipse radius scale (`4px` xs, `8px` sm, `12px` md, `16px` lg, `20px` xl, `28px` panel) and `corner-shape: round` on circular/pill controls. Hairline strokes remain `0.5px` everywhere neutral borders appear.

## Components

- **Primary Button (`ui-primitives/Button`):** Electric Cyan fill (`#00D4FF`) with deep navy ink (`#051226`), subtle cyan glow hover (`#38BDF8`), crisp keyboard focus ring.
- **Composer Card (`ui-conversation/InputBar`):** Panel Layer 1 (`#102A54`) with luminous `0.5px` cyan-blue stroke, soft abyss elevation, and an electric-cyan stroke brighten on `:focus-within`.
- **User Message Bubble (`ui-primitives/UserMessageBubble`):** Stepped Panel Layer 1 (`#102A54`) with subtle `0.5px` hairline border (`--dsw-alias-border-l2`) for crisp separation from assistant prose.
- **Code Card (`ui-primitives/CodeCard`):** Recessed Rail Abyss (`#081731`) body, Panel Layer 1 (`#102A54`) header strip with `0.5px` bottom divider and crisp syntax colors tuned for deep tech blue.
- **Sidebar Rail (`ui-sidebar/SidebarRoot`):** Rail Abyss (`#081731`) column with `0.5px` luminous right seam (`--dsw-alias-border-l3`) and precision active-item highlight.
- **Agricultural Workbench (`ui-agri-scene`):** Inherits all tech-blue alias tokens, with high-contrast layer count badges (`--dsw-alias-label-primary-foreground`), refined active mode tabs, and crisp glass HUD pills over Leaflet maps.

## Do's and Don'ts

### Do:
- **Do** route every feature color through `--dsw-alias-*` and `--dsw-specific-*` tokens owned by `packages/client/ui-theme`.
- **Do** pair `--dsw-alias-brand-primary` fills with `--dsw-alias-label-primary-foreground` so dark-mode cyan buttons/badges keep `>= 10:1` contrast.
- **Do** keep transitions crisp (`150–200ms`, `cubic-bezier(0.4, 0, 0.2, 1)`) and strictly state-driven.

### Don't:
- **Don't** add corner-bracket decals, animated radar sweeps, repeating background grids over prose, or neon text shadows.
- **Don't** hardcode hex/rgb colors or `--dsw-static-*` variables in feature CSS Modules.
- **Don't** combine a `border` using `--dsw-alias-border-*` with an `--dsw-elevation-*` box-shadow on the same rule.
