import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Bookmark,
  BookmarkCheck,
  Search,
  List,
  PenTool,
  Eye,
  EyeOff,
  Sparkles,
  DownloadCloud,
  Check,
  ArrowLeft,
  Undo2,
  BookOpen,
  FileText,
} from 'lucide-react';
import type { BookRecord, BookmarkRecord } from '../../types';
import { usePrefsStore } from '../../store/usePrefsStore';
import { useUiStore } from '../../store/useUiStore';
import { AppearancePopover } from './AppearancePopover';

interface ReaderToolbarProps {
  book: BookRecord;
  visible: boolean;
  positionLabel: string;
  percentage: number;
  etaLabel: string;
  isBookmarked: boolean;
  bookmarks: BookmarkRecord[];
  blockedExternalCount?: number;
  jumpBackLabel?: string | null;
  onJumpBack?: () => void;
  onJumpToPage?: (page: number) => void;
  onBack: () => void;
  onToggleBookmark: () => void;
  onToggleOffline: () => void;
  onScrubPercent: (percent: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onAskAi: () => void;
}

export function ReaderToolbar({
  book,
  visible,
  positionLabel,
  percentage,
  etaLabel,
  isBookmarked,
  bookmarks,
  blockedExternalCount = 0,
  jumpBackLabel,
  onJumpBack,
  onJumpToPage,
  onBack,
  onToggleBookmark,
  onToggleOffline,
  onScrubPercent,
  onPrev,
  onNext,
  onAskAi,
}: ReaderToolbarProps) {
  const appearanceOpen = useUiStore((s) => s.appearanceOpen);
  const setAppearanceOpen = useUiStore((s) => s.setAppearanceOpen);
  const openDrawer = useUiStore((s) => s.openDrawer);
  const inkMode = useUiStore((s) => s.inkMode);
  const setInkMode = useUiStore((s) => s.setInkMode);

  const pdfNightMode = usePrefsStore((s) => s.pdfNightMode);
  const pdfOriginalColors = usePrefsStore((s) => s.pdfOriginalColors);
  const setPdfOriginalColors = usePrefsStore((s) => s.setPdfOriginalColors);
  const pageLayout = usePrefsStore((s) => s.pageLayout);
  const setPageLayout = usePrefsStore((s) => s.setPageLayout);
  const aiEnabled = usePrefsStore((s) => s.ai.enabled);

  const [gotoOpen, setGotoOpen] = useState(false);
  const [gotoValue, setGotoValue] = useState('');

  const isPdf = book.format === 'pdf';
  const showOriginalColorsSwitch = isPdf && pdfNightMode;

  const submitGoto = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(gotoValue, 10);
    if (!Number.isNaN(num) && num >= 1 && onJumpToPage) {
      onJumpToPage(Math.min(book.pageCount ?? num, num));
    }
    setGotoOpen(false);
    setGotoValue('');
  };

