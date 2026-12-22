import { lazy, Suspense, useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import { useLibraryStore } from '../../store/useLibraryStore';
import { useUiStore } from '../../store/useUiStore';
import { estimateRemainingLabel } from '../../lib/formatters';
import { ReaderToolbar } from './ReaderToolbar';
import { SideDrawer } from './SideDrawer';
import { SelectionPopover } from './SelectionPopover';
import type { ReaderHandle } from './PdfReader';
import type {
  BookmarkRecord,
  HighlightColor,
  HighlightRecord,
  SearchResult,
  TocItem,
} from '../../types';

// Lazy-load each format engine independently so TXT never pulls in PDF.js or EPUB.js
const PdfReader = lazy(() => import('./PdfReader').then((m) => ({ default: m.PdfReader })));
const EpubReader = lazy(() => import('./EpubReader').then((m) => ({ default: m.EpubReader })));
const TxtReader = lazy(() => import('./TxtReader').then((m) => ({ default: m.TxtReader })));

interface PendingSelection {
  text: string;
  x: number;
  y: number;
  percentage: number;
  pdfPage?: number;
  epubCfi?: string;
  txtStart?: number;
  txtEnd?: number;
}

interface LocationSnapshot {
  percentage: number;
  label: string;
  pdfPage?: number;
  pdfOffsetRatio?: number;
  epubCfi?: string;
  epubChapterTitle?: string;
  txtCharOffset?: number;
  txtLength?: number;
}

function ReaderEngineFallback() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-sm" style={{ color: 'var(--app-muted)' }}>
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--app-accent)' }} />
        <span>Preparing reading surface…</span>
      </div>
    </div>
  );
}

