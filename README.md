# Folio — Private Book Reader for iPad & Web

A calm, local-first, open-source book reader built with React, TypeScript, Tailwind CSS, Vite, Zustand, Dexie.js (IndexedDB), PDF.js, epub.js, and `vite-plugin-pwa`. No account, no backend, no analytics, and zero file uploads.

## Key Features

- **Formats**:
  - **PDF**: Windowed on-demand PDF.js rendering, DPR scaling, fit-to-width / fit-to-page / custom zoom, `Ctrl/Cmd + Wheel` zoom, continuous scroll & single-page swipe, text selection & cached full-text search, **PDF night mode** (`filter: invert(1) hue-rotate(180deg)` on the page canvas only) with a one-tap **Original colours** switch, and **Apple Pencil / Pointer ink annotations** stored in normalized `[0..1]` page coordinates with dual-canvas rendering, night-mode-aware highlighter blend (`screen` on dark pages, `multiply` on light), and undo/redo (including undo for Clear Page).
  - **EPUB**: Hardened `epub.js` reader with JavaScript disabled (`allowScriptedContent: false` + `sandbox="allow-same-origin"`), XML-safe sanitization blocking external book resources by default, fixed-layout (`pre-paginated`) respect, live theme/font/size/line-spacing/margins, TOC, CFI resume, highlights, and search.
  - **TXT**: Safe plain-text rendering with preserved paragraphs, auto-detected headings TOC, shared typography controls (defaults to **Georgia 20px / 1.8**), exact DOM-range highlight offsets (handles repeated phrases & iPad touch selection), pagination/scroll, and search.
- **Themes**: Light (`#FFFFFF`/`#222222`), Dark (`#121212`/`#E0E0E0`), Pure black (`#000000`/`#CCCCCC`), Sepia (`#F4ECD8`/`#5B4636`), Warm night (`#191714`/`#D6C5A8`), and Custom with live WCAG contrast ratio preview.
- **Privacy & Storage**:
  - Content fingerprinting (SHA-256) tracks progress even when files are opened in temporary memory only.
  - Book bytes are saved in IndexedDB **only** when you explicitly choose **Keep offline**.
  - Separate controls to **Remove offline copies** vs **Erase reading history**, plus portable **JSON backup export/import**.
  - All fonts (`Inter`, `Literata`, `Newsreader`), PDF worker, and icons are bundled locally and precached for offline PWA use.
- **Library, Insights & Optional AI**:
  - Bookshelf with 2:3 hardcover covers, cloth-bound fallback generator, metadata editing (title, author, cover tint), search/filter/sort, and Covers/List views.
  - Reading streaks, 14-day activity chart, measured reading pace (WPM / pages per hour), and per-book estimated time remaining.
  - Local cross-book **Idea Graph** linking books, tags, highlights, and recurring concepts offline.
  - **Optional AI Companion** (off by default): configure a private local Qwen / Ollama endpoint; every request displays the exact passage and asks explicit consent before sending.
- **Keyboard Shortcuts (while reading)**: `←`/`→`, `J`/`K`, `Space`/`Shift+Space` page nav · `F` toggle chrome · `B` bookmark · `Cmd/Ctrl+F` search · `Esc` close overlays.

## Scripts

```bash
npm install
npm run dev -- --host      # Run dev server (accessible from iPad on same LAN)
npm run typecheck          # Run TypeScript check
npm run build              # Typecheck + build static PWA into dist/
npm run preview            # Serve dist/ locally
npm run generate:assets    # Regenerate public/icons/ and public/samples/
```

## Deploying (₹0 Static Hosting)

Deploy the `dist/` folder directly to **Cloudflare Pages** or any HTTPS static host. On iPad Safari, open the site and choose **Share → Add to Home Screen** for a full-screen offline-cached app experience.
