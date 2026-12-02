# Storefront design guidelines

Source of truth is `apps/storefront/src/app/globals.css`. This document records the rules that file already encodes, so new work extends the tokens instead of forking them. `REDESIGN-PLAN.md` (Zilla Slab, anime.js) is superseded by what shipped: Inter, CSS-first motion, framer-motion only where noted below.

## Principles

1. Parts catalogue, not template: tight corners, flat surfaces, real product photography and real specs. No invented data, no stock hero art.
2. Say whether it fits. Compatibility and stock state are the product; they get the strongest visual weight after price.
3. The page is complete without JavaScript and under reduced motion. Motion explains or confirms; it never decorates data the shopper is reading.
4. Extend tokens. A new colour, radius, duration or curve is a defect unless the token list below cannot express it.

## Tokens

| Area | Rule |
|------|------|
| Colour | Use `--color-*` from the theme. Brand `#1D6AC2` carries white text at 4.5:1; `--color-accent` (`#9CCBF5`) is a tint, never a text-bearing fill for white. On navy use `--color-on-dark` / `--color-on-dark-muted`. |
| Status | success `#11703A`, warning `#B77900` (text on warning-soft uses `--color-warning-strong`), error `#C83A3A`, each with a `-soft` background. Never colour alone: pair with an icon or label. |
| Type | Inter via `--font-brand`. Weights 400, 500, 600 only (700+ collapses to 600). Figures use tabular numbers; no monospace on the storefront. |
| Radius | 4 / 6 / 8 / 10 / 12 px (`sm`..`2xl`). Buttons and inputs `md`, cards `lg`. No pills except badges. |
| Elevation | `--shadow-card` only. Separate surfaces with `--color-border` before reaching for a shadow. |
| Layout | 16 px side gutter at phone width, no horizontal scroll, `viewport-fit=cover` with `env(safe-area-inset-*)` on fixed bars. |

## Interaction

- Touch targets 44 px minimum, visible `:focus-visible` ring on every control, full keyboard path through catalogue, cart and checkout.
- Press feedback lands on pointer-down. Hover styles sit behind `@media (hover: hover) and (pointer: fine)`.
- Every async control has loading, error and empty states. Errors say what to do next.
- Inputs are at least 16 px so iOS does not zoom.
- Prices come from the backend in rupees with GST shown as the invoice will show it. Never compute a price client-side for display.

## Motion

Gate first: if it fires 100+ times a day or from the keyboard (search focus, filter toggles, command shortcuts), it does not animate.

| Use | Tool | Curve | Duration |
|-----|------|-------|----------|
| Hover, colour, press | CSS transition | `--ease-out` | 100–160 ms |
| Popover, tooltip, dropdown | CSS transition, `@starting-style`, origin at trigger | `--ease-out` | 125–200 ms |
| Modal, quick view | CSS, centred, scale from 0.95 + opacity | `--ease-out` | 200 ms |
| Drawer (cart, compare) | CSS transform | `--ease-drawer` | 320 ms |
| On-screen move or morph | CSS | `--ease-in-out` | 200–300 ms |
| Page change | View Transitions, root only | `--ease-out` | 160 ms out, 280 ms in |
| Gesture, drag, spring | framer-motion, full `transform` string | spring, bounce 0.1–0.3 | n/a |

Rules: animate `transform` and `opacity` only (accordion `block-size` excepted); never `transition: all`, never `scale(0)`, never `ease-in`, never `ease-out` built-in. Rapid triggers (toast, wishlist heart, cart count) use transitions so they retarget; keyframes restart. Stagger lists 30–80 ms. Exit the way you entered. Everything sits in `prefers-reduced-motion: no-preference` or has a gentler fallback (opacity and colour stay, movement goes). Shipped examples to copy: `.heart-pop`, `.count-bump`, `.rise-in`, `.fade-in`, the drawer and dialog blocks in `globals.css`.

Do not animate: prices, stock counts, spec tables, compatibility verdicts (they change state, they do not travel), anything in checkout other than step feedback.

## Offline and caching

The service worker (`public/sw.js`) caches only hashed build assets and static images. Design consequences: never put a price, stock level or user name in a static image or in `/public`; every page must tolerate `/offline.html` as its offline state; any new static asset directory under `public/` needs a decision about whether it belongs in the image cache regex in `sw.js`.

## Review checklist

- Uses existing tokens; no raw hex, px radius or ad-hoc duration.
- Works at 320 px, with keyboard only, with JavaScript off, and with reduced motion on.
- Contrast: body text 4.5:1, large text and UI 3:1, checked in both normal and error states.
- Real content: no lorem ipsum, no placeholder specs, no fabricated reviews or counts.
- Motion passes the gate and the table above; played at 0.25 speed in DevTools once.
