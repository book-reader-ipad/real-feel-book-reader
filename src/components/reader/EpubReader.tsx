import {
  useEffect,
  useMemo,
  useRef,
  useState,
  forwardRef,
  useImperativeHandle,
} from 'react';
import ePub, { type Book, type Rendition, type NavItem } from 'epubjs';
import { Loader2, AlertTriangle } from 'lucide-react';
import { usePrefsStore } from '../../store/usePrefsStore';
import { useLibraryStore } from '../../store/useLibraryStore';
import { buildEpubThemeCss, sanitizeEpubDocument } from '../../lib/epubEngine';
import { FONT_STACKS, HIGHLIGHT_COLORS, resolveTheme } from '../../lib/themes';
import { BookSpreadFlip, type BookSpreadFlipHandle } from './BookSpreadFlip';
import type {
  BookRecord,
  ReadingProgressRecord,
  SearchResult,
  TocItem,
} from '../../types';
import type { ReaderHandle } from './PdfReader';

interface EpubReaderProps {
  book: BookRecord;
  buffer: ArrayBuffer;
  initialProgress?: ReadingProgressRecord;
  onLocationChange: (loc: {
    percentage: number;
    label: string;
    epubCfi?: string;
    epubChapterTitle?: string;
  }) => void;
  onTocLoaded: (toc: TocItem[]) => void;
  onBlockedExternalChange: (count: number) => void;
  onSelection: (info: {
    text: string;
    x: number;
    y: number;
    epubCfi: string;
    percentage: number;
  } | null) => void;
  onCenterTap: () => void;
}

