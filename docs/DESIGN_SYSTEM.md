# ThirdPlace Kenya Design System

Warm, editorial neighborhood design system for ThirdPlace Kenya — a community directory where neighbors share their availability and meet up in real-world third places across Kenya.

## Overview

The visual style blends **Editorial Minimalism** with **Tonal Layering**: generous warm-cream surfaces, expressive **Fraunces** display headlines for human character, **Plus Jakarta Sans** for effortless scanning of profiles and meetup times, and **IBM Plex Mono** for tabular timestamps, distances, and counts.

## Colors

- **Primary:** Warm terracotta (`#9D3D26`) for primary actions such as posting your details or requesting a meetup.
- **Secondary:** Muted clay (`#855144`) for supporting pills, neighborhood tags, and secondary controls.
- **Tertiary:** Deep teal (`#006763`) for "Free today" availability indicators and verified meetup spots.
- **Surfaces:** Warm cream (`#FFF8F6`) and soft stone containers (`#FFF1ED`, `#FEEAE5`) separating cards through tonal contrast and subtle `1px` `outline-variant` (`#DDC0BA`) borders.

## Typography

- **Display & Headlines:** `Fraunces` (Georgia, serif fallback)
- **Titles, Body & Labels:** `Plus Jakarta Sans` (sans-serif fallback)
- **Tabular Monospace:** `IBM Plex Mono` (monospace fallback) for timestamps, distances, and counts
- **Icons:** `lucide-react` inline SVG icons

## Layout & Spacing

- Desktop max width `1280px` with `32px` horizontal padding; mobile (`360px`+) uses `16px` horizontal padding and single-column grids.
- Multi-column card grids collapse cleanly from `lg:grid-cols-3` → `md:grid-cols-2` → `grid-cols-1`.

## Accessibility & Motion

- Respects `prefers-reduced-motion` across carousels, marquees, scroll parallax, and button effects.
- Interactive elements maintain `>= 44px` minimum tap targets and visible focus indicators.
- Modals support `Esc` dismissal, focus trapping, and focus restoration.