export function ReaderShell({
  userWpm,
  userPph,
}: {
  userWpm: number;
  userPph: number;
}) {
  const readerRef = useRef<ReaderHandle>(null);
  const saveTimerRef = useRef<number | undefined>(undefined);
  const pendingSaveRef = useRef<LocationSnapshot | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const sessionStartPctRef = useRef<number>(0);

  const activeBookId = useLibraryStore((s) => s.activeBookId);
  const activeBuffer = useLibraryStore((s) => s.activeBuffer);
  const books = useLibraryStore((s) => s.books);
  const progressMap = useLibraryStore((s) => s.progressMap);
  const bookmarks = useLibraryStore((s) => s.bookmarks);
  const highlights = useLibraryStore((s) => s.highlights);
  const inkStrokes = useLibraryStore((s) => s.inkStrokes);
  const saveProgress = useLibraryStore((s) => s.saveProgress);
  const closeActiveBook = useLibraryStore((s) => s.closeActiveBook);
  const toggleKeepOffline = useLibraryStore((s) => s.toggleKeepOffline);
  const addBookmark = useLibraryStore((s) => s.addBookmark);
  const deleteBookmark = useLibraryStore((s) => s.deleteBookmark);
  const addHighlight = useLibraryStore((s) => s.addHighlight);
  const deleteHighlight = useLibraryStore((s) => s.deleteHighlight);
  const recordSession = useLibraryStore((s) => s.recordSession);

  const chromeVisible = useUiStore((s) => s.chromeVisible);
  const toggleChrome = useUiStore((s) => s.toggleChrome);
  const drawerOpen = useUiStore((s) => s.drawerOpen);
  const drawerTab = useUiStore((s) => s.drawerTab);
  const openDrawer = useUiStore((s) => s.openDrawer);
  const closeDrawer = useUiStore((s) => s.closeDrawer);
  const setDrawerTab = useUiStore((s) => s.setDrawerTab);
  const openAiModal = useUiStore((s) => s.openAiModal);
  const setEditingHighlight = useUiStore((s) => s.setEditingHighlight);
  const pushToast = useUiStore((s) => s.pushToast);

  const book = books.find((b) => b.id === activeBookId);
  const initialProgress = activeBookId ? progressMap[activeBookId] : undefined;

  const [toc, setToc] = useState<TocItem[]>([]);
  const [percentage, setPercentage] = useState(initialProgress?.percentage ?? 0);
  const [positionLabel, setPositionLabel] = useState(
    initialProgress?.pdfPage
      ? `Page ${initialProgress.pdfPage}${book?.pageCount ? ` of ${book.pageCount}` : ''}`
      : `${Math.round(initialProgress?.percentage ?? 0)}%`,
  );
  const [blockedExternalCount, setBlockedExternalCount] = useState(0);
  const [selection, setSelection] = useState<PendingSelection | null>(null);
  const [jumpBack, setJumpBack] = useState<LocationSnapshot | null>(null);

  const lastLocRef = useRef<LocationSnapshot>({
    percentage: initialProgress?.percentage ?? 0,
    label: positionLabel,
    pdfPage: initialProgress?.pdfPage,
    pdfOffsetRatio: initialProgress?.pdfOffsetRatio,
    epubCfi: initialProgress?.epubCfi,
    txtCharOffset: initialProgress?.txtCharOffset,
  });

  const bookBookmarks = useMemo(
    () => (book ? bookmarks.filter((b) => b.bookId === book.id) : []),
    [bookmarks, book],
  );
  const bookHighlights = useMemo(
    () => (book ? highlights.filter((h) => h.bookId === book.id) : []),
    [highlights, book],
  );
  const bookInk = useMemo(
    () => (book ? inkStrokes.filter((k) => k.bookId === book.id) : []),
    [inkStrokes, book],
  );

  // Flush any pending debounced progress save immediately (prevents losing last scroll position!)
  const flushPendingProgress = useCallback(() => {
    window.clearTimeout(saveTimerRef.current);
    const snap = pendingSaveRef.current;
    if (!snap || !book) return;
    pendingSaveRef.current = null;
    void saveProgress({
      bookId: book.id,
      format: book.format,
      percentage: snap.percentage,
      pdfPage: snap.pdfPage,
      pdfOffsetRatio: snap.pdfOffsetRatio,
      epubCfi: snap.epubCfi,
      epubChapterTitle: snap.epubChapterTitle,
      txtCharOffset: snap.txtCharOffset,
      txtLength: snap.txtLength,
      updatedAt: Date.now(),
    });
  }, [book, saveProgress]);

  // Reading session & progress lifecycle flush
  useEffect(() => {
    if (!book) return;
    sessionStartRef.current = Date.now();
    sessionStartPctRef.current = progressMap[book.id]?.percentage ?? 0;
    setBlockedExternalCount(0);
    setSelection(null);
    setJumpBack(null);

    const flushSession = () => {
      flushPendingProgress();
      const durationSec = Math.round((Date.now() - sessionStartRef.current) / 1000);
      if (durationSec < 12) return;
      const endPct = lastLocRef.current.percentage;
      const deltaFrac = Math.max(0.002, (endPct - sessionStartPctRef.current) / 100);
      const wordsEstimated = book.wordCount ? Math.round(book.wordCount * deltaFrac) : undefined;
      const pagesAdvanced = book.pageCount
        ? Math.max(0, Math.round(book.pageCount * deltaFrac))
        : undefined;
      void recordSession({
        bookId: book.id,
        format: book.format,
        startedAt: sessionStartRef.current,
        endedAt: Date.now(),
        durationSec,
        endPercentage: endPct,
        wordsEstimated,
        pagesAdvanced,
      });
      sessionStartRef.current = Date.now();
      sessionStartPctRef.current = endPct;
    };

    const onVis = () => {
      if (document.visibilityState === 'hidden') flushSession();
    };
    const onBeforeUnload = () => flushSession();

    window.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', onBeforeUnload);
      flushSession();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id]);

  // Debounced persistent progress save
  const handleLocationChange = useCallback(
    (loc: LocationSnapshot) => {
      lastLocRef.current = loc;
      pendingSaveRef.current = loc;
      setPercentage(loc.percentage);
      setPositionLabel(loc.label);

      if (!book) return;
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        pendingSaveRef.current = null;
        void saveProgress({
          bookId: book.id,
          format: book.format,
          percentage: loc.percentage,
          pdfPage: loc.pdfPage,
          pdfOffsetRatio: loc.pdfOffsetRatio,
          epubCfi: loc.epubCfi,
          epubChapterTitle: loc.epubChapterTitle,
          txtCharOffset: loc.txtCharOffset,
          txtLength: loc.txtLength,
          updatedAt: Date.now(),
        });
      }, 280);
    },
    [book, saveProgress],
  );

  // Record jump-back snapshot whenever user teleports to a different passage
  const recordJumpOrigin = useCallback(() => {
    const snap = { ...lastLocRef.current };
    setJumpBack(snap);
  }, []);

  // Exact bookmark matcher per format
  const findMatchingBookmark = useCallback(() => {
    if (!book) return undefined;
    const loc = lastLocRef.current;
    return bookBookmarks.find((bm) => {
      if (book.format === 'pdf' && loc.pdfPage) return bm.pdfPage === loc.pdfPage;
      if (book.format === 'epub' && loc.epubCfi && bm.epubCfi) return bm.epubCfi === loc.epubCfi;
      if (
        book.format === 'txt' &&
        loc.txtCharOffset !== undefined &&
        bm.txtCharOffset !== undefined
      ) {
        return Math.abs(bm.txtCharOffset - loc.txtCharOffset) < 250;
      }
      return Math.abs(bm.percentage - percentage) < 1;
    });
  }, [book, bookBookmarks, percentage]);

  const isCurrentBookmarked = Boolean(findMatchingBookmark());

  const handleToggleBookmark = useCallback(async () => {
    if (!book) return;
    const existing = findMatchingBookmark();
    if (existing) {
      await deleteBookmark(existing.id);
      pushToast('Bookmark removed', { tone: 'info', durationMs: 2000 });
      return;
    }
    await addBookmark({
      bookId: book.id,
      format: book.format,
      label: lastLocRef.current.label || `${Math.round(percentage)}%`,
      percentage,
      pdfPage: lastLocRef.current.pdfPage,
      epubCfi: lastLocRef.current.epubCfi,
      txtCharOffset: lastLocRef.current.txtCharOffset,
    });
    pushToast('Bookmark saved', {
      description: lastLocRef.current.label,
      tone: 'success',
      durationMs: 2200,
    });
  }, [book, findMatchingBookmark, deleteBookmark, addBookmark, percentage, pushToast]);

  // Crisp instant keyboard shortcuts (zero animation per design gate!)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        openDrawer('search');
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'ArrowLeft' || e.key === 'k' || e.key === 'K') {
        readerRef.current?.prev();
      } else if (e.key === 'ArrowRight' || e.key === 'j' || e.key === 'J') {
        readerRef.current?.next();
      } else if (e.key === ' ') {
        e.preventDefault();
        if (e.shiftKey) readerRef.current?.prev();
        else readerRef.current?.next();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleChrome();
      } else if (e.key === 'b' || e.key === 'B') {
        void handleToggleBookmark();
      } else if (e.key === 'Escape') {
        if (selection) setSelection(null);
        else if (drawerOpen) closeDrawer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selection, drawerOpen, closeDrawer, openDrawer, toggleChrome, handleToggleBookmark]);

  if (!book || !activeBuffer) return null;

  const handleHighlight = async (color: HighlightColor, openNoteAfter = false) => {
    if (!selection) return;
    const saved = await addHighlight({
      bookId: book.id,
      format: book.format,
      color,
      quote: selection.text,
      pdfPage: selection.pdfPage,
      epubCfi: selection.epubCfi,
      txtStart: selection.txtStart,
      txtEnd: selection.txtEnd,
      percentage: selection.percentage,
    });
    setSelection(null);
    window.getSelection()?.removeAllRanges();
    if (openNoteAfter) {
      setEditingHighlight(saved);
    } else {
      pushToast('Highlight saved', { tone: 'success', durationMs: 2000 });
    }
  };

  const handleCopySelection = async () => {
    if (!selection) return;
    try {
      await navigator.clipboard.writeText(selection.text);
      pushToast('Copied selection', { tone: 'success', durationMs: 1800 });
    } catch {
      pushToast('Copy blocked by browser', { tone: 'warning' });
    }
    setSelection(null);
  };

  const handleExplainSelection = (text?: string) => {
    const passage =
      text ??
      selection?.text ??
      window.getSelection()?.toString().trim() ??
      '';
    if (!passage) {
      pushToast('Select a passage first', {
        description: 'Highlight any sentence you would like to analyze.',
        tone: 'info',
      });
      return;
    }
    setSelection(null);
    openAiModal({
      mode: 'explain',
      bookId: book.id,
      bookTitle: book.title,
      selection: passage,
      sourcePercent: percentage,
      pdfPage: lastLocRef.current.pdfPage,
      epubCfi: lastLocRef.current.epubCfi,
      txtCharOffset: lastLocRef.current.txtCharOffset,
    });
  };

  const handleJumpBack = () => {
    if (!jumpBack) return;
    const target = jumpBack;
    setJumpBack(null);
    readerRef.current?.jumpToProgress({
      pdfPage: target.pdfPage,
      epubCfi: target.epubCfi,
      txtCharOffset: target.txtCharOffset,
      percentage: target.percentage,
    });
  };

  const etaLabel = estimateRemainingLabel(
    percentage,
    book.wordCount,
    book.pageCount,
    userWpm,
    userPph,
  );

  return (
    <div
      className="fixed inset-0 z-30 h-[100dvh] w-full overflow-hidden"
      style={{ backgroundColor: 'var(--reader-bg)', color: 'var(--reader-text)' }}
    >
      <Suspense fallback={<ReaderEngineFallback />}>
        {book.format === 'pdf' && (
          <PdfReader
            ref={readerRef}
            book={book}
            buffer={activeBuffer}
            initialProgress={initialProgress}
            onLocationChange={handleLocationChange}
            onTocLoaded={setToc}
            onSelection={(info) => setSelection(info)}
            onCenterTap={toggleChrome}
          />
        )}

        {book.format === 'epub' && (
          <EpubReader
            ref={readerRef}
            book={book}
            buffer={activeBuffer}
            initialProgress={initialProgress}
            onLocationChange={handleLocationChange}
            onTocLoaded={setToc}
            onBlockedExternalChange={setBlockedExternalCount}
            onSelection={(info) => setSelection(info)}
            onCenterTap={toggleChrome}
          />
        )}

        {book.format === 'txt' && (
          <TxtReader
            ref={readerRef}
            book={book}
            buffer={activeBuffer}
            initialProgress={initialProgress}
            onLocationChange={handleLocationChange}
            onTocLoaded={setToc}
            onSelection={(info) => setSelection(info)}
            onCenterTap={toggleChrome}
          />
        )}
      </Suspense>

      {selection && (
        <SelectionPopover
          x={selection.x}
          y={selection.y}
          text={selection.text}
          onHighlight={(color) => void handleHighlight(color, false)}
          onAddNote={(color) => void handleHighlight(color, true)}
          onCopy={() => void handleCopySelection()}
          onExplain={() => handleExplainSelection(selection.text)}
          onDismiss={() => setSelection(null)}
        />
      )}

      <ReaderToolbar
        book={book}
        visible={chromeVisible}
        positionLabel={positionLabel}
        percentage={percentage}
        etaLabel={etaLabel}
        isBookmarked={isCurrentBookmarked}
        bookmarks={bookBookmarks}
        blockedExternalCount={blockedExternalCount}
        jumpBackLabel={jumpBack?.label ?? null}
        onJumpBack={handleJumpBack}
        onJumpToPage={(pg) => {
          recordJumpOrigin();
          readerRef.current?.jumpToPage(pg);
        }}
        onBack={() => {
          flushPendingProgress();
          closeActiveBook();
        }}
        onToggleBookmark={() => void handleToggleBookmark()}
        onToggleOffline={() => void toggleKeepOffline(book.id)}
        onScrubPercent={(pct) => {
          if (Math.abs(pct - percentage) > 8) recordJumpOrigin();
          readerRef.current?.scrubToPercent(pct);
        }}
        onPrev={() => readerRef.current?.prev()}
        onNext={() => readerRef.current?.next()}
        onAskAi={() => handleExplainSelection()}
      />

      <SideDrawer
        open={drawerOpen}
        tab={drawerTab}
        format={book.format}
        toc={toc}
        bookmarks={bookBookmarks}
        highlights={bookHighlights}
        inkStrokes={bookInk}
        onClose={closeDrawer}
        onTabChange={setDrawerTab}
        onJumpToc={(item) => {
          recordJumpOrigin();
          readerRef.current?.jumpToToc(item);
        }}
        onJumpBookmark={(bm: BookmarkRecord) => {
          recordJumpOrigin();
          readerRef.current?.jumpToProgress({
            pdfPage: bm.pdfPage,
            epubCfi: bm.epubCfi,
            txtCharOffset: bm.txtCharOffset,
            percentage: bm.percentage,
          });
        }}
        onDeleteBookmark={(id) => void deleteBookmark(id)}
        onJumpHighlight={(hl: HighlightRecord) => {
          recordJumpOrigin();
          readerRef.current?.jumpToProgress({
            pdfPage: hl.pdfPage,
            epubCfi: hl.epubCfi,
            txtCharOffset: hl.txtStart,
            percentage: hl.percentage,
          });
        }}
        onEditHighlight={(hl) => setEditingHighlight(hl)}
        onDeleteHighlight={(id) => void deleteHighlight(id)}
        onJumpPage={(pg) => {
          recordJumpOrigin();
          readerRef.current?.jumpToPage(pg);
        }}
        onSearch={(q) => readerRef.current?.search(q) ?? Promise.resolve([])}
        onJumpSearchResult={(r: SearchResult) => {
          recordJumpOrigin();
          readerRef.current?.jumpToProgress({
            pdfPage: r.pdfPage,
            epubCfi: r.epubCfi,
            txtCharOffset: r.txtOffset,
            percentage: r.percentage,
          });
        }}
      />
    </div>
  );
}
