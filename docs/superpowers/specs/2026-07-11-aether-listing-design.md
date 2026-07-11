# Aether House Makeover — Blog Listing Page

Date: 2026-07-11

## Goal

Restyle the home/listing page (`app/page.jsx`) with the "Aether House" nocturnal aesthetic
(dark gradient background, glassmorphism, large serif display type, amber/teal palette,
reveal-on-scroll). Keep all existing functionality: search-result info, tag filtering,
post grid with real data, loading/empty states, pagination.

## Decisions (from brainstorming)

- **Full makeover** of the listing: hero + nocturnal background + glass post cards + reveal
  animations.
- **Always nocturnal**: the listing shows the dark Aether look regardless of the site's
  light/dark toggle. Achieved by scoping all styles and colors under an `.aether` wrapper
  with its own dark values — the global theme system is untouched.
- **Aether fonts** via `next/font/google` (self-hosted, no CDN): Cormorant Garamond
  (display), Inter Tight (body), IBM Plex Mono (mono).
- Scope limited to the listing page. Nav, global footer, other pages, and the theme system
  are not changed.
- No Tailwind CDN / Iconify (app has no Tailwind). Port the needed plain CSS into
  `globals.css`, scoped under `.aether`.
- The design's background `<video>` is dropped (no asset); the hero uses a static gradient +
  amber glow. A video can be added later.

## Implementation

### 1. Fonts — `app/layout.jsx`

- Import from `next/font/google`: `Inter_Tight`, `Cormorant_Garamond`, `IBM_Plex_Mono` with
  `variable` CSS-variable names (`--font-inter-tight`, `--font-cormorant`, `--font-plex`).
  Include the weights used by the design.
- Add the three `.variable` classNames to `<html>` (or `<body>`) so the variables are
  available; `.aether` styles reference them. The rest of the site keeps its current fonts
  (we only *use* these variables inside `.aether`).

### 2. Scope wrapper & full-bleed background — `app/page.jsx` + `globals.css`

- Wrap the listing content in `<div className="aether">`.
- `.aether` breaks out of `.container` padding to full viewport width:
  `width: 100vw; margin-left: calc(50% - 50vw);` with its own inner padding, and applies the
  nocturnal background (radial amber + radial teal + vertical sunset→indigo gradient) plus a
  faint grid overlay via `.aether::before` (masked radial fade). Fixed dark text color.
- An inner `.aether-wrap { width: min(1280px, calc(100% - 32px)); margin: 0 auto; }` constrains
  content width.

### 3. Hero — `app/page.jsx`

- A compact hero block (not full-height) at the top of `.aether`:
  - kicker chip (uppercase, amber dot) e.g. "Cộng đồng lập trình · chia sẻ kiến thức",
  - large serif title (Cormorant) — the site name / tagline,
  - short subtitle,
  - reuses existing search-result info when `q` is set.
- Classes: `.aether-hero`, `.aether-kicker`, `.aether-title`, `.aether-sub`. Marked `.reveal`.

### 4. Tag filter

- Keep `<TagCarousel>` and its props/behavior. Restyle its pills within `.aether` (glass
  pills, amber active state) via scoped CSS overriding the component's existing classes —
  no component logic change.

### 5. Post grid → glass "city-lights" tiles

- Keep `PostCard` markup (`card post-card`, `card-banner`, `card-main`, `card-title`,
  `excerpt`, `card-footer`, badges). Restyle under `.aether`:
  - `.aether .post-card`: glass panel (translucent bg, subtle border, inset highlight,
    shadow), rounded ~2rem, hover lift + amber glow + border warm-up.
  - Add a hover-reveal "Đọc bài →" via CSS (`.aether .post-card .card-main::after` or a small
    added element) — CSS-only, tasteful.
  - `.aether .post-grid`: keep responsive columns (reuse current grid rules; verify spacing).
  - Preserve `banner-badge`, `banner-lock`, `lock-overlay`, `locked` styling adapted to the
    dark palette.
- Marked `.reveal` per card.

### 6. Reveal-on-scroll — `app/page.jsx`

- After posts render, an `IntersectionObserver` adds `.in` to `.aether .reveal` elements
  (threshold ~0.15, unobserve after). Set up in a `useEffect` keyed on the rendered posts /
  loading; disconnect on cleanup. Respect `prefers-reduced-motion` (skip animation → elements
  visible by default).
- `.reveal { opacity: 0; translateY(24px) }` → `.reveal.in { opacity: 1; translateY(0) }`
  with an ease transition. Ensure a fallback so content is never permanently hidden if the
  observer doesn't run (e.g., add `.in` immediately when reduced-motion).

### 7. Pagination

- Keep pagination logic. Restyle `.aether .pagination .page-btn`, `.back-top-icon`,
  `.list-footer` to the glass/amber palette.

## Out of scope (YAGNI)

- Video background, Iconify icons, Tailwind.
- Restyling Nav / global footer / other pages.
- A light-mode variant of the Aether look (listing is always nocturnal).
- Changing data fetching, search, tag, or pagination behavior.

## Testing

- Manual/visual: load `/` — nocturnal hero + glass cards render; hover shows lift/glow/"Đọc
  bài →"; scrolling reveals cards; tag filter, search (`/?q=`), pagination still work and
  refetch; loading/empty states styled. Check ~1280px and mobile (≤760px) that the grid
  collapses and hero scales. Confirm other pages (post detail, write) are unchanged and the
  light/dark toggle still affects the rest of the site.
- Verify no console errors and that fonts load (no invisible text / FOIT breakage).
