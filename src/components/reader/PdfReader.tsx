import {
  memo,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from 'react';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import { Loader2, AlertTriangle, ExternalLink } from 'lucide-react';
import { isAbortPdfError, isPasswordPdfError, openPdfLoadingTask } from '../../lib/pdfWorker';
import { usePrefsStore } from '../../store/usePrefsStore';
import { useUiStore } from '../../store/useUiStore';
import { useLibraryStore } from '../../store/useLibraryStore';
import { PdfInkLayer } from './PdfInkLayer';
import { PdfInkToolbar } from './PdfInkToolbar';
import { BookSpreadFlip, type BookSpreadFlipHandle } from './BookSpreadFlip';
import { HIGHLIGHTER_SWATCHES, INK_SWATCHES } from '../../lib/themes';
import type {
  BookRecord,
  InkPoint,
  InkStrokeRecord,
  InkTool,
  ReadingProgressRecord,
  SearchResult,
  TocItem,
} from '../../types';

export interface ReaderHandle {
  prev: () => void;
  next: () => void;
  scrubToPercent: (percent: number) => void;
  jumpToToc: (item: TocItem) => void;
  jumpToPage: (page: number) => void;
  jumpToProgress: (spec: { pdfPage?: number; epubCfi?: string; txtCharOffset?: number; percentage: number }) => void;
  search: (query: string) => Promise<SearchResult[]>;
  getCurrentLocation: () => {
    percentage: number;
    label: string;
    pdfPage?: number;
    pdfOffsetRatio?: number;
    excerpt?: string;
  };
}

interface PdfReaderProps {
  book: BookRecord;
  buffer: ArrayBuffer;
  initialProgress?: ReadingProgressRecord;
  onLocationChange: (loc: {
    percentage: number;
    label: string;
    pdfPage: number;
    pdfOffsetRatio: number;
  }) => void;
  onTocLoaded: (toc: TocItem[]) => void;
  onSelection: (info: {
    text: string;
    x: number;
    y: number;
    pdfPage: number;
    percentage: number;
  } | null) => void;
  onCenterTap: () => void;
}

interface PageCanvasProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  height: number;
  shouldRender: boolean;
  nightInvert: boolean;
  strokes: InkStrokeRecord[];
  inkActive: boolean;
  inkTool: InkTool;
  inkColor: string;
  inkWidth: number;
  onAddStroke: (pageNumber: number, stroke: {
    tool: 'pen' | 'highlighter';
    color: string;
    width: number;
    points: InkPoint[];
  }) => void;
  onEraseStroke: (id: string) => void;
  onTextSelect: (pageNumber: number, text: string, x: number, y: number) => void;
  onTextExtracted: (pageNumber: number, fullText: string) => void;
  onPageMeasured: (pageNumber: number, w: number, h: number) => void;
}

const EMPTY_STROKES: InkStrokeRecord[] = [];

function pdfPercent(page: number, ratio: number, total: number): number {
  if (total <= 1) return Math.min(100, Math.max(0, ratio * 100));
  const raw = ((page - 1 + Math.min(0.999, Math.max(0, ratio))) / (total - 0.001)) * 100;
  return Math.min(100, Math.max(0, raw));
}

/** Build authentic hardcover book spreads: [flyleaf, 1], [2, 3], [4, 5], ... */
function buildPdfSpreads(total: number): Array<[number | null, number | null]> {
  if (total <= 0) return [];
  const spreads: Array<[number | null, number | null]> = [[null, 1]];
  for (let p = 2; p <= total; p += 2) {
    spreads.push([p, p + 1 <= total ? p + 1 : null]);
  }
  return spreads;
}

function findSpreadIndexForPage(spreads: Array<[number | null, number | null]>, page: number): number {
  const idx = spreads.findIndex(([l, r]) => l === page || r === page);
  return idx >= 0 ? idx : 0;
}

function PdfFlyleaf({ nightInvert }: { nightInvert: boolean }) {
  return (
    <div
      className="flex h-full w-full items-center justify-center"
      style={{
        backgroundColor: nightInvert ? '#161514' : '#FAF8F3',
        color: nightInvert ? 'rgba(255,255,255,0.16)' : 'rgba(28,25,23,0.18)',
      }}
    >
      <div className="h-[82%] w-[78%] rounded-sm border border-current opacity-50" />
    </div>
  );
}