  return (
    <>
      {/* Top Floating Translucent Chrome */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-40 safe-top safe-px"
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(-16px)',
          transition: 'opacity 220ms var(--ease-out), transform 260ms var(--ease-out)',
        }}
      >
        <div
          className={`glass-chrome mx-auto flex max-w-4xl items-center justify-between gap-2 rounded-full px-2 py-1.5 sm:px-3 ${
            visible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          style={{ color: 'var(--chrome-text)' }}
        >
          {/* Left: Back + Title */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onBack}
              className="press-scale hover-subtle flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              aria-label="Back to library"
              title="Back to library"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0 pr-2">
              <p className="truncate text-[13px] font-semibold leading-tight tracking-[-0.01em]">
                {book.title}
              </p>
              <p
                className="truncate text-[11px] leading-tight"
                style={{ color: 'var(--app-muted)' }}
              >
                {positionLabel}
                {blockedExternalCount > 0
                  ? ` · ${blockedExternalCount} external blocked`
                  : ''}
              </p>
            </div>
          </div>

          {/* Right: Quiet Tool Icons */}
          <div className="relative flex shrink-0 items-center gap-0.5 sm:gap-1">
            {/* One-tap Original Colours switch when PDF Night Mode is active */}
            {showOriginalColorsSwitch && (
              <button
                type="button"
                onClick={() => setPdfOriginalColors(!pdfOriginalColors)}
                className="press-scale inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold sm:px-3"
                style={{
                  backgroundColor: pdfOriginalColors
                    ? 'var(--app-accent)'
                    : 'var(--app-accent-soft)',
                  color: pdfOriginalColors ? '#FFFFFF' : 'var(--app-accent)',
                }}
                title="Toggle original colors for photos and diagrams"
              >
                {pdfOriginalColors ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Original colours</span>
              </button>
            )}

            {/* Quick Single / Two-Page Book Spread Toggle */}
            <button
              type="button"
              onClick={() => setPageLayout(pageLayout === 'spread' ? 'single' : 'spread')}
              className="press-scale hover-subtle hidden h-9 w-9 items-center justify-center rounded-full sm:flex"
              style={{
                backgroundColor:
                  pageLayout === 'spread' ? 'var(--app-accent-soft)' : 'transparent',
                color: pageLayout === 'spread' ? 'var(--app-accent)' : 'var(--chrome-text)',
              }}
              aria-label={pageLayout === 'spread' ? 'Switch to single page view' : 'Switch to two-page book view'}
              title={pageLayout === 'spread' ? 'Two-page book view active' : 'Switch to two-page book view'}
            >
              {pageLayout === 'spread' ? (
                <BookOpen className="h-4 w-4" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </button>

            {/* Keep Offline quick toggle */}
            <button
              type="button"
              onClick={onToggleOffline}
              className="press-scale hover-subtle hidden h-9 w-9 items-center justify-center rounded-full md:flex"
              style={{ color: book.isOfflineSaved ? 'var(--app-accent)' : 'var(--chrome-text)' }}
              aria-label={book.isOfflineSaved ? 'Saved offline (click to remove copy)' : 'Keep offline'}
              title={book.isOfflineSaved ? 'Saved offline' : 'Keep offline'}
            >
              {book.isOfflineSaved ? (
                <Check className="h-4 w-4" />
              ) : (
                <DownloadCloud className="h-4 w-4" />
              )}
            </button>

            {/* Apple Pencil / Ink Annotation toggle (PDF only) */}
            {isPdf && (
              <button
                type="button"
                onClick={() => setInkMode(!inkMode)}
                className="press-scale hover-subtle flex h-9 w-9 items-center justify-center rounded-full"
                style={{
                  backgroundColor: inkMode ? 'var(--app-accent)' : 'transparent',
                  color: inkMode ? '#FFFFFF' : 'var(--chrome-text)',
                }}
                aria-label={inkMode ? 'Exit Apple Pencil annotation mode' : 'Annotate PDF with ink'}
                title="Apple Pencil / Ink"
              >
                <PenTool className="h-4 w-4" />
              </button>
            )}

            {/* Search */}
            <button
              type="button"
              onClick={() => openDrawer('search')}
              className="press-scale hover-subtle hidden h-9 w-9 items-center justify-center rounded-full sm:flex"
              aria-label="Search in book"
              title="Search"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Optional AI Explain button (subtle, consent-gated) */}
            {aiEnabled && (
              <button
                type="button"
                onClick={onAskAi}
                className="press-scale hover-subtle hidden h-9 w-9 items-center justify-center rounded-full sm:flex"
                style={{ color: 'var(--app-accent)' }}
                aria-label="Explain passage with consent-gated AI"
                title="AI companion (asks consent first)"
              >
                <Sparkles className="h-4 w-4" />
              </button>
            )}

            {/* Bookmark */}
            <button
              type="button"
              onClick={onToggleBookmark}
              className="press-scale hover-subtle flex h-9 w-9 items-center justify-center rounded-full"
              style={{ color: isBookmarked ? '#C96F4B' : 'var(--chrome-text)' }}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
              title={isBookmarked ? 'Remove bookmark' : 'Bookmark page'}
            >
              {isBookmarked ? (
                <BookmarkCheck className="h-4 w-4" />
              ) : (
                <Bookmark className="h-4 w-4" />
              )}
            </button>

            {/* Contents / Notes Drawer */}
            <button
              type="button"
              onClick={() => openDrawer('contents')}
              className="press-scale hover-subtle flex h-9 w-9 items-center justify-center rounded-full"
              aria-label="Contents, bookmarks, and notes"
              title="Contents & Notes"
            >
              <List className="h-4 w-4" />
            </button>

            {/* Aa Appearance Popover Toggle */}
            <button
              type="button"
              onClick={() => setAppearanceOpen(!appearanceOpen)}
              className="press-scale hover-subtle flex h-9 min-w-[40px] items-center justify-center rounded-full px-2 font-display text-[15px] font-semibold tracking-tight"
              style={{
                backgroundColor: appearanceOpen ? 'var(--app-accent-soft)' : 'transparent',
                color: appearanceOpen ? 'var(--app-accent)' : 'var(--chrome-text)',
              }}
              aria-label="Appearance and reading settings"
              aria-expanded={appearanceOpen}
              title="Appearance"
            >
              Aa
            </button>

            {appearanceOpen && (
              <AppearancePopover
                format={book.format}
                isFixedLayout={book.isFixedLayout}
                onClose={() => setAppearanceOpen(false)}
              />
            )}
          </div>
        </div>
      </div>

      {/* Bottom Floating Scrubber Bar */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 safe-bottom safe-px"
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(16px)',
          transition: 'opacity 220ms var(--ease-out), transform 260ms var(--ease-out)',
        }}
      >
        {/* Jump-back pill (appears after TOC / search / bookmark / scrub jump) */}
        {jumpBackLabel && onJumpBack && visible && (
          <div className="mb-2 flex justify-center">
            <button
              type="button"
              onClick={onJumpBack}
              className="glass-chrome popover-enter press-scale pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold"
              style={{ color: 'var(--app-accent)' }}
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Return to {jumpBackLabel}</span>
            </button>
          </div>
        )}

        {/* Inline Go-to-Page mini-popover */}
        {gotoOpen && isPdf && visible && (
          <div className="mb-2 flex justify-center">
            <form
              onSubmit={submitGoto}
              className="glass-chrome popover-enter pointer-events-auto flex items-center gap-2 rounded-full px-3 py-1.5 text-xs"
              style={{ color: 'var(--chrome-text)' }}
            >
              <span className="text-[11px] font-medium" style={{ color: 'var(--app-muted)' }}>
                Go to page
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={book.pageCount ?? 9999}
                value={gotoValue}
                onChange={(e) => setGotoValue(e.target.value)}
                autoFocus
                placeholder={book.pageCount ? `1–${book.pageCount}` : '1'}
                className="tabular-nums h-7 w-16 rounded-full px-2.5 text-center text-xs outline-none"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--chrome-text)',
                }}
              />
              <button
                type="submit"
                className="press-scale rounded-full px-3 py-1 text-[11px] font-semibold text-white"
                style={{ backgroundColor: 'var(--app-accent)' }}
              >
                Go
              </button>
            </form>
          </div>
        )}

        <div
          className={`glass-chrome mx-auto flex max-w-2xl items-center gap-2 rounded-full px-3 py-2 sm:gap-3 sm:px-4 ${
            visible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          style={{ color: 'var(--chrome-text)' }}
        >
          <button
            type="button"
            onClick={onPrev}
            className="press-scale hover-subtle flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
            aria-label="Previous page or section"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="relative flex items-center">
              {/* Filled accent track behind scrubber thumb */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-1/2 h-[4px] w-full origin-left -translate-y-1/2 rounded-full"
                style={{
                  backgroundColor: 'var(--app-accent)',
                  transform: `translateY(-50%) scaleX(${Math.min(1, Math.max(0, percentage / 100))})`,
                  opacity: 0.72,
                }}
              />
              {/* Bookmark tick markers along scrubber */}
              {bookmarks.map((bm) => (
                <span
                  key={bm.id}
                  title={bm.label}
                  className="pointer-events-none absolute top-1/2 h-2.5 w-0.5 -translate-y-1/2 rounded-full"
                  style={{
                    left: `${Math.min(98, Math.max(2, bm.percentage))}%`,
                    backgroundColor: '#C96F4B',
                    opacity: 0.85,
                  }}
                />
              ))}
              <input
                type="range"
                min={0}
                max={100}
                step={0.5}
                value={Math.min(100, Math.max(0, percentage))}
                onChange={(e) => onScrubPercent(Number(e.target.value))}
                aria-label="Reading progress"
                className="folio-scrubber relative z-10"
              />
            </div>
            <div
              className="tabular-nums -mt-1 flex items-center justify-between px-0.5 text-[10.5px] font-medium"
              style={{ color: 'var(--app-muted)' }}
            >
              {isPdf && onJumpToPage ? (
                <button
                  type="button"
                  onClick={() => setGotoOpen((o) => !o)}
                  className="press-scale rounded px-1 -ml-1 hover:underline"
                  style={{ color: 'var(--app-muted)' }}
                  title="Jump to a specific page"
                >
                  {positionLabel}
                </button>
              ) : (
                <span>{positionLabel}</span>
              )}
              <span>
                {Math.round(percentage)}% · {etaLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onNext}
            className="press-scale hover-subtle flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
            aria-label="Next page or section"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );
}
