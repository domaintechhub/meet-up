---
name: "ThirdPlace Design System"
description: "Warm, editorial neighborhood design system for ThirdPlace — a community directory where people share their details, availability, and meet up locally."
---

## Overview

ThirdPlace is a warm, approachable neighborhood meetup directory designed to feel like a well-loved local bulletin board paired with a modern editorial magazine. Instead of cold social-network chrome or hyper-gamified dating mechanics, the interface prioritizes human warmth, clear availability cues, and low-friction connection.

The visual style blends **Editorial Minimalism** with **Tonal Layering**: generous warm-cream surfaces, crisp Instrument Serif display headlines for human character, and Instrument Sans for effortless scanning of profiles, neighborhoods, and meetup times.

## Colors

The palette is anchored by a warm **Terracotta** primary (`#9D3D26`) that evokes neighborhood cafés and community spaces, paired with a grounded **Deep Teal** tertiary (`#006763`) reserved for availability status and live meetup indicators. Surfaces step through warm alabaster and blush-tinted stone neutrals rather than sterile cool grays.

- **Primary:** Warm terracotta used for primary actions such as posting your details or requesting a meetup.
- **Secondary:** Muted clay for supporting pills, neighborhood tags, and secondary controls.
- **Tertiary:** Deep teal used for "Free today" / availability indicators and verified meetup spots.
- **Surfaces:** Warm cream (`#FFF8F6`) and soft stone containers (`#FFF1ED`, `#FEEAE5`) that separate cards through tonal contrast rather than heavy drop shadows.

```yaml
colors:
  light:
    primary: "#9D3D26"
    on-primary: "#FFFFFF"
    primary-container: "#BD553B"
    on-primary-container: "#FFFBFF"
    secondary: "#855144"
    on-secondary: "#FFFFFF"
    secondary-container: "#FDB9A9"
    on-secondary-container: "#79473B"
    tertiary: "#006763"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#00827E"
    on-tertiary-container: "#F3FFFD"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8F6"
    on-background: "#231917"
    surface: "#FFF8F6"
    surface-dim: "#E9D6D1"
    surface-bright: "#FFF8F6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FFF1ED"
    surface-container: "#FEEAE5"
    surface-container-high: "#F8E4DF"
    surface-container-highest: "#F2DEDA"
    on-surface: "#231917"
    surface-variant: "#FADCD5"
    on-surface-variant: "#56423D"
    outline: "#8A726C"
    outline-variant: "#DDC0BA"
    inverse-surface: "#392E2B"
    inverse-on-surface: "#FFEDE9"
    inverse-primary: "#FFB4A2"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#FFB4A2"
    on-primary: "#611201"
    primary-container: "#E07054"
    on-primary-container: "#1C0200"
    secondary: "#FAB6A6"
    on-secondary: "#4E241A"
    secondary-container: "#693A2E"
    on-secondary-container: "#E7A596"
    tertiary: "#72D7D1"
    on-tertiary: "#003735"
    tertiary-container: "#33A09A"
    on-tertiary-container: "#000C0B"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#1B110F"
    on-background: "#F2DEDA"
    surface: "#1B110F"
    surface-dim: "#1B110F"
    surface-bright: "#433634"
    surface-container-lowest: "#150C0A"
    surface-container-low: "#231917"
    surface-container: "#281D1B"
    surface-container-high: "#332725"
    surface-container-highest: "#3E322F"
    on-surface: "#F2DEDA"
    surface-variant: "#56423D"
    on-surface-variant: "#DDC0BA"
    outline: "#A58B85"
    outline-variant: "#56423D"
    inverse-surface: "#F2DEDA"
    inverse-on-surface: "#392E2B"
    inverse-primary: "#A04028"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

ThirdPlace pairs **Instrument Serif** for expressive, editorial page titles and section headings with **Instrument Sans** for clean, scannable profile details, bios, and interactive controls. **Spline Sans Mono** is used sparingly for meetup times, distances, and tabular counts.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Serif"
    fontSize: 48px
    fontWeight: 400
    lineHeight: 54px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Instrument Serif"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 42px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.15px
  headline-md:
    fontFamily: "Instrument Serif"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.1px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.2px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.3px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

The desktop web layout uses a **Fixed-Max-Width Grid** (max 1280px) with generous 32px horizontal page margins and a 12-column grid for the directory. On tablet (`768px`) and mobile (`390px`), multi-column card grids collapse cleanly to 2 columns and 1 column respectively, with 16px page margins. A strict 4px/8px spacing scale governs all padding and grid gaps.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy relies on **Tonal Layering** and **Low-Contrast Outlines** (`outline-variant` at 1px) rather than heavy drop shadows. The page canvas sits at `surface` (`#FFF8F6`), filter bars and secondary panels sit on `surface-container-low` (`#FFF1ED`), and interactive person/meetup cards sit on `surface-container-lowest` (`#FFFFFF`) with a subtle 1px `outline-variant` border. Modals and drawers use a soft, warm ambient shadow and a `scrim` backdrop without glassmorphic blur.

## Shapes

Corners are friendly and tactile without feeling overly bubbly. Cards and modals use `rounded-lg` (`16px`), inputs and buttons use `rounded-md` (`12px`), and filter chips, availability badges, and avatars use `rounded-full` (`9999px`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is warm, unhurried, and strictly purposeful. Hovering a person card or toggling a filter chip responds within `120ms`, while drawers or modals for posting your details enter smoothly over `250ms` with a decelerating curve. Nothing loops or bounces.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, neighborly, and direct. Copy sounds like a friendly regular at a local coffee shop — never corporate, never overly formal, and never pushy.
- **Capitalisation:** Sentence case for headings, buttons, navigation items, and filter chips.
- **Terminology:** Use "people", "meetups", "details", and "neighborhood" — avoid "users", "matches", "leads", or "networking".
- **Button and action labels:** Action-oriented verb phrases (`Post your details`, `Say hello`, `Suggest a time`), never `Submit` or `OK`.
- **Empty and error states:** Friendly and constructive (`No one matches those filters right now — try clearing a topic or expanding your neighborhood.`).
- **Numbers, dates, and units:** Use concise relative or day-based times (`Today, 4:00 PM`, `Sat morning`, `0.4 mi away`) in tabular monospace where aligned.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