const PdfPageSurface = memo(function PdfPageSurface({
  pdf,
  pageNumber,
  width,
  height,
  shouldRender,
  nightInvert,
  strokes,
  inkActive,
  inkTool,
  inkColor,
  inkWidth,
  onAddStroke,
  onEraseStroke,
  onTextSelect,
  onTextExtracted,
  onPageMeasured,
}: PageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!shouldRender || width <= 0 || height <= 0) {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      return;
    }
    let cancelled = false;
    let renderTask: RenderTask | null = null;

    (async () => {
      try {
        setRendering(true);
        const page: PDFPageProxy = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const baseVp = page.getViewport({ scale: 1 });
        onPageMeasured(pageNumber, baseVp.width, baseVp.height);
        const scale = width / baseVp.width;
        const vp = page.getViewport({ scale });
        // Keep backing canvas well below iPadOS Safari's WebKit GPU memory ceiling (safe for 300+ page books)
        const maxDprForSafari = Math.sqrt(4_800_000 / Math.max(1, vp.width * vp.height));
        const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, maxDprForSafari));

        const targetCanvas = canvasRef.current;
        if (!targetCanvas) return;
        const targetW = Math.round(vp.width * dpr);
        const targetH = Math.round(vp.height * dpr);
        targetCanvas.width = targetW;
        targetCanvas.height = targetH;
        targetCanvas.style.width = `${width}px`;
        targetCanvas.style.height = `${height}px`;

        const ctx = targetCanvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport: vp });
        await renderTask.promise;
        if (cancelled) return;

        // Lightweight selectable text overlay + cache plain text for instant search
        const textContainer = textLayerRef.current;
        if (textContainer) {
          const tc = await page.getTextContent();
          if (cancelled) return;
          const frag = document.createDocumentFragment();
          const joined: string[] = [];
          for (const item of tc.items) {
            if (!('str' in item) || !item.str) continue;
            joined.push(item.str);
            const span = document.createElement('span');
            span.textContent = item.str;
            const tx = item.transform;
            const x = tx[4] * scale;
            const fontH = Math.hypot(tx[2], tx[3]) * scale;
            const y = vp.height - tx[5] * scale - fontH * 0.88;
            span.style.left = `${x}px`;
            span.style.top = `${y}px`;
            span.style.fontSize = `${Math.max(6, fontH)}px`;
            span.style.fontFamily = 'sans-serif';
            const targetItemW = (item.width || 0) * scale;
            if (targetItemW > 0 && item.str.length > 0) {
              span.style.transform = `scaleX(${Math.min(1.6, Math.max(0.65, targetItemW / Math.max(1, item.str.length * fontH * 0.52)))})`;
            }
            frag.appendChild(span);
          }
          textContainer.replaceChildren(frag);
          onTextExtracted(pageNumber, joined.join(' ').replace(/\s+/g, ' '));
        }
      } catch {
        // cancelled render tasks throw RenderingCancelledException
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel();
      // Immediately release GPU canvas memory when page scrolls out of window (prevents iPad Safari Jetsam crash!)
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
    };
  }, [pdf, pageNumber, width, height, shouldRender, onTextExtracted, onPageMeasured]);

  const handleMouseUp = () => {
    if (inkActive) return;
    const sel = window.getSelection();
    const txt = sel?.toString().trim() ?? '';
    if (txt.length >= 2 && sel && sel.rangeCount > 0) {
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        onTextSelect(pageNumber, txt, rect.left + rect.width / 2, rect.top);
      }
    }
  };

  const handleAdd = useCallback(
    (s: { tool: 'pen' | 'highlighter'; color: string; width: number; points: InkPoint[] }) =>
      onAddStroke(pageNumber, s),
    [onAddStroke, pageNumber],
  );

  return (
    <div
      className="relative mx-auto overflow-hidden rounded-lg bg-white shadow-[0_14px_40px_-20px_rgba(0,0,0,0.28)]"
      style={{
        width: `${width}px`,
        height: `${height}px`,
        contain: 'layout style paint',
      }}
      onMouseUp={handleMouseUp}
    >
      {/* Night mode CSS filter applied ONLY to the rendered PDF page canvas (no animated filter repaint!) */}
      <canvas
        ref={canvasRef}
        className={`block h-full w-full ${nightInvert ? 'pdf-dark-mode' : ''}`}
      />

      {!shouldRender && (
        <div
          className="absolute inset-0 flex items-center justify-center text-xs"
          style={{
            backgroundColor: nightInvert ? '#181818' : '#fafaf8',
            color: nightInvert ? '#888' : '#999',
          }}
        >
          Page {pageNumber}
        </div>
      )}

      {rendering && shouldRender && (
        <div className="pointer-events-none absolute right-2.5 top-2.5 rounded-full bg-black/45 p-1 text-white">
          <Loader2 className="h-3 w-3 animate-spin" />
        </div>
      )}

      {/* Selectable text layer */}
      <div
        ref={textLayerRef}
        className={`pdf-text-layer ${inkActive ? 'pointer-events-none' : ''}`}
      />

      {/* Dual-canvas normalized [0..1] Apple Pencil / Ink overlay */}
      <PdfInkLayer
        width={width}
        height={height}
        strokes={strokes}
        active={inkActive}
        nightInvert={nightInvert}
        tool={inkTool}
        color={inkColor}
        strokeWidth={inkWidth}
        onAddStroke={handleAdd}
        onEraseStroke={onEraseStroke}
      />

      <span className="pointer-events-none absolute bottom-2 right-2.5 z-10 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-medium tabular-nums text-white/90 backdrop-blur-sm">
        {pageNumber}
      </span>
    </div>
  );
});

type UndoAction =
  | { kind: 'add'; stroke: InkStrokeRecord }
  | { kind: 'clear'; strokes: InkStrokeRecord[] };