export const EpubReader = forwardRef<ReaderHandle, EpubReaderProps>(function EpubReader(
  {
    book,
    buffer,
    initialProgress,
    onLocationChange,
    onTocLoaded,
    onBlockedExternalChange,
    onSelection,
    onCenterTap,
  },
  ref,
) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const flipOverlayRef = useRef<BookSpreadFlipHandle>(null);
  const bookRef = useRef<Book | null>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const currentCfiRef = useRef<string | undefined>(initialProgress?.epubCfi);
  const currentPctRef = useRef<number>(initialProgress?.percentage ?? 0);
  const currentLabelRef = useRef<string>('Chapter');
  const blockedCountRef = useRef<number>(0);
  const turnTimerRef = useRef<number | undefined>(undefined);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locationsReady, setLocationsReady] = useState(false);
  const [flipping, setFlipping] = useState<'next' | 'prev' | null>(null);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  });

  const themeId = usePrefsStore((s) => s.themeId);
  const customBg = usePrefsStore((s) => s.customBg);
  const customText = usePrefsStore((s) => s.customText);
  const fontFamily = usePrefsStore((s) => s.fontFamily);
  const fontSize = usePrefsStore((s) => s.fontSize);
  const lineHeight = usePrefsStore((s) => s.lineHeight);
  const marginX = usePrefsStore((s) => s.marginX);
  const readingMode = usePrefsStore((s) => s.readingMode);
  const pageLayout = usePrefsStore((s) => s.pageLayout);

  const effectiveSpread = pageLayout === 'spread' && viewport.w >= 760;

  const highlights = useLibraryStore((s) => s.highlights);
  const bookHighlights = useMemo(
    () => highlights.filter((h) => h.bookId === book.id && Boolean(h.epubCfi)),
    [highlights, book.id],
  );

  const applyReaderStyles = (rend: Rendition) => {
    const theme = resolveTheme(themeId, customBg, customText);
    const fontCss = FONT_STACKS[fontFamily]?.css ?? FONT_STACKS.georgia.css;
    const css = buildEpubThemeCss({
      bg: theme.bg,
      text: theme.text,
      accent: theme.accent,
      fontCss,
      fontSize,
      lineHeight,
      marginX: effectiveSpread ? Math.min(44, Math.max(24, marginX)) : marginX,
      isFixedLayout: book.isFixedLayout,
    });
    if (effectiveSpread && readingMode === 'scroll' && !book.isFixedLayout) {
      css.body = {
        ...css.body,
        'max-width': '1180px !important',
        'column-count': '2 !important',
        'column-gap': '72px !important',
        'column-rule': `1px solid ${theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(28,25,23,0.09)'} !important`,
      };
    }
    rend.themes.register('folio-active', css);
    rend.themes.select('folio-active');
  };

  // Initialize hardened epub.js book & rendition
  useEffect(() => {
    const container = viewerRef.current;
    if (!container) return;
    let cancelled = false;
    container.innerHTML = '';
    blockedCountRef.current = 0;
    onBlockedExternalChange(0);

    let epubBook: Book | null = null;
    let rendition: Rendition | null = null;

    (async () => {
      try {
        setLoading(true);
        setError(null);
        epubBook = ePub(buffer.slice(0));
        bookRef.current = epubBook;

        // Defense-in-depth: sanitize every chapter before display & block external network calls
        epubBook.spine.hooks.content.register((doc: Document) => {
          const res = sanitizeEpubDocument(doc);
          if (res.blockedExternalCount > 0) {
            blockedCountRef.current += res.blockedExternalCount;
            onBlockedExternalChange(blockedCountRef.current);
          }
        });

        await epubBook.ready;
        if (cancelled) return;

        // Load TOC
        const nav = await epubBook.loaded.navigation;
        if (cancelled) return;
        const flatten = (items: NavItem[], level = 0): TocItem[] => {
          const out: TocItem[] = [];
          for (const it of items) {
            out.push({
              id: it.id || it.href,
              label: it.label.trim(),
              href: it.href,
              level,
            });
            if (it.subitems?.length) out.push(...flatten(it.subitems, level + 1));
          }
          return out;
        };
        onTocLoaded(flatten(nav.toc ?? []));

        const isFixed = Boolean(book.isFixedLayout);
        rendition = epubBook.renderTo(container, {
          width: '100%',
          height: '100%',
          spread: isFixed ? 'auto' : effectiveSpread && readingMode === 'paginated' ? 'always' : 'none',
          flow: isFixed ? 'paginated' : readingMode === 'paginated' ? 'paginated' : 'scrolled-doc',
          allowScriptedContent: false, // Explicitly disables JavaScript inside EPUB iframes!
        });
        renditionRef.current = rendition;
        applyReaderStyles(rendition);

        // Enforce iframe sandbox without allow-scripts on every rendered section
        rendition.on('rendered', (_section: unknown, view: { iframe?: HTMLIFrameElement }) => {
          if (view?.iframe) {
            view.iframe.setAttribute('sandbox', 'allow-same-origin');
            view.iframe.setAttribute('referrerpolicy', 'no-referrer');
          }
        });

        // Handle clicks inside the EPUB iframe for center-tap distraction-free toggle & 3D leaf turns
        rendition.on('click', (ev: MouseEvent) => {
          const iframeSel = (ev.view as Window | undefined)?.getSelection?.()?.toString().trim();
          if (iframeSel) return;
          const x = ev.clientX;
          const winW = ev.view?.innerWidth || window.innerWidth;
          const frac = x / Math.max(1, winW);
          if (readingMode === 'paginated' && frac < 0.22) {
            triggerEpubTurn('prev');
          } else if (readingMode === 'paginated' && frac > 0.78) {
            triggerEpubTurn('next');
          } else {
            onCenterTap();
          }
        });

        // Handle text selection inside chapter iframe
        rendition.on('selected', (cfiRange: string, contents: { window: Window; document: Document }) => {
          const sel = contents.window.getSelection();
          const txt = sel?.toString().trim() ?? '';
          if (txt.length < 2) return;
          let x = window.innerWidth / 2;
          let y = window.innerHeight * 0.42;
          try {
            const range = sel?.getRangeAt(0);
            const rect = range?.getBoundingClientRect();
            const iframeRect = viewerRef.current?.querySelector('iframe')?.getBoundingClientRect();
            if (rect && iframeRect) {
              x = iframeRect.left + rect.left + rect.width / 2;
              y = iframeRect.top + rect.top;
            }
          } catch {
            // fallback to centered
          }
          onSelection({
            text: txt,
            x,
            y,
            epubCfi: cfiRange,
            percentage: currentPctRef.current,
          });
        });

        // Track location updates
        rendition.on('relocated', (loc: { start?: { cfi?: string; href?: string; percentage?: number } }) => {
          const cfi = loc.start?.cfi;
          if (!cfi) return;
          currentCfiRef.current = cfi;

          let pct = currentPctRef.current;
          if (epubBook?.locations && epubBook.locations.length() > 0) {
            pct = epubBook.locations.percentageFromCfi(cfi) * 100;
          } else if (typeof loc.start?.percentage === 'number') {
            pct = loc.start.percentage * 100;
          }
          pct = Math.max(0, Math.min(100, pct));
          currentPctRef.current = pct;

          const href = loc.start?.href ?? '';
          const matchNav = nav.toc?.find((it) => href && it.href.includes(href.split('#')[0]));
          const label = matchNav?.label?.trim() || `${Math.round(pct)}% through book`;
          currentLabelRef.current = label;

          onLocationChange({
            percentage: pct,
            label,
            epubCfi: cfi,
            epubChapterTitle: matchNav?.label?.trim(),
          });
        });

        // Display initial saved CFI (after layout!) or start of book
        const target = currentCfiRef.current || initialProgress?.epubCfi;
        if (target) {
          try {
            await rendition.display(target);
          } catch {
            await rendition.display();
          }
        } else {
          await rendition.display();
        }
        if (cancelled) return;
        setLoading(false);

        // Generate CFI percentage locations asynchronously in background
        epubBook.locations
          .generate(1024)
          .then(() => {
            if (!cancelled) setLocationsReady(true);
          })
          .catch(() => {});
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to open this EPUB file. It may be damaged or use unsupported DRM.',
          );
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(turnTimerRef.current);
      try {
        rendition?.destroy();
        epubBook?.destroy();
      } catch {
        // ignore cleanup errors
      }
      renditionRef.current = null;
      bookRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, buffer, readingMode, effectiveSpread]);

  // Animated 3D turning leaf synced cleanly with epub.js spread navigation
  const triggerEpubTurn = (dir: 'next' | 'prev') => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (readingMode !== 'paginated' || prefersReduced) {
      if (dir === 'next') void renditionRef.current?.next();
      else void renditionRef.current?.prev();
      return;
    }
    setFlipping(dir);
    requestAnimationFrame(() => {
      if (dir === 'next') flipOverlayRef.current?.turnForward();
      else flipOverlayRef.current?.turnBackward();
    });
    // Advance underlying iframe right as turning leaf sweeps past 90° so new spread reveals seamlessly
    window.clearTimeout(turnTimerRef.current);
    turnTimerRef.current = window.setTimeout(() => {
      if (dir === 'next') void renditionRef.current?.next();
      else void renditionRef.current?.prev();
    }, 240);
  };

  // Live theme & typography updates without reloading the book!
  useEffect(() => {
    const rend = renditionRef.current;
    if (!rend) return;
    applyReaderStyles(rend);
    // Re-anchor current CFI after layout shifts
    if (currentCfiRef.current) {
      const cfi = currentCfiRef.current;
      const w = viewerRef.current?.clientWidth || window.innerWidth;
      const h = viewerRef.current?.clientHeight || window.innerHeight;
      requestAnimationFrame(() => {
        try {
          rend.resize(w, h);
          void rend.display(cfi);
        } catch {
          // ignore
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeId, customBg, customText, fontFamily, fontSize, lineHeight, marginX]);

  // Sync saved highlights visually inside the EPUB iframe without duplicating annotations
  const appliedHlsRef = useRef<Map<string, { cfi: string; sig: string }>>(new Map());
  useEffect(() => {
    const rend = renditionRef.current;
    if (!rend) return;
    const dark = resolveTheme(themeId, customBg, customText).isDark;
    const activeIds = new Set(bookHighlights.map((h) => h.id));

    for (const [prevId, meta] of appliedHlsRef.current.entries()) {
      if (!activeIds.has(prevId)) {
        try {
          rend.annotations.remove(meta.cfi, 'highlight');
        } catch {
          // ignore
        }
        appliedHlsRef.current.delete(prevId);
      }
    }

    for (const hl of bookHighlights) {
      if (!hl.epubCfi) continue;
      const sig = `${hl.color}:${dark ? 'd' : 'l'}`;
      const existing = appliedHlsRef.current.get(hl.id);
      if (existing && existing.sig === sig) continue;
      if (existing) {
        try {
          rend.annotations.remove(existing.cfi, 'highlight');
        } catch {
          // ignore
        }
      }
      try {
        rend.annotations.add('highlight', hl.epubCfi, {}, undefined, 'folio-hl', {
          fill: dark ? HIGHLIGHT_COLORS[hl.color].bgDark : HIGHLIGHT_COLORS[hl.color].bgLight,
          'fill-opacity': '1',
          'mix-blend-mode': dark ? 'screen' : 'multiply',
        });
        appliedHlsRef.current.set(hl.id, { cfi: hl.epubCfi, sig });
      } catch {
        // ignore invalid CFIs
      }
    }
  }, [bookHighlights, themeId, customBg, customText]);

  // Preserve current passage on window / iPad orientation resize
  useEffect(() => {
    let timer: number | undefined;
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const rend = renditionRef.current;
        const el = viewerRef.current;
        if (rend && el) {
          try {
            rend.resize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
          } catch {
            // ignore
          }
        }
      }, 150);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useImperativeHandle(ref, () => ({
    prev: () => {
      triggerEpubTurn('prev');
    },
    next: () => {
      triggerEpubTurn('next');
    },
    scrubToPercent: (percent) => {
      const b = bookRef.current;
      const rend = renditionRef.current;
      if (!b || !rend) return;
      if (locationsReady && b.locations.length() > 0) {
        const cfi = b.locations.cfiFromPercentage(Math.max(0, Math.min(0.999, percent / 100)));
        if (cfi) void rend.display(cfi);
      } else {
        const spineItems = (b.spine as unknown as { items?: Array<{ href: string }> }).items ?? [];
        if (spineItems.length > 0) {
          const idx = Math.min(
            spineItems.length - 1,
            Math.max(0, Math.round((percent / 100) * (spineItems.length - 1))),
          );
          void rend.display(spineItems[idx].href);
        }
      }
    },
    jumpToToc: (item) => {
      if (item.href) void renditionRef.current?.display(item.href);
    },
    jumpToPage: () => {},
    jumpToProgress: (spec) => {
      if (spec.epubCfi) void renditionRef.current?.display(spec.epubCfi);
    },
    search: async (query) => {
      const b = bookRef.current;
      if (!b) return [];
      const q = query.trim();
      if (!q) return [];
      const hits: SearchResult[] = [];
      const spine = b.spine as unknown as {
        spineItems: Array<{
          href: string;
          load: (fn: unknown) => Promise<unknown>;
          find: (q: string) => Array<{ cfi: string; excerpt: string }>;
          unload: () => void;
        }>;
      };
      const items = spine.spineItems ?? [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        try {
          await item.load(b.load.bind(b));
          const found = item.find(q);
          for (const f of found.slice(0, 5)) {
            const snippet = f.excerpt.replace(/\s+/g, ' ').trim();
            const idx = snippet.toLowerCase().indexOf(q.toLowerCase());
            hits.push({
              id: `epub-hit-${i}-${f.cfi}`,
              snippet,
              matchStart: Math.max(0, idx),
              matchEnd: idx >= 0 ? idx + q.length : 0,
              label: `Section ${i + 1}`,
              epubCfi: f.cfi,
              epubHref: item.href,
              percentage: (i / Math.max(1, items.length - 1)) * 100,
            });
            if (hits.length >= 40) break;
          }
          item.unload();
        } catch {
          // continue searching remaining chapters
        }
        if (hits.length >= 40) break;
      }
      return hits;
    },
    getCurrentLocation: () => ({
      percentage: currentPctRef.current,
      label: currentLabelRef.current,
      epubCfi: currentCfiRef.current,
    }),
  }));

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div
          className="glass-chrome max-w-md rounded-3xl p-6 text-center"
          style={{ color: 'var(--chrome-text)' }}
        >
          <AlertTriangle className="mx-auto h-7 w-7 text-amber-500" />
          <h3 className="font-display mt-3 text-xl font-semibold">Unable to display EPUB</h3>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
            {error}
          </p>
        </div>
      </div>
    );
  }

  const theme = resolveTheme(themeId, customBg, customText);
  const spreadSlotW = effectiveSpread
    ? Math.max(300, Math.min(580, Math.round((viewport.w - 84) / 2)))
    : Math.max(300, Math.min(780, viewport.w - 48));
  const spreadSlotH = Math.max(400, Math.min(780, viewport.h - 156));

  const paperLeaf = (
    <div
      className="h-full w-full"
      style={{
        backgroundColor: theme.bg,
        backgroundImage: theme.isDark
          ? 'linear-gradient(90deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.12) 100%)'
          : 'linear-gradient(90deg, rgba(0,0,0,0.035) 0%, rgba(255,255,255,0.22) 50%, rgba(0,0,0,0.025) 100%)',
      }}
    />
  );

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
      style={{
        backgroundColor:
          effectiveSpread || readingMode === 'paginated'
            ? theme.isDark
              ? '#0E0D0C'
              : '#E7E3D9'
            : theme.bg,
        color: theme.text,
        transition: 'background-color 280ms ease',
      }}
    >
      {loading && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div
            className="flex flex-col items-center gap-3 text-sm"
            style={{ color: 'var(--app-muted)' }}
          >
            <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--app-accent)' }} />
            <span>Opening EPUB safely (scripts disabled)…</span>
          </div>
        </div>
      )}

      <div
        className={`relative ${
          effectiveSpread
            ? 'book-spread-board p-[6px] sm:p-[8px]'
            : readingMode === 'paginated'
              ? 'book-spread-board rounded-xl'
              : 'h-full w-full'
        }`}
        style={
          effectiveSpread
            ? { backgroundColor: book.coverAccent ?? '#2A2724', borderRadius: '11px' }
            : undefined
        }
      >
        <div
          className={`relative ${
            effectiveSpread
              ? 'book-spread-edges overflow-hidden rounded-[5px]'
              : readingMode === 'paginated'
                ? 'overflow-hidden rounded-xl'
                : 'h-full w-full'
          }`}
          style={
            effectiveSpread
              ? {
                  width: `${spreadSlotW * 2}px`,
                  height: `${spreadSlotH}px`,
                  backgroundColor: theme.bg,
                }
              : readingMode === 'paginated'
                ? {
                    width: `${spreadSlotW}px`,
                    height: `${spreadSlotH}px`,
                    backgroundColor: theme.bg,
                  }
                : { backgroundColor: theme.bg }
          }
        >
          <div
            ref={viewerRef}
            className={`h-full w-full ${
              effectiveSpread || readingMode === 'paginated' ? '' : 'pb-16 pt-14'
            }`}
            style={{ backgroundColor: theme.bg }}
          />
          {effectiveSpread && <div aria-hidden="true" className="book-spine-gutter" />}

          {/* 3D Turning Paper Leaf overlay synchronized with EPUB spread turns */}
          {flipping && (
            <div className="pointer-events-none absolute inset-0 z-30">
              <BookSpreadFlip
                ref={flipOverlayRef}
                layout={effectiveSpread ? 'spread' : 'single'}
                pageWidth={spreadSlotW}
                pageHeight={spreadSlotH}
                canGoPrev
                canGoNext
                onCommitNext={() => setFlipping(null)}
                onCommitPrev={() => setFlipping(null)}
                dragDisabled
                paperBg="transparent"
                coverTint="transparent"
                currentLeft={flipping === 'prev' ? paperLeaf : null}
                currentRight={flipping === 'next' ? paperLeaf : null}
                nextLeft={paperLeaf}
                nextRight={null}
                prevLeft={null}
                prevRight={flipping === 'prev' ? paperLeaf : null}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
