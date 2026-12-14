---
name: "DIGIDES Official Letter Editor"
description: "Clean, calm, high-precision light-mode productivity design system for official Indonesian letter authoring and variable-driven document templates."
---

## Overview

A calm, high-precision productivity interface inspired by modern document editors and tailored for official Indonesian government correspondence (DIGIDES). The visual language separates the quiet, cool-gray workspace desk from crisp white editing chrome and an authentic A4 paper canvas, pairing Inter for functional UI controls with classic serif typography inside the letter sheet.

## Colors

The palette preserves a crisp light-mode productivity hierarchy: a cool-gray workspace desk (`#F1F5F9`), pure white toolbars and paper (`#FFFFFF`), subtle 1px slate hairline borders (`#E2E8F0`), dark slate ink (`#0F172A`), muted secondary icons (`#475569`), and a refined teal-emerald primary accent (`#0F766E`) for primary actions, active states, and inline template variable chips.

```yaml
colors:
  primary: "#0F766E"
  on-primary: "#FFFFFF"
  primary-container: "#E6F4F1"
  on-primary-container: "#003733"
  surface: "#FFFFFF"
  on-surface: "#0F172A"
  surface-desk: "#F1F5F9"
  on-surface-muted: "#475569"
  surface-subtle: "#F8FAFC"
  outline: "#E2E8F0"
  outline-strong: "#CBD5E1"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#FEE2E2"
  highlight: "#FEF08A"
  on-highlight: "#0F172A"
  paper-ink: "#000000"
```

## Typography

**Inter** is used across all UI chrome, menus, toolbars, and sidebar form fields for crisp legibility at compact sizes. **Tinos** (Google Fonts' metrically compatible serif for Times New Roman) renders all official letter content inside the A4 paper canvas.

```yaml
typography:
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: -0.01em
  title-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: -0.01em
  body-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
  label-xs:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.01em
  paper-header:
    fontFamily: "Tinos"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.02em
  paper-title:
    fontFamily: "Tinos"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.02em
  paper-body:
    fontFamily: "Tinos"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  paper-sm:
    fontFamily: "Tinos"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

A four-zone desktop productivity shell built on a 4px base grid: a 52px top application bar, a compact two-row formatting toolbar, a scrollable cool-gray center canvas holding the centered A4 sheet (`210:297` aspect ratio), and a collapsible 320px right sidebar ("Isian").

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  gutter-2xl: 32px
```

## Elevation & Depth

UI chrome uses flat white surfaces separated by crisp 1px hairline borders (`#E2E8F0`) with zero heavy drop shadows. Depth is reserved exclusively for the A4 paper sheet (a realistic, soft ambient desk shadow) and the floating bottom-left status pill over the cool-gray workspace desk.

## Shapes

Compact, precise 6px–8px border radii for buttons, inputs, toolbar controls, and field cards, with full pill radii (`9999px`) for the sidebar toggle pill, status bar pill, and inline variable chips.

```yaml
rounded:
  xs: 4px
  sm: 6px
  DEFAULT: 8px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Fast, understated 120ms transitions on hover, focus rings, and sidebar collapse/expand, keeping the editor feeling immediate and distraction-free.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  panel-slide:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Clear, formal Indonesian administrative terminology ("Surat Tugas", "Pengaturan Halaman", "Cetak / PDF", "Isian", "Blok & Kop Surat", "Hapus Format", "Simpan jadi Templat"). Sentence case for UI labels and form hints, uppercase formal typography for official letterhead and document titles.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