export const PdfReader = forwardRef<ReaderHandle, PdfReaderProps>(function PdfReader(
  { book, buffer, initialProgress, onLocationChange, onTocLoaded, onSelection, onCenterTap },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<BookSpreadFlipHandle>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const spreadRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const textCacheRef = useRef<Map<number, string>>(new Map());
  const initialRef = useRef(initialProgress);
  const restoredRef = useRef(false);
  const scrollRafRef = useRef<number | null>(null);

  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageSizes, setPageSizes] = useState<Array<{ w: number; h: number }>>([]);
  const [currentPage, setCurrentPage] = useState(initialProgress?.pdfPage ?? 1);
  const [offsetRatio, setOffsetRatio] = useState(initialProgress?.pdfOffsetRatio ?? 0);
  const [containerSize, setContainerSize] = useState({ w: 900, h: 720 });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [nativeViewerUrl, setNativeViewerUrl] = useState<string | null>(null);

  const openNativePdfViewer = useCallback(() => {
    const blob = new Blob([buffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setNativeViewerUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  }, [buffer]);

  const closeNativePdfViewer = useCallback(() => {
    setNativeViewerUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (nativeViewerUrl) URL.revokeObjectURL(nativeViewerUrl);
    };
  }, [nativeViewerUrl]);

  const [inkTool, setInkTool] = useState<InkTool>('pen');
  const [inkColor, setInkColor] = useState(INK_SWATCHES[1].value);
  const [inkWidth, setInkWidth] = useState(3.6);
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);
  const [redoStack, setRedoStack] = useState<UndoAction[]>([]);

  const readingMode = usePrefsStore((s) => s.readingMode);
  const pageLayout = usePrefsStore((s) => s.pageLayout);
  const pdfFitMode = usePrefsStore((s) => s.pdfFitMode);
  const pdfZoom = usePrefsStore((s) => s.pdfZoom);
  const pdfNightMode = usePrefsStore((s) => s.pdfNightMode);
  const pdfOriginalColors = usePrefsStore((s) => s.pdfOriginalColors);
  const setPdfZoom = usePrefsStore((s) => s.setPdfZoom);

  const inkMode = useUiStore((s) => s.inkMode);
  const setInkMode = useUiStore((s) => s.setInkMode);
  const pushToast = useUiStore((s) => s.pushToast);

  const allInkStrokes = useLibraryStore((s) => s.inkStrokes);
  const addInkStroke = useLibraryStore((s) => s.addInkStroke);
  const deleteInkStroke = useLibraryStore((s) => s.deleteInkStroke);
  const restoreInkStroke = useLibraryStore((s) => s.restoreInkStroke);
  const restorePageInk = useLibraryStore((s) => s.restorePageInk);
  const clearPageInk = useLibraryStore((s) => s.clearPageInk);

  // Memoize strokes grouped by page once so rendering N pages is O(1) lookup per page
  const strokesByPage = useMemo(() => {
    const map = new Map<number, InkStrokeRecord[]>();
    for (const s of allInkStrokes) {
      if (s.bookId !== book.id) continue;
      let list = map.get(s.pdfPage);
      if (!list) {
        list = [];
        map.set(s.pdfPage, list);
      }
      list.push(s);
    }
    return map;
  }, [allInkStrokes, book.id]);

  // Load PDF document & measure page 1 immediately (remaining sizes measured in parallel batches)
  useEffect(() => {
    let cancelled = false;
    let loadingTask: { destroy: () => Promise<void> } | null = null;
    restoredRef.current = false;
    textCacheRef.current.clear();

    (async () => {
      try {
        setLoading(true);
        setError(null);
        const { task, doc } = await openPdfLoadingTask(buffer);
        loadingTask = task;
        if (cancelled) {
          await task.destroy().catch(() => {});
          return;
        }
        setPdf(doc);
        setNumPages(doc.numPages);

        const p1 = await doc.getPage(1);
        const vp1 = p1.getViewport({ scale: 1 });
        const initialSizes: Array<{ w: number; h: number }> = Array.from(
          { length: doc.numPages },
          () => ({ w: vp1.width, h: vp1.height }),
        );
        if (cancelled) return;
        setPageSizes(initialSizes);
        setLoading(false);

        // No 47-page concurrent getPage() stampede — individual pages measure lazily as they render!

        // Load outline / TOC
        let toc: TocItem[] = [];
        try {
          const outline = await doc.getOutline();
          if (outline && outline.length > 0) {
            const flatten = async (nodes: typeof outline, level: number): Promise<TocItem[]> => {
              const out: TocItem[] = [];
              for (const n of nodes) {
                let pg = 1;
                if (typeof n.dest === 'string') {
                  const dest = await doc.getDestination(n.dest);
                  if (dest?.[0]) {
                    const idx = await doc.getPageIndex(dest[0] as never);
                    pg = idx + 1;
                  }
                } else if (Array.isArray(n.dest) && n.dest[0]) {
                  try {
                    const idx = await doc.getPageIndex(n.dest[0] as never);
                    pg = idx + 1;
                  } catch {
                    pg = 1;
                  }
                }
                out.push({
                  id: `outline-${out.length}-${level}-${pg}`,
                  label: n.title || `Page ${pg}`,
                  pdfPage: pg,
                  level,
                });
                if (n.items?.length) out.push(...(await flatten(n.items, level + 1)));
              }
              return out;
            };
            toc = await flatten(outline, 0);
          }
        } catch {
          toc = [];
        }
        if (toc.length === 0) {
          toc = Array.from({ length: doc.numPages }, (_, i) => ({
            id: `pdf-p-${i + 1}`,
            label: `Page ${i + 1}`,
            pdfPage: i + 1,
            level: 0,
          }));
        }
        if (!cancelled) onTocLoaded(toc);
      } catch (err) {
        if (!cancelled && !isAbortPdfError(err)) {
          const message = isPasswordPdfError(err)
            ? 'This PDF is password-protected. Unlock a copy in Files and try again.'
            : err instanceof Error
              ? `Unable to render this PDF (${err.message}).`
              : 'Unable to render this PDF. It may be corrupted or encrypted.';
          setError(message);
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
      void loadingTask?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, buffer]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        setContainerSize((prev) =>
          Math.abs(prev.w - w) < 2 && Math.abs(prev.h - h) < 2 ? prev : { w, h },
        );
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Ctrl/Cmd + wheel smooth PDF zoom (trackpad pinch on macOS/iPadOS Safari!)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0025;
      setPdfZoom(usePrefsStore.getState().pdfZoom + delta);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setPdfZoom]);

  // Use 2-page spread when selected and container is wide enough (iPad/desktop)
  const effectiveSpread = pageLayout === 'spread' && containerSize.w >= 680;
  const spreads = useMemo(() => buildPdfSpreads(numPages), [numPages]);
  const currentSpreadIdx = useMemo(
    () => findSpreadIndexForPage(spreads, currentPage),
    [spreads, currentPage],
  );

  // Integer-rounded page sizes avoid fractional subpixel PDF re-render thrashing
  const renderedSizes = useMemo(() => {
    const padX = Math.max(24, Math.min(64, containerSize.w * 0.05));
    const maxH = Math.max(300, containerSize.h - (readingMode === 'paginated' ? 148 : 80));

    if (effectiveSpread) {
      // Fit TWO facing pages cleanly side-by-side inside the open hardcover frame
      const availW = Math.max(240, Math.min(1320, containerSize.w - padX * 2 - 28)) / 2;
      return pageSizes.map((sz) => {
        const fitBoth = Math.min(availW / sz.w, maxH / sz.h);
        const scale =
          pdfFitMode === 'custom'
            ? Math.min((availW / sz.w) * pdfZoom, (maxH * 1.4) / sz.h)
            : fitBoth;
        return { w: Math.round(sz.w * scale), h: Math.round(sz.h * scale) };
      });
    }

    const maxW = Math.max(240, Math.min(920, containerSize.w - padX * 2));
    return pageSizes.map((sz) => {
      if (pdfFitMode === 'page') {
        const scale = Math.min(maxW / sz.w, maxH / sz.h);
        return { w: Math.round(sz.w * scale), h: Math.round(sz.h * scale) };
      }
      if (pdfFitMode === 'custom') {
        const scale = (maxW / sz.w) * pdfZoom;
        return { w: Math.round(sz.w * scale), h: Math.round(sz.h * scale) };
      }
      const scale = maxW / sz.w;
      return { w: Math.round(sz.w * scale), h: Math.round(sz.h * scale) };
    });
  }, [pageSizes, containerSize, pdfFitMode, pdfZoom, effectiveSpread, readingMode]);

  const spreadSlotSize = useMemo(() => {
    const base = renderedSizes[currentPage - 1] ?? renderedSizes[0] ?? { w: 420, h: 594 };
    return base;
  }, [renderedSizes, currentPage]);

  const spreadLabelForIdx = useCallback(
    (idx: number) => {
      const sp = spreads[idx];
      if (!sp) return `Page ${currentPage} of ${numPages || '?'}`;
      const [l, r] = sp;
      if (l && r) return `Pages ${l}–${r} of ${numPages}`;
      return `Page ${l ?? r ?? 1} of ${numPages}`;
    },
    [spreads, currentPage, numPages],
  );

  const scrollToPage = useCallback(
    (page: number, ratio = 0, behavior: ScrollBehavior = 'auto') => {
      const clamped = Math.max(1, Math.min(numPages || 1, page));
      setCurrentPage(clamped);
      setOffsetRatio(ratio);
      if (readingMode === 'scroll') {
        const scroller = containerRef.current;
        if (effectiveSpread) {
          const sIdx = findSpreadIndexForPage(spreads, clamped);
          const node = spreadRefs.current[sIdx];
          if (node && scroller) {
            scroller.scrollTo({ top: Math.max(0, node.offsetTop - 24), behavior });
          }
        } else {
          const node = pageRefs.current[clamped];
          if (node && scroller) {
            const top = node.offsetTop + node.offsetHeight * ratio - 24;
            scroller.scrollTo({ top: Math.max(0, top), behavior });
          }
        }
      }
      const sIdx = findSpreadIndexForPage(spreads, clamped);
      onLocationChange({
        percentage: pdfPercent(clamped, ratio, numPages || 1),
        label: effectiveSpread ? spreadLabelForIdx(sIdx) : `Page ${clamped} of ${numPages || '?'}`,
        pdfPage: clamped,
        pdfOffsetRatio: ratio,
      });
    },
    [numPages, readingMode, effectiveSpread, spreads, spreadLabelForIdx, onLocationChange],
  );

  // Restore saved passage once layout sizes exist (locked to initialRef so progress writes never re-jump!)
  useEffect(() => {
    if (!pdf || renderedSizes.length === 0 || restoredRef.current) return;
    restoredRef.current = true;
    const startPage = Math.max(1, Math.min(numPages, initialRef.current?.pdfPage ?? 1));
    const startRatio = initialRef.current?.pdfOffsetRatio ?? 0;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scrollToPage(startPage, startRatio, 'auto');
      });
    });
  }, [pdf, renderedSizes.length, numPages, scrollToPage]);

  // Preserve page position on iPad orientation rotate / width resize
  const prevWidthRef = useRef(containerSize.w);
  useEffect(() => {
    if (Math.abs(prevWidthRef.current - containerSize.w) < 20) return;
    prevWidthRef.current = containerSize.w;
    if (readingMode === 'scroll' && restoredRef.current) {
      requestAnimationFrame(() => {
        const node = pageRefs.current[currentPage];
        const scroller = containerRef.current;
        if (node && scroller) {
          scroller.scrollTop = Math.max(0, node.offsetTop + node.offsetHeight * offsetRatio - 24);
        }
      });
    }
  }, [containerSize.w, currentPage, offsetRatio, readingMode]);

  // rAF-throttled scroll tracker (supports both single-page and 2-page spread scroll!)
  const handleScroll = useCallback(() => {
    if (readingMode !== 'scroll' || scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const scroller = containerRef.current;
      if (!scroller || numPages === 0) return;
      const probeY = scroller.scrollTop + Math.min(180, scroller.clientHeight * 0.3);

      if (effectiveSpread) {
        let foundSpread = 0;
        for (let i = 0; i < spreads.length; i++) {
          const node = spreadRefs.current[i];
          if (!node) continue;
          const top = node.offsetTop;
          const bottom = top + node.offsetHeight;
          if (probeY >= top && probeY <= bottom + 40) {
            foundSpread = i;
            break;
          }
          if (top > probeY) break;
          foundSpread = i;
        }
        if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 20) {
          foundSpread = Math.max(0, spreads.length - 1);
        }
        const [l, r] = spreads[foundSpread] ?? [1, null];
        const anchorPage = l ?? r ?? 1;
        if (anchorPage !== currentPage) {
          setCurrentPage(anchorPage);
          setOffsetRatio(0);
          onLocationChange({
            percentage: pdfPercent(r ?? anchorPage, 0, numPages),
            label: spreadLabelForIdx(foundSpread),
            pdfPage: anchorPage,
            pdfOffsetRatio: 0,
          });
        }
        return;
      }

      let found = currentPage;
      let rel = 0;
      for (let i = 1; i <= numPages; i++) {
        const node = pageRefs.current[i];
        if (!node) continue;
        const top = node.offsetTop;
        const bottom = top + node.offsetHeight;
        if (probeY >= top && probeY <= bottom + 24) {
          found = i;
          rel = Math.max(0, Math.min(0.999, (probeY - top) / Math.max(1, node.offsetHeight)));
          break;
        }
        if (top > probeY) break;
        found = i;
      }
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 20) {
        found = numPages;
        rel = 0.999;
      }
      if (found !== currentPage || Math.abs(rel - offsetRatio) > 0.04) {
        setCurrentPage(found);
        setOffsetRatio(rel);
        onLocationChange({
          percentage: pdfPercent(found, rel, numPages),
          label: `Page ${found} of ${numPages}`,
          pdfPage: found,
          pdfOffsetRatio: rel,
        });
      }
    });
  }, [
    readingMode,
    effectiveSpread,
    spreads,
    numPages,
    currentPage,
    offsetRatio,
    spreadLabelForIdx,
    onLocationChange,
  ]);

  const handleTextExtracted = useCallback((pg: number, fullText: string) => {
    textCacheRef.current.set(pg, fullText);
  }, []);

  const handlePageMeasured = useCallback((pg: number, w: number, h: number) => {
    setPageSizes((prev) => {
      const cur = prev[pg - 1];
      if (!cur || (Math.abs(cur.w - w) <= 1 && Math.abs(cur.h - h) <= 1)) return prev;
      const next = [...prev];
      next[pg - 1] = { w, h };
      return next;
    });
  }, []);

  const handleTextSelect = useCallback(
    (pg: number, text: string, x: number, y: number) => {
      onSelection({
        text,
        x,
        y,
        pdfPage: pg,
        percentage: pdfPercent(pg, 0, numPages || 1),
      });
    },
    [onSelection, numPages],
  );

  // Instant cached full-text search + realistic 3D flip triggers
  useImperativeHandle(ref, () => ({
    prev: () => {
      if (readingMode === 'paginated') {
        flipRef.current?.turnBackward();
        return;
      }
      if (effectiveSpread) {
        const prevIdx = Math.max(0, currentSpreadIdx - 1);
        const [l, r] = spreads[prevIdx] ?? [1, null];
        scrollToPage(l ?? r ?? 1, 0, 'smooth');
        return;
      }
      scrollToPage(Math.max(1, currentPage - 1), 0, 'smooth');
    },
    next: () => {
      if (readingMode === 'paginated') {
        flipRef.current?.turnForward();
        return;
      }
      if (effectiveSpread) {
        const nextIdx = Math.min(Math.max(0, spreads.length - 1), currentSpreadIdx + 1);
        const [l, r] = spreads[nextIdx] ?? [numPages, null];
        scrollToPage(l ?? r ?? numPages, 0, 'smooth');
        return;
      }
      scrollToPage(Math.min(numPages, currentPage + 1), 0, 'smooth');
    },
    scrubToPercent: (percent) => {
      if (numPages <= 0) return;
      const target = Math.max(1, Math.min(numPages, Math.round((percent / 100) * (numPages - 1)) + 1));
      scrollToPage(target, 0, 'auto');
    },
    jumpToToc: (item) => {
      if (item.pdfPage) scrollToPage(item.pdfPage, 0, 'auto');
    },
    jumpToPage: (pg) => scrollToPage(pg, 0, 'auto'),
    jumpToProgress: (spec) => {
      if (spec.pdfPage) scrollToPage(spec.pdfPage, 0, 'auto');
      else if (numPages > 0) {
        scrollToPage(Math.max(1, Math.round((spec.percentage / 100) * (numPages - 1)) + 1), 0, 'auto');
      }
    },
    search: async (query) => {
      if (!pdf) return [];
      const q = query.trim().toLowerCase();
      if (!q) return [];
      const hits: SearchResult[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        let full = textCacheRef.current.get(i);
        if (full === undefined) {
          const p = await pdf.getPage(i);
          const tc = await p.getTextContent();
          full = tc.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ');
          textCacheRef.current.set(i, full);
        }
        const lower = full.toLowerCase();
        let pos = lower.indexOf(q);
        let pageHits = 0;
        while (pos !== -1 && pageHits < 3 && hits.length < 40) {
          const start = Math.max(0, pos - 42);
          const end = Math.min(full.length, pos + q.length + 52);
          const snippet = `${start > 0 ? '…' : ''}${full.slice(start, end)}${end < full.length ? '…' : ''}`;
          const matchStart = pos - start + (start > 0 ? 1 : 0);
          hits.push({
            id: `pdf-hit-${i}-${pos}`,
            snippet,
            matchStart,
            matchEnd: matchStart + q.length,
            label: `Page ${i}`,
            pdfPage: i,
            percentage: pdfPercent(i, 0, pdf.numPages),
          });
          pageHits++;
          pos = lower.indexOf(q, pos + q.length);
        }
        if (hits.length >= 40) break;
      }
      return hits;
    },
    getCurrentLocation: () => ({
      percentage: pdfPercent(currentPage, offsetRatio, numPages || 1),
      label: `Page ${currentPage} of ${numPages || '?'}`,
      pdfPage: currentPage,
      pdfOffsetRatio: offsetRatio,
    }),
  }));

  const handleScrollClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (inkMode || readingMode !== 'scroll') return;
    const sel = window.getSelection()?.toString().trim();
    if (sel) return;
    const frac = e.clientX / Math.max(1, window.innerWidth);
    if (frac >= 0.22 && frac <= 0.78) onCenterTap();
  };

  const renderPageSlot = (pg: number | null, w: number, h: number, shouldRender: boolean) => {
    if (!pdf || pg === null) return <PdfFlyleaf nightInvert={nightInvert} />;
    // Critical for iPadOS Safari memory safety: off-screen pages render ZERO <canvas> elements!
    if (!shouldRender) {
      return (
        <div
          className="mx-auto flex items-center justify-center rounded-lg text-xs"
          style={{
            width: `${w}px`,
            height: `${h}px`,
            backgroundColor: nightInvert ? '#181818' : '#fafaf8',
            color: nightInvert ? '#6f6c68' : '#a09b91',
            boxShadow: '0 10px 26px -18px rgba(0,0,0,0.2)',
            contain: 'strict',
          }}
        >
          Page {pg}
        </div>
      );
    }
    return (
      <PdfPageSurface
        pdf={pdf}
        pageNumber={pg}
        width={w}
        height={h}
        shouldRender
        nightInvert={nightInvert}
        strokes={strokesByPage.get(pg) ?? EMPTY_STROKES}
        inkActive={inkMode}
        inkTool={inkTool}
        inkColor={inkColor}
        inkWidth={inkWidth}
        onAddStroke={handleAddStroke}
        onEraseStroke={deleteInkStroke}
        onTextSelect={handleTextSelect}
        onTextExtracted={handleTextExtracted}
        onPageMeasured={handlePageMeasured}
      />
    );
  };

  const commitFlipSpread = useCallback(
    (delta: 1 | -1) => {
      if (effectiveSpread) {
        const nextIdx = Math.max(0, Math.min(spreads.length - 1, currentSpreadIdx + delta));
        const [l, r] = spreads[nextIdx] ?? [1, null];
        scrollToPage(l ?? r ?? 1, 0, 'auto');
      } else {
        scrollToPage(Math.max(1, Math.min(numPages, currentPage + delta)), 0, 'auto');
      }
    },
    [effectiveSpread, spreads, currentSpreadIdx, numPages, currentPage, scrollToPage],
  );

  const handleAddStroke = useCallback(
    async (
      pageNumber: number,
      stroke: { tool: 'pen' | 'highlighter'; color: string; width: number; points: InkPoint[] },
    ) => {
      const saved = await addInkStroke({ ...stroke, bookId: book.id, pdfPage: pageNumber });
      setUndoStack((s) => [...s.slice(-29), { kind: 'add', stroke: saved }]);
      setRedoStack([]);
    },
    [addInkStroke, book.id],
  );

  const handleUndo = async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, last]);
    if (last.kind === 'add') {
      await deleteInkStroke(last.stroke.id);
    } else {
      await restorePageInk(last.strokes);
    }
  };

  const handleRedo = async () => {
    const last = redoStack[redoStack.length - 1];
    if (!last) return;
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, last]);
    if (last.kind === 'add') {
      await restoreInkStroke(last.stroke);
    } else if (last.strokes.length > 0) {
      await clearPageInk(book.id, last.strokes[0].pdfPage);
    }
  };

  const handleClearCurrentPage = async () => {
    const existing = strokesByPage.get(currentPage) ?? [];
    if (existing.length === 0) return;
    setUndoStack((s) => [...s.slice(-29), { kind: 'clear', strokes: existing }]);
    setRedoStack([]);
    await clearPageInk(book.id, currentPage);
    pushToast(`Cleared ink on page ${currentPage}`, {
      description: 'Tap Undo in the pencil bar to restore.',
      tone: 'info',
      durationMs: 2800,
    });
  };

  const nightInvert = pdfNightMode && !pdfOriginalColors;

  if (nativeViewerUrl) {
    return (
      <div className="relative flex h-full w-full flex-col bg-[#1b1b1d]">
        <div className="flex items-center justify-between gap-2 px-4 pt-16 pb-2 text-xs text-white/85">
          <span>Native PDF viewer (Apple PDFKit · local blob, zero upload)</span>
          <div className="flex items-center gap-2">
            <a
              href={nativeViewerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="press-scale inline-flex items-center gap-1 rounded-full bg-white/12 px-3 py-1 font-semibold text-white"
            >
              <ExternalLink className="h-3 w-3" /> Open tab
            </a>
            <button
              type="button"
              onClick={closeNativePdfViewer}
              className="press-scale rounded-full bg-white/12 px-3 py-1 font-semibold text-white"
            >
              Back to Folio
            </button>
          </div>
        </div>
        <iframe
          src={nativeViewerUrl}
          title={book.title}
          className="h-full w-full flex-1 border-0 bg-white"
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--app-accent)' }} />
          <span>Rendering PDF locally…</span>
          <button
            type="button"
            onClick={openNativePdfViewer}
            className="press-scale mt-2 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--app-accent-soft)',
              color: 'var(--app-accent)',
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open with native iPad viewer</span>
          </button>
        </div>
      </div>
    );
  }

  if (error || !pdf) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div
          className="glass-chrome max-w-md rounded-3xl p-6 text-center"
          style={{ color: 'var(--chrome-text)' }}
        >
          <AlertTriangle className="mx-auto h-7 w-7 text-amber-500" />
          <h3 className="font-display mt-3 text-xl font-semibold">Unable to display PDF</h3>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
            {error}
          </p>
          <button
            type="button"
            onClick={openNativePdfViewer}
            className="press-scale mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--app-accent)' }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open with native iPad viewer</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full"
      style={{
        backgroundColor: effectiveSpread
          ? nightInvert
            ? '#0E0D0C'
            : '#E7E3D9'
          : undefined,
      }}
    >
      {readingMode === 'scroll' ? (
        <div
          ref={containerRef}
          onScroll={handleScroll}
          onClick={handleScrollClick}
          className="scroll-contain h-full w-full overflow-x-auto pb-28 pt-20"
        >
          {effectiveSpread ? (
            /* Type 1: Vertical scrolling stream of authentic open 2-page book spreads */
            <div className="mx-auto flex flex-col items-center gap-10 px-6">
              {spreads.map(([leftPg, rightPg], idx) => {
                // Keep max 4 active canvases in spread-scroll (current + next/prev adjacent only when closest)
                const near = Math.abs(idx - currentSpreadIdx) <= 1;
                const slot =
                  renderedSizes[(leftPg ?? rightPg ?? 1) - 1] ?? spreadSlotSize;
                return (
                  <div
                    key={idx}
                    ref={(el) => {
                      spreadRefs.current[idx] = el;
                    }}
                    className="book-spread-board p-[6px] sm:p-[8px]"
                    style={{
                      backgroundColor: book.coverAccent ?? '#2A2724',
                      borderRadius: '11px',
                    }}
                  >
                    <div
                      className="book-spread-edges relative grid grid-cols-2 rounded-[5px]"
                      style={{
                        width: `${slot.w * 2}px`,
                        height: `${slot.h}px`,
                        backgroundColor: nightInvert ? '#161514' : '#FAF8F3',
                      }}
                    >
                      <div className="relative overflow-hidden rounded-l-[4px]">
                        {renderPageSlot(leftPg, slot.w, slot.h, near)}
                      </div>
                      <div className="relative overflow-hidden rounded-r-[4px]">
                        {renderPageSlot(rightPg, slot.w, slot.h, near)}
                      </div>
                      <div aria-hidden="true" className="book-spine-gutter" />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mx-auto flex flex-col items-center gap-6 px-4">
              {renderedSizes.map((sz, i) => {
                const pg = i + 1;
                // Strictly max 3 active Retina PDF canvases in memory at once on iPad Safari
                const shouldRender = Math.abs(pg - currentPage) <= 1;
                return (
                  <div
                    key={pg}
                    ref={(el) => {
                      pageRefs.current[pg] = el;
                    }}
                  >
                    {renderPageSlot(pg, sz.w, sz.h, shouldRender)}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Type 2: Realistic 3D physical page-turn animation (2-page spread OR single leaf) */
        <div
          ref={containerRef}
          className="flex h-full w-full items-center justify-center overflow-hidden px-4 pb-20 pt-16"
        >
          {effectiveSpread ? (
            (() => {
              const cur = spreads[currentSpreadIdx] ?? [null, 1];
              const nxt = spreads[currentSpreadIdx + 1] ?? [null, null];
              const prv = spreads[currentSpreadIdx - 1] ?? [null, null];
              const sw = spreadSlotSize.w;
              const sh = spreadSlotSize.h;
              return (
                <BookSpreadFlip
                  ref={flipRef}
                  layout="spread"
                  pageWidth={sw}
                  pageHeight={sh}
                  canGoPrev={currentSpreadIdx > 0}
                  canGoNext={currentSpreadIdx < spreads.length - 1}
                  onCommitNext={() => commitFlipSpread(1)}
                  onCommitPrev={() => commitFlipSpread(-1)}
                  dragDisabled={inkMode}
                  onCenterTap={onCenterTap}
                  paperBg={nightInvert ? '#161514' : '#FAF8F3'}
                  coverTint={book.coverAccent ?? '#2A2724'}
                  currentLeft={renderPageSlot(cur[0], sw, sh, true)}
                  currentRight={renderPageSlot(cur[1], sw, sh, true)}
                  nextLeft={renderPageSlot(nxt[0], sw, sh, true)}
                  nextRight={renderPageSlot(nxt[1], sw, sh, true)}
                  prevLeft={renderPageSlot(prv[0], sw, sh, true)}
                  prevRight={renderPageSlot(prv[1], sw, sh, true)}
                />
              );
            })()
          ) : (
            (() => {
              const sz = renderedSizes[currentPage - 1] ?? spreadSlotSize;
              const nextPg = currentPage < numPages ? currentPage + 1 : null;
              const prevPg = currentPage > 1 ? currentPage - 1 : null;
              return (
                <BookSpreadFlip
                  ref={flipRef}
                  layout="single"
                  pageWidth={sz.w}
                  pageHeight={sz.h}
                  canGoPrev={currentPage > 1}
                  canGoNext={currentPage < numPages}
                  onCommitNext={() => commitFlipSpread(1)}
                  onCommitPrev={() => commitFlipSpread(-1)}
                  dragDisabled={inkMode}
                  onCenterTap={onCenterTap}
                  paperBg={nightInvert ? '#161514' : '#FFFFFF'}
                  coverTint={book.coverAccent ?? '#2A2724'}
                  currentLeft={null}
                  currentRight={renderPageSlot(currentPage, sz.w, sz.h, true)}
                  nextLeft={null}
                  nextRight={renderPageSlot(nextPg, sz.w, sz.h, Boolean(nextPg))}
                  prevLeft={null}
                  prevRight={renderPageSlot(prevPg, sz.w, sz.h, Boolean(prevPg))}
                />
              );
            })()
          )}
        </div>
      )}

      {inkMode && (
        <PdfInkToolbar
          tool={inkTool}
          color={inkColor}
          strokeWidth={inkWidth}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onToolChange={(t) => {
            setInkTool(t);
            if (t === 'highlighter') {
              setInkColor(HIGHLIGHTER_SWATCHES[0].value);
              setInkWidth(28);
            } else if (t === 'pen') {
              setInkColor(INK_SWATCHES[1].value);
              setInkWidth(3.6);
            }
          }}
          onColorChange={setInkColor}
          onWidthChange={setInkWidth}
          onUndo={() => void handleUndo()}
          onRedo={() => void handleRedo()}
          onClearPage={() => void handleClearCurrentPage()}
          onDone={() => setInkMode(false)}
        />
      )}
    </div>
  );
});
