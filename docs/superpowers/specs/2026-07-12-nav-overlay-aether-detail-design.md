# Nav Overlay + Aether Makeover for Post Detail

Date: 2026-07-12

## Goal

1. Make the global nav sit transparently over the hero (so the nocturnal hero background
   shows behind it), gaining a dark blurred background once the user scrolls. Scoped to the
   "Aether" pages: the home listing (`/`) and the post detail (`/posts/*`). Other pages keep
   the current solid nav.
2. Apply the Aether nocturnal look to the post **detail** page (`app/posts/[id]/page.jsx`),
   consistent with the listing.

Both build on the existing `.aether` scope from the listing makeover.

## A. Overlay nav

`app/components/Nav.jsx`
- Use `usePathname()` → `isAether = pathname === '/' || pathname.startsWith('/posts/')`.
- A scroll listener sets `scrolled` when `window.scrollY > 24` (passive; cleaned up on
  unmount). Only meaningful when `isAether`.
- Nav `className`: `nav` + `nav-overlay` (when `isAether`) + `nav-scrolled` (when `isAether &&
  scrolled`).

`globals.css`
- `.nav.nav-overlay`: transparent background, transparent bottom border, no backdrop blur.
- `.nav.nav-overlay.nav-scrolled`: `background: rgba(12,15,20,.72)`, `backdrop-filter:
  blur(12px) saturate(1.1)`, subtle bottom border. Add a `transition` on background/border.
- Readability on the dark hero regardless of the site theme: within `.nav-overlay`, force
  light styling — brand text white, `.nav-links a` white, `.nav-user` light, search input
  translucent-white with light placeholder/text, `.theme-toggle`/`.code-nav-btn` light
  border+icon, `.btn-outline` light border+text. `.btn-register` (green) unchanged.

## B. Hero behind the nav

`globals.css` (`.aether` from the listing)
- Change `.aether` top offset so its background extends up under the nav:
  `margin-top: calc(-1 * (var(--nav-height, 64px) + 28px))` (28px = `.container` padding-top).
  Keep `margin-bottom: -28px`.
- `.aether-wrap`: add `padding-top: var(--nav-height, 64px)` so content clears the nav.
- Reduce `.aether-hero` top padding (e.g. `40px 0 40px`) since the wrap now pads for the nav.
- `--nav-height` is already published by `Nav.jsx`; fallback 64px covers first paint.

## C. Aether on the post detail page

`app/posts/[id]/page.jsx`
- Wrap the returned `.post-page` tree in `<div className="aether"><div className="aether-wrap">
  … </div></div>`.

`globals.css` — the clean approach: **redefine theme CSS variables inside `.aether`** so every
descendant component adapts automatically (light/dark site theme no longer matters inside
`.aether`):
- `.aether { --bg: <night>; --card: rgba(255,255,255,.05); --card-hover: rgba(255,255,255,.09);
  --border: rgba(255,255,255,.10); --text: #f4f6f8; --muted: rgba(255,255,255,.68);
  --accent: #ffcf87; --accent-dark: #e0954e; --shadow: 0 18px 50px rgba(0,0,0,.34); }`
  (amber accent; keep `--gold`, `--on-accent` sensible). This makes post content, `.meta`,
  `.tags .tag.small`, `Comments`, related carousel, and `TableOfContents` (all of which use
  these vars) render in the nocturnal palette without per-element overrides.
- Targeted extras:
  - `.aether .post-title { font-family: var(--font-cormorant), Georgia, serif; }` (large serif).
  - `.aether .post-content.rich pre { background: rgba(0,0,0,.32); }` (solid dark code block
    instead of translucent glass).
  - Keep `.post-page { max-width: 820px }` for readable measure; it is centered within
    `.aether-wrap`, so the fixed `TableOfContents` (positioned from the 820 column) still lines
    up. ToC colors come from the redefined vars.
  - Adjust `.aether .status-banner` / `.post-hero` borders only if they look off on the dark bg.
- The listing keeps its existing hardcoded glass-card / hero styles; the newly-redefined vars
  fill in anywhere the listing relied on theme vars (harmless — more-specific hardcoded rules
  still win).

## Reveal

The detail page is largely static content; no reveal observer is added there (the listing's
reveal is unchanged). Content is visible by default.

## Out of scope (YAGNI)

- Overlay nav on non-Aether pages.
- A light variant of the detail page (always nocturnal, as chosen).
- Restructuring Comments / Related components (only their colors change, via vars).
- Animating the post hero or adding video.

## Testing

- Manual/visual on `/`: nav transparent over the hero at top; scrolling down gives the nav a
  dark blurred background; nav text stays readable throughout. Hero glow visible behind the
  nav. Listing still works (search, tags, pagination, reveal).
- Manual/visual on `/posts/<id>`: nocturnal background, serif title, readable light content,
  glass comments/related, ToC in the amber palette and correctly positioned; rating, share,
  comments, related, and ToC scrollspy still function.
- Toggle the site theme to light and confirm the Aether pages stay nocturnal and readable,
  while non-Aether pages (login/write/manage) and their solid nav are unchanged.
- Mobile (≤680px): nav overlay + hero + detail content render without horizontal scroll; nav
  controls remain legible.
- No console errors.
