---
name: Woodcarving portfolio
description: A warm, editorial personal site for a woodcarver. Adapted from the Claude DESIGN.md in VoltAgent/awesome-design-md — same structure (cream canvas, serif display, alternating cream / dark bands, one scarce accent), re-tuned to wood tones.

colors:
  primary: "#a65a32"        # cherry heartwood — CTAs, links, full-bleed callout
  primary-active: "#86452a"
  ink: "#1c1712"
  body: "#3f3830"
  muted: "#6f665b"
  muted-soft: "#938a7e"
  hairline: "#e4dacb"
  canvas: "#faf7f1"         # birch / limewood
  surface-soft: "#f4eee4"
  surface-card: "#eee5d6"
  surface-cream-strong: "#e5d9c5"
  surface-dark: "#1d1813"   # walnut
  surface-dark-elevated: "#2a231c"
  on-dark: "#faf7f1"
  on-dark-soft: "#a89e90"

typography:
  display: "Cormorant Garamond 500, letter-spacing -0.02em"   # documented substitute for Copernicus
  body: "Inter 400 / 500"

rounded: { md: 8px, lg: 12px, xl: 16px, pill: 9999px }
spacing: { xs: 8px, md: 16px, lg: 24px, xl: 32px, xxl: 48px, section: 96px }
---

## Rules carried over from the source system

- Cream canvas everywhere; never pure white or cool grey.
- Display headlines are serif at regular weight with negative tracking. Never bold serif.
- The accent (cherry) is scarce on small elements and generous only on the full-bleed commission callout.
- Bands alternate surface mode, never two of the same in a row:
  hero (cream) → about (cream cards) → gallery (dark walnut) → process (cream) → commission (cherry) → footer (dark).
- Depth comes from colour blocks, not shadows.
- 96px between bands, 32px inside cards.
- Illustrations are simple line art in ink + accent strokes on cream, not stock photography.
- Grids reduce columns on smaller screens (3 → 2 → 1) instead of shrinking cards.

## Adapting

Replace the SVG placeholders in the gallery with real photos (`<img>` inside `.piece__art`, `object-fit: cover`, aspect 4/5).
