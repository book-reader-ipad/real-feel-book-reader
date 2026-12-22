# Folio — Real Feel Book Reader

A calm, private, local-first, open-source book reader for **iPad and web**, built with React 19, TypeScript, Tailwind CSS v4, Vite 8, Zustand, Dexie.js (IndexedDB), PDF.js, epub.js, and `vite-plugin-pwa`. No account, no backend, no analytics, and zero file uploads.

## Features

### Reading Modes & Realistic Book Physics
- **Four Reading Views** (switch inside `Aa` or with the quick Book/Page icon in the top bar):
  1. **Single page + Vertical scroll** — calm continuous reading.
  2. **Single page + Page turn (3D)** — realistic single-leaf 3D flip off the left binding edge.
  3. **2-page book + Scroll spreads** — vertical scrolling column of open hardcover book spreads with curved center spine gutter shadow and stacked outer page edges.
  4. **2-page book + Page turn (3D)** — open physical book spread with a **double-sided 3D leaf flip**, directional specular sheen, progressive cast shadows, and **1:1 interactive finger/mouse drag** (velocity-aware snap/cancel, interruptible, and `prefers-reduced-motion` aware).
- **Distraction-free chrome**: Tap the center of any page to show/hide translucent floating toolbars. Automatically falls back to single page on narrow screens.
- **Jump-back pill & Go-to-Page**: Teleporting via TOC, search, bookmarks, or scrubber shows a one-tap *"Return to …"* pill. Click the page counter on PDFs to jump straight to a page.

### Supported Formats
- **PDF (`pdfjs-dist`)**: Windowed on-demand page rendering, Retina DPR scaling, fit-to-width / fit-to-page / custom zoom, `Ctrl/Cmd + Wheel` zoom, cached full-text search, **PDF night mode** (`filter: invert(1) hue-rotate(180deg)` applied only to the page canvas) with a one-tap **Original colours** switch, hardcover spread pairing (`[flyleaf | p.1]`, `[p.2 | p.3]`, …), and **Apple Pencil / Pointer ink annotations** stored in normalized `[0..1]` page coordinates with a dual-canvas renderer, night-mode-aware highlighter blend (`screen` on dark pages, `multiply` on light), and batch undo/redo (including undo for Clear Page).
- **EPUB (`epubjs` + `jszip` + `dompurify`)**: Scripted content disabled (`allowScriptedContent: false` + `sandbox="allow-same-origin"`), XML-safe sanitization blocking external book resources by default, fixed-layout (`pre-paginated`) respect, native `spread: 'always'` 2-page view with synchronized turning leaf animation, live theme/font/size/line-spacing/margins, TOC, CFI resume, highlights, and search.
- **TXT**: Safe plain-text rendering with preserved paragraphs, auto-detected heading TOC, shared typography controls (defaults to **Georgia 20px / 1.8**), adaptive balanced pagination for 2-page scroll and 3D flips, exact DOM-range highlight offsets (accurate for repeated phrases and iPad touch selection), and search.

### Themes & Typography
- **Exact Presets**: Light (`#FFFFFF`/`#222222`), Dark (`#121212`/`#E0E0E0`), Pure black (`#000000`/`#CCCCCC`), Sepia (`#F4ECD8`/`#5B4636`), Warm night (`#191714`/`#D6C5A8`), plus **Custom** colors with live WCAG contrast ratio (`AA`/`AAA`) preview.
- **Bundled Local Fonts**: Inter, Literata, and Newsreader (`.woff2` precached offline) plus Georgia, New York / Iowan, and Monospace.

