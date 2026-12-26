---
name: Woodcarving portfolio
description: Personal woodcarving site built on the Wise DESIGN.md from VoltAgent/awesome-design-md — sage-tinted canvas, white cards, near-black ink, one lime accent, weight-900 display type, 24px radii.

colors:
  primary: "#9fe870"         # lime — primary buttons and illustration fills only
  primary-active: "#cdffad"
  primary-pale: "#e2f6d5"    # quote card, badge background
  ink: "#0e0f0c"             # headings, outlines, footer and contact card
  body: "#454745"
  mute: "#868685"            # small text on dark
  mute-strong: "#6b6e68"     # small text on white (passes contrast)
  canvas: "#ffffff"
  canvas-soft: "#e8ebe6"     # sage bands and sage cards

typography:
  display: "Inter 900 (substitute for Wise Sans)"
  sub-display + body: "Inter 400 / 600"

rounded: { md: 12px, lg: 16px, xl: 24px, pill: 9999px }
spacing: { md: 12px, lg: 16px, xl: 24px, 2xl: 32px, 3xl: 48px }
---

## Rules followed from the source system

- Bands alternate sage (`canvas-soft`) and white; cards are white on sage and sage on white. Surface contrast is the only elevation: no shadows.
- Lime is the single accent. It is used for primary buttons and as flat fills in the line illustrations, never as a background band and never next to another green CTA.
- Display headings are weight 900; everything else is 600 or 400.
- Buttons and cards use the 24px radius. Buttons are about 48px tall. Primary = lime, tertiary = white with a 1px ink outline.
- Inputs are white with a 1px ink border and a 12px radius.
- The contact card is the polarity-flipped dark card: ink background with a lime heading.
- Only the documented active state is styled (no extra hover effects). The one scroll animation is the Process carving, see below. Keyboard focus outlines are kept for accessibility.

## Deliberate adaptations

- Display line-height is a little looser than Wise's 0.85 so heavy lines don't collide on phones.
- The hero's 1px-outlined white card stands in for Wise's currency-converter card and holds the tree-ring illustration.

## Scroll carving (Process section)

- `carve.js` pins a full-screen scene and carves a wood block into a bird as the page scrolls: title, four steps with one large caption at a time, then the quote while the bird makes one full turn.
- Lime appears only on the tool handles, as an illustration fill.
- Without WebGL, without JavaScript or with "reduce motion" on, the heading, step cards and quote card show as before.
- Scroll length is `.carve.is-live { height }` in `styles.css`; step timing is the `T` table in `carve.js`.

## Adding photos

Replace an `<svg>` inside `.piece__art` with `<img src="images/…" alt="…">`. It will fill the box with a 16px radius.
