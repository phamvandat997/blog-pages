# Code Playground — Design

Date: 2026-07-11

## Goal

Add a code icon to the nav bar. Clicking it opens a modal "playground" where the user can
write and run code in **Java, JavaScript, or Python**, and see the program output. Code is
executed by a public code-execution API and the result is shown in an output panel.

## Execution provider decision

The originally-chosen **Piston public API (emkc.org) is whitelist-only as of 2026-02-15**
(verified: `/execute` returns a whitelist-required message), so it cannot be used. We use
**Wandbox** (`https://wandbox.org/api/compile.json`) instead — same category (public
execution API), no API key, verified working for Python, Node.js (JavaScript) and Java.

Implications the user accepted with this approach: requires internet; user code is sent to
a third-party service (Wandbox).

## Architecture

### 1. Server proxy — `app/api/run/route.js` (POST)

- Request body: `{ language: 'java'|'javascript'|'python', code: string }`.
- Validation: language must be one of the three; `code` non-empty and length ≤ 50 000
  chars (reject 400 otherwise).
- Resolve the Wandbox compiler name for the language (see compiler resolution) and POST to
  `https://wandbox.org/api/compile.json` with `{ compiler, code }` and a request timeout
  (~20s via `AbortController`).
- Normalize Wandbox's response into `{ stdout, compileError, exitCode, error }`:
  - `stdout`  ← `program_output` (falls back to `program_message`) — combined program
    stdout/stderr.
  - `compileError` ← `compiler_error` (non-empty only when compilation failed).
  - `exitCode` ← `Number(status)`.
  - `error` ← a friendly message if the Wandbox call itself failed/timed out.
- Runs server-side to avoid CORS/CSP issues, hide the provider, and enforce the size/timeout
  limits.

### 2. Compiler resolution — `lib/runtimes.js`

- `resolveCompiler(language)` returns a Wandbox compiler id.
- On first use, GET `https://wandbox.org/api/list.json` once and cache in a module-level
  variable for the process lifetime; pick the highest-version compiler whose name matches
  the language prefix:
  - python → `cpython-3*`
  - javascript → `nodejs-*`
  - java → `openjdk-jdk-*`
- Hardcoded fallbacks if the list fetch fails: `cpython-3.14.0`, `nodejs-20.17.0`,
  `openjdk-jdk-22+36` (verified working on 2026-07-11).

### 3. Editor wrapper — `app/components/CodeEditor.jsx` (client)

- Thin CodeMirror 6 wrapper: props `value`, `onChange`, `language`, `theme`.
- Uses `basicSetup` + a **language `Compartment`** reconfigured when `language` changes
  (`@codemirror/lang-java` | `-javascript` | `-python`) and a **theme `Compartment`**
  (`@codemirror/theme-one-dark` when dark, default light otherwise).
- Emits changes via an `updateListener`.

### 4. Playground modal — `app/components/CodePlayground.jsx` (client)

- Controlled by an `open` prop + `onClose`.
- State: `language` (default `javascript`), `code` (per-language starter templates), `result`,
  `running`.
- Layout: header (title + language `<select>` + close ✕), `CodeEditor`, a **Run** button,
  and an output panel.
- Starter templates:
  - javascript: `console.log("Hello, world!");`
  - python: `print("Hello, world!")`
  - java: `class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, world!");\n  }\n}`
- Switching language swaps to that language's starter template **only if** the editor still
  holds the previous language's untouched template (don't clobber user edits); otherwise keep
  the current code.
- Run: POST `/api/run`, show a spinner while `running`, then render `compileError` (if any)
  then `stdout`, plus a small `exit code: N` line. Network/timeout errors shown in the panel.
- Close on ✕, backdrop click, or `Escape`. Reads current theme from
  `document.documentElement.getAttribute('data-theme')` to theme the editor.

### 5. Nav icon — `app/components/Nav.jsx`

- Add a `</>` icon button in `.nav-links` (before `ThemeToggle`), `aria-label="Chạy thử code"`.
- Nav owns the `playgroundOpen` state and renders `<CodePlayground open={...} onClose={...} />`.
- The modal is lazy-loaded with `next/dynamic` (`ssr: false`) so CodeMirror is only fetched
  when first opened.

### 6. Styles — `app/globals.css`

- `.code-modal-backdrop` (fixed, full-screen, dimmed, high z-index above the sticky nav),
  `.code-modal` (centered card, responsive max-width ~880px, max-height 90vh, flex column),
  toolbar, `.code-output` (monospace, scrollable, distinct bg), error styling. Reuses existing
  button classes.

## Access & safety

- Available to everyone (public dev tool); no auth required.
- Server enforces: allowed language, code length ≤ 50 000, ~20s upstream timeout.
- Execution happens in Wandbox's sandbox, never on our server; our route only proxies.
- Java template uses a non-`public` `class Main` because Wandbox names the source
  `prog.java` (a `public` class named `Main` would fail to compile). Verified.

## Out of scope (YAGNI)

- stdin, multiple files, saving/sharing snippets, autocomplete, additional languages,
  per-user rate limiting, package installation.

## Testing

- Unit: `resolveCompiler` prefix/version selection + fallback; response-normalization
  (Wandbox JSON → `{ stdout, compileError, exitCode }`) incl. a compile-error case.
- Manual/E2E: open the modal from the nav icon; run the hello-world template for each of
  the three languages and see correct output; a broken Java snippet shows a compile error;
  loading and error states render; modal closes via ✕ / backdrop / Escape.
