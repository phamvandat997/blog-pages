# Remove Dark Mode + Site Fonts + Hero Video

Date: 2026-07-12

## Goals
1. Remove the light/dark theme toggle and lock the whole site to the single dark
   (nocturnal) theme.
2. Apply the Aether fonts site-wide (Inter Tight body, IBM Plex Mono for code).
3. Use `video.mp4` as the background of the listing hero.

## 1. Remove dark mode (lock to dark)
- `app/layout.jsx`: delete the `themeScript` and its `<script>` in `<head>`; keep the
  hardcoded `data-theme="dark"` on `<html>`.
- `app/components/Nav.jsx`: remove `<ThemeToggle />` and its import.
- Delete `app/components/ThemeToggle.jsx` (now dead).
- `app/globals.css`: remove the `[data-theme="light"]` variable block (dead). Keep
  `:root, [data-theme="dark"]`. Leave the small `.theme-toggle` rules (harmless) or remove;
  not required.

## 2. Fonts site-wide
- `app/globals.css`:
  - `body { font-family: var(--font-inter-tight), -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }`
  - Code to IBM Plex Mono: `code, pre, .rich-content pre, .post-content.rich pre, .code-output { font-family: var(--font-plex), 'IBM Plex Mono', monospace; }`
  - `.brand { font-family: var(--font-plex), monospace; }`
- Fonts are already loaded via `next/font` in `layout.jsx` with variables on `<html>`, so
  they are available globally; only the `font-family` declarations change.

## 3. Hero video (listing only)
- Copy `/Users/datpham/Downloads/video.mp4` → `public/video.mp4`.
- `app/page.jsx`: restructure the listing hero as a **direct child of `.aether`** (full-bleed),
  containing a background `<video autoPlay muted loop playsInline preload="auto">` with
  `<source src="/video.mp4" type="video/mp4">`, and an `.aether-hero-inner` holding the
  kicker/title/sub. Move the tags/grid/pagination into the following `.aether-wrap`
  (variant `.aether-wrap--flush` with a small top padding, since the hero now handles nav
  clearance).
- `app/globals.css`:
  - `.aether-hero`: `position: relative; overflow: hidden; min-height: 58vh; display:flex;
    align-items:center; justify-content:center; text-align:center;
    padding: calc(var(--nav-height,64px) + 48px) 24px 56px;` (top padding clears the overlay
    nav; the hero sits at the very top of `.aether`, so the video runs behind the transparent
    nav).
  - `.aether-hero-video`: `position:absolute; inset:0; width:100%; height:100%;
    object-fit:cover; z-index:0;`.
  - `.aether-hero::after`: dark gradient overlay for text readability, `z-index:1`.
  - `.aether-hero-inner`: `position:relative; z-index:2; max-width:760px;`.
  - `.aether-wrap--flush { padding-top: 40px; }` (overrides the default `padding-top:
    var(--nav-height)` used by the detail page).
  - Keep the existing `.aether-kicker/.aether-title/.aether-sub` styles.
- Detail page keeps `.aether-wrap` with the nav-height top padding (no hero, no video).

## Out of scope
- Video on the detail page.
- Parallax/scale-on-scroll for the video (static cover only).
- Reintroducing any light theme.

## Testing
- `/`: hero shows the looping muted video behind the text, readable via overlay; the
  transparent nav floats over the video and gains its dark blur on scroll. Tags/grid/
  pagination render below; no console errors; no horizontal scroll on mobile.
- Toggle is gone from the nav; the site stays dark; other pages (login/write/manage) render
  in the dark theme and are unaffected.
- Body copy uses Inter Tight; code blocks and the code playground use IBM Plex Mono.
- Detail page unchanged (still nocturnal, no video).
