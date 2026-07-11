# Markdown Import for Blog Writer — Design

Date: 2026-07-11

## Goal

Add a "Import Markdown" feature to the blog post writer (`app/write/page.jsx`) that
lets the author upload a `.md` file. The markdown formatting (headings, bold/italic,
lists, blockquotes, code blocks, links, images) must be **preserved** — i.e. rendered
as proper rich content, not pasted as raw text with visible `#`, `**`, etc.

## Constraints & context

- Existing write flow: `WritePage` → `RichEditor` (a `contentEditable` producing HTML)
  → POST `/api/posts` with `format: 'html'` → sanitized by `lib/sanitize.js` → later
  rendered with `dangerouslySetInnerHTML`.
- No DB schema or display-page changes: imported content becomes HTML and flows through
  the exact same pipeline as manually written content.
- `marked` is used as the markdown → HTML parser (already installed).

## Approach

Client-side import. The chosen markdown → HTML path reuses the whole existing pipeline,
so imported posts are indistinguishable from hand-written ones after import.

### 1. Parser helper — `lib/markdown.js`

- `export function markdownToHtml(md)`.
- Uses `marked` with `{ gfm: true, breaks: false }`.
- Returns HTML string. Callers pass the result to the RichEditor, which is saved and
  sanitized by the existing `sanitizeHtml` on submit (server) — no separate sanitize
  step required at import time, but we keep import output clean by relying on marked's
  standard output (all produced tags are in the `ALLOWED_TAGS` allowlist).

### 2. RichEditor — expose imperative `setHtml`

`app/components/RichEditor.jsx`:

- Wrap component in `forwardRef` and add `useImperativeHandle(ref, () => ({ setHtml, getHtml }))`.
- `setHtml(html)`: sets `ref.current.innerHTML = html` then calls `emit()` so the parent
  `content` state updates and validation clears.
- Existing `initialHtml` mount behavior is unchanged.

### 3. WritePage — the Import button

`app/write/page.jsx`:

- Add a hidden `<input type="file" accept=".md,.markdown,text/markdown">` and a visible
  **"⬇ Import Markdown"** button placed in the content `form-group`, above the RichEditor.
- Keep a `ref` to the RichEditor.
- Handler `importMarkdown(e)`:
  1. Read the selected file as text (`file.text()`).
  2. `const html = markdownToHtml(text)`.
  3. If the editor already has non-empty content, `confirm()` before replacing
     (message in Vietnamese, e.g. "Nội dung hiện tại sẽ bị thay thế. Tiếp tục?").
  4. `editorRef.current.setHtml(html)`.
  5. Reset the file input value so the same file can be re-imported.
- Show a small hint/error via existing `errors` mechanism if the file can't be read.

## Formatting preservation (markdown → HTML → allowed tags)

| Markdown | HTML (marked) | Allowed by sanitize.js |
|---|---|---|
| `# ## ###` | `<h1> <h2> <h3>` | yes |
| `**b** *i*` | `<strong> <em>` | yes |
| `- item` / `1.` | `<ul>/<ol><li>` | yes |
| `> quote` | `<blockquote>` | yes |
| ` ```code``` ` / `` `c` `` | `<pre><code>` / `<code>` | yes |
| `[t](url)` | `<a href>` | yes |
| `![a](url)` | `<img src>` | yes |
| tables (gfm) | `<table>…` | **NOT** in allowlist — see risk |

## Risks / decisions

- **Tables**: `marked` with gfm emits `<table>/<tr>/<td>` which are **not** in
  `sanitizeHtml`'s `ALLOWED_TAGS`. On save the server strips those tags but keeps the
  inner text, so a markdown table degrades to plain text. Acceptable for v1 (tables are
  uncommon in this blog). Not adding table tags to the allowlist in this change to avoid
  broadening XSS surface without review. Noted as a known limitation.
- **Images with remote URLs**: imported `![](http://…)` become `<img src>` pointing at
  remote hosts (not uploaded to `/uploads`). This matches how links already work and is
  acceptable.
- Parsing runs client-side; the file never leaves the browser until the normal post save.

## Out of scope (YAGNI)

- Pasting markdown into a textarea (only file upload this round).
- Storing raw markdown as a new `format: 'markdown'` (we convert to HTML instead).
- Exporting posts back to markdown.
- Front-matter parsing (e.g. pulling title/tags from YAML front-matter).

## Testing

- Unit: `markdownToHtml` converts a representative markdown sample to expected HTML
  (headings, bold, list, code fence, link).
- Manual/E2E: on the write page, import a `.md` file and confirm the RichEditor shows
  formatted content, the content is editable, and saving produces a post that renders
  with formatting intact. Confirm the replace-confirm prompt appears when the editor is
  non-empty.