### Privacy, Offline Storage & Library
- **Zero-upload architecture**: Content fingerprinting (`SHA-256`) remembers progress even when a book is read in temporary memory only.
- **Opt-in offline copies**: Book bytes are stored in IndexedDB **only** when you choose **Keep offline**, with graceful `QuotaExceededError` memory-only fallback and a re-select prompt for missing files.
- **Separate data controls**: Remove saved offline book copies independently from erasing reading history, plus portable **JSON backup export/import**.
- **Personal Library**: 2:3 hardcover covers with spine groove & stacked page edges, cloth-bound fallback covers, edit metadata (title, author, cover tint), search/filter/sort, Covers/List view, and 3 built-in real sample editions (PDF, EPUB, TXT) ready on first open.
- **Insights & Idea Graph**: Daily reading streaks, 14-day activity chart, measured reading pace (WPM / pages per hour), per-book ETA, and an offline knowledge graph linking books, tags, highlights, and recurring concepts.
- **Optional AI Companion (off by default)**: Configurable for a private local Qwen / Ollama endpoint. Shows the exact passage and endpoint and requires explicit consent before sending anything (Explain, First principles, Vocabulary, Summary, Quiz, and source-linked Flashcards).

### Performance
- Route- and format-level `React.lazy` code splitting keeps the initial entry bundle at `~388 KB` (`121 KB` gzipped) with zero eager `pdfjs` or `epubjs` preloads.
- Compositor-only animations (`transform`/`opacity`), zero-re-render 3D drag physics, `rAF`-throttled scroll tracking, dual-canvas PDF ink, and `.woff2`-only offline precaching (`~3.0 MB` total including bundled PDF worker and sample books).

## Keyboard Shortcuts (While Reading)

| Shortcut | Action |
| --- | --- |
| `←` / `→`, `J` / `K` | Previous / next page or spread |
| `Space` / `Shift+Space` | Next / previous page or spread |
| `F` | Toggle distraction-free floating toolbars |
| `B` | Toggle bookmark at current passage |
| `Cmd/Ctrl + F` | Open in-book search |
| `Esc` | Close active popover, drawer, or modal |

## Local Development & Scripts

```bash
npm install
npm run dev -- --host      # Run dev server (open the LAN URL in Safari on iPad)
npm run typecheck          # Run TypeScript checks
npm run build              # Typecheck + build static PWA into dist/
npm run preview            # Serve the production build locally
npm run generate:assets    # Regenerate public/icons/ and public/samples/
```

## Deploying (₹0 Static Hosting)

Deploy the `dist/` directory to **Cloudflare Pages** or any HTTPS static host. On iPad Safari, open the site and choose **Share → Add to Home Screen** for a full-screen offline-cached app experience.

## iPad Hardware Release Checks

Available inside **Settings → iPad Check**:
1. **Reopen and rotate** — confirm the exact passage returns after closing, rotating portrait↔landscape, or resizing text in PDF, EPUB, and TXT.
2. **Airplane mode** — save a copy with **Keep offline**, enable Airplane mode, and relaunch from Home Screen. Missing copies prompt you to re-select from Files.
3. **Privacy and visuals** — confirm zero book data leaves the browser, and test Night Mode + **Original colours** on Page 6 of the sample PDF monograph.

## Project Structure

```text
src/
├── components/
│   ├── brand/        # Folio monogram mark
│   ├── library/      # TopNav, ContinueHero, Bookshelf, BookCover, BookCardMenu, DropOverlay
│   ├── modals/       # SettingsModal, AiConsentModal, MissingCopyModal, NoteEditorModal, EditBookModal
│   ├── reader/       # ReaderShell, ReaderToolbar, AppearancePopover, BookSpreadFlip, PdfReader,
│   │                 # PdfInkLayer, PdfInkToolbar, EpubReader, TxtReader, SideDrawer, SelectionPopover
│   ├── ui/           # ToastViewport, ContrastBadge
│   └── views/        # InsightsView, IdeaGraphView
├── db/               # Dexie.js IndexedDB schema & storage estimator
├── lib/              # Themes/WCAG, hashing, fileImport, epubEngine, pdfWorker, backup, ideaGraph, aiClient
└── store/            # Zustand stores (preferences, library, UI)
```
