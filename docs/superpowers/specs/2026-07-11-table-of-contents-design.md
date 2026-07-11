# Table of Contents (Mục lục) with Scrollspy — Design

Date: 2026-07-11

## Goal

Show a table of contents (mục lục) for a blog post when it has headings. On desktop the
ToC floats in the left margin of the centered reading column; as the reader scrolls, the
ToC highlights the heading of the section currently in view (scrollspy), and clicking a
ToC entry smoothly scrolls to that heading. Hidden on mobile/tablet.

## Context

- Post page `app/posts/[id]/page.jsx` is a client component. Content is HTML rendered via
  `dangerouslySetInnerHTML` into `<div class="post-content rich">`. Headings are `h1/h2/h3`.
- Layout: `.post-page { max-width: 820px; margin: 0 auto; }` — a single centered column.
- Site nav is `position: sticky; top: 0` (~55px tall), so anchor jumps need a top offset.
- Headings currently have **no `id`** attributes.

## Decisions (from brainstorming)

- Desktop placement: ToC floats in the left margin; the 820px article column stays exactly
  centered (ToC does not push it).
- Mobile/tablet: ToC hidden.
- Heading levels: H1, H2, H3, indented by level.
- Show ToC only when the post has **≥ 2 headings**.

## Approach

### Component: `app/components/TableOfContents.jsx` (client)

- Props: `contentRef` (ref to the rendered `.post-content` node) and `deps` (e.g. post id /
  content) to trigger a re-scan when the post changes.
- In a `useEffect` keyed on `deps`:
  1. If `contentRef.current` is missing, bail.
  2. Query `contentRef.current.querySelectorAll('h1, h2, h3')`.
  3. For each heading: compute a slug from its text (`slugify`), ensure uniqueness with
     `-2`, `-3` suffixes, and **assign the id onto the heading DOM node** if it lacks one.
     Add `heading.style.scrollMarginTop` is handled via CSS class instead (see CSS).
  4. Build `items = [{ id, text, level }]` and store in state.
  5. If `items.length < 2`, render nothing.
- Scrollspy: create an `IntersectionObserver` over the heading nodes with
  `rootMargin: '-70px 0px -70% 0px'` so a heading counts as active once it passes just below
  the sticky nav. Track the active id in state; the matching ToC link gets `.active`.
  - Fallback: if nothing is intersecting (e.g. scrolled to the very bottom past the last
    heading), keep the last heading above the viewport top as active.
- Click handler: `document.getElementById(id).scrollIntoView({ behavior: 'smooth', block: 'start' })`.
  The heading's `scroll-margin-top` (CSS) keeps it below the sticky nav.
- Cleanup: disconnect the observer on unmount / before re-scan.

### `slugify(text)` helper (inside the component or `lib/`)

- Lowercase, strip HTML-irrelevant chars, replace non-alphanumerics with `-`, collapse and
  trim dashes. Vietnamese diacritics are allowed to be stripped/normalized; uniqueness is
  guaranteed by the suffix pass, so exact slug quality is not critical.
- Empty result falls back to `heading-<index>`.

### Post page wiring `app/posts/[id]/page.jsx`

- Add `const contentRef = useRef(null)`.
- Attach `ref={contentRef}` to the existing `<div className="post-content rich">`.
- Render `<TableOfContents contentRef={contentRef} deps={post.id} />` inside `.post-page`
  (only in the non-locked, `format === 'html'` branch — locked/plain posts have no ToC).

### CSS `app/globals.css`

```
.post-toc {
  position: fixed;
  top: 96px;
  left: 50%;
  transform: translateX(calc(-410px - 260px)); /* -410 = column left edge; -260 = toc width + gap */
  width: 220px;
  max-height: calc(100vh - 140px);
  overflow-y: auto;
  font-size: 0.9rem;
}
.post-toc-title { ... }
.post-toc a { display:block; color: var(--muted); padding: 4px 0 4px 10px; border-left: 2px solid transparent; }
.post-toc a.active { color: var(--accent); border-left-color: var(--accent); }
.post-toc .lvl-2 { padding-left: 22px; }
.post-toc .lvl-3 { padding-left: 34px; }
.post-content.rich h1, h2, h3 { scroll-margin-top: 80px; }  /* applied to content headings */
@media (max-width: 1200px) { .post-toc { display: none; } }
```

The article column remains centered because the ToC is `position: fixed` and never occupies
layout space in the flow.

## Out of scope (YAGNI)

- H4–H6 in the ToC (content/display only styles h1–h3).
- Persisting heading ids into stored content (ids are derived client-side at render).
- A mobile collapsible ToC (mobile hides it, per decision).
- URL hash updates while scrolling.

## Testing

- Unit: `slugify` produces stable, unique slugs (incl. duplicate-title suffixing and empty
  fallback).
- Manual/E2E: open a post with ≥2 headings → ToC appears in the left margin; scrolling
  highlights the active section; clicking an entry scrolls to the heading positioned below
  the sticky nav. A post with 0–1 headings shows no ToC. Narrow the window below 1200px →
  ToC disappears; article stays centered.
