import { ArrowRight, DownloadCloud, Check, FolderOpen, Shield } from 'lucide-react';
import type { BookRecord, ReadingProgressRecord } from '../../types';
import { BookCover } from './BookCover';
import { estimateRemainingLabel, formatBytes, formatRelativeDate } from '../../lib/formatters';

interface ContinueHeroProps {
  featuredBook: BookRecord | null;
  progress?: ReadingProgressRecord;
  userWpm: number;
  userPph: number;
  onResume: (book: BookRecord) => void;
  onToggleOffline: (bookId: string) => void;
  onOpenFilePicker: () => void;
}

export function ContinueHero({
  featuredBook,
  progress,
  userWpm,
  userPph,
  onResume,
  onToggleOffline,
  onOpenFilePicker,
}: ContinueHeroProps) {
  if (!featuredBook) {
    return (
      <section className="mx-auto max-w-6xl px-5 pt-10 pb-8 sm:px-8">
        <div
          className="paper-grain relative overflow-hidden rounded-3xl px-6 py-12 text-center sm:px-12 sm:py-16"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
          }}
        >
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.06em]"
            style={{
              backgroundColor: 'var(--app-accent-soft)',
              color: 'var(--app-accent)',
            }}
          >
            <Shield className="h-3 w-3" />
            NO ACCOUNT · ZERO UPLOAD
          </span>
          <h1 className="font-display mx-auto mt-5 max-w-2xl text-balance text-4xl font-medium tracking-[-0.025em] sm:text-5xl">
            A calm, private room for your books.
          </h1>
          <p
            className="mx-auto mt-4 max-w-xl text-base leading-relaxed"
            style={{ color: 'var(--app-muted)' }}
          >
            Open any PDF, EPUB, or TXT from Files or iCloud Drive. Your pages are processed
            entirely in this browser and return to the exact passage tomorrow.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenFilePicker}
              className="press-scale inline-flex h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white shadow-sm"
              style={{ backgroundColor: 'var(--app-accent)' }}
            >
              <FolderOpen className="h-4 w-4" />
              <span>Open Book from Files</span>
            </button>
          </div>
          <p className="mt-4 text-xs" style={{ color: 'var(--app-muted)' }}>
            Or drop a .pdf, .epub, or .txt file anywhere on this window
          </p>
        </div>
      </section>
    );
  }

  const pct = Math.round(progress?.percentage ?? 0);
  const eta = estimateRemainingLabel(
    progress?.percentage ?? 0,
    featuredBook.wordCount,
    featuredBook.pageCount,
    userWpm,
    userPph,
  );
  const isStarted = pct > 0;

  return (
    <section className="mx-auto max-w-6xl px-5 pt-6 pb-5 sm:px-8 sm:pt-7">
      <div
        className="paper-grain relative overflow-hidden rounded-[28px] p-6 sm:p-8 lg:p-9"
        style={{
          backgroundColor: 'var(--app-surface)',
          border: '1px solid var(--app-border)',
          boxShadow: '0 22px 54px -32px rgba(0,0,0,0.16)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl opacity-[0.13]"
          style={{ backgroundColor: featuredBook.coverAccent ?? '#155B51' }}
        />

        <div className="relative z-10 grid items-center gap-8 md:grid-cols-[164px_1fr] lg:grid-cols-[174px_1fr] lg:gap-11">
          {/* Featured Physical Hardcover */}
          <button
            type="button"
            onClick={() => onResume(featuredBook)}
            className="book-card-group mx-auto w-[148px] text-left sm:w-[170px] md:mx-0 md:w-full"
            aria-label={`Open ${featuredBook.title}`}
          >
            <BookCover book={featuredBook} size="hero" progress={pct} />
          </button>

          {/* Editorial Copy & Primary Actions */}
          <div className="min-w-0 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
              <span
                className="text-[11px] font-semibold uppercase tracking-[0.14em]"
                style={{ color: 'var(--app-accent)' }}
              >
                {isStarted ? 'Continue Reading' : 'Ready to Read'}
              </span>
              <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                ·
              </span>
              <span
                className="tabular-nums text-[11px] font-medium"
                style={{ color: 'var(--app-muted)' }}
              >
                {featuredBook.format.toUpperCase()}
                {featuredBook.pageCount ? ` · ${featuredBook.pageCount} pages` : ''}
                {` · ${formatBytes(featuredBook.fileSize)}`}
              </span>
              {featuredBook.isSample && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]"
                  style={{
                    backgroundColor: 'var(--app-accent-soft)',
                    color: 'var(--app-accent)',
                  }}
                >
                  Sample Edition
                </span>
              )}
            </div>

            <h1 className="font-display mt-3 text-3xl font-medium leading-[1.08] tracking-[-0.025em] sm:text-4xl lg:text-[44px]">
              {featuredBook.title}
            </h1>
            <p className="mt-2 text-base font-medium" style={{ color: 'var(--app-muted)' }}>
              {featuredBook.author}
              <span className="mx-2 opacity-40">·</span>
              <span className="text-sm font-normal">
                {formatRelativeDate(featuredBook.lastOpenedAt)}
              </span>
            </p>

            {/* Slim Hairline Progress Track */}
            <div className="mx-auto mt-6 max-w-md md:mx-0">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="tabular-nums" style={{ color: 'var(--chrome-text)' }}>
                  {pct}% complete
                </span>
                <span className="tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {eta}
                </span>
              </div>
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'rgba(127, 127, 127, 0.16)' }}
              >
                <div
                  className="h-full w-full origin-left rounded-full transition-transform duration-300"
                  style={{
                    transform: `scaleX(${Math.max(isStarted ? 0.03 : 0, Math.min(1, pct / 100))})`,
                    backgroundColor: 'var(--app-accent)',
                  }}
                />
              </div>
            </div>

            {/* Action Cluster */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 md:justify-start">
              <button
                type="button"
                onClick={() => onResume(featuredBook)}
                className="press-scale inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white shadow-sm"
                style={{ backgroundColor: 'var(--app-accent)' }}
              >
                <span>{isStarted ? 'Resume Reading' : 'Start Reading'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onToggleOffline(featuredBook.id)}
                className="press-scale hover-subtle inline-flex h-11 items-center gap-2 rounded-full px-4 text-xs font-semibold"
                style={{
                  border: '1px solid var(--app-border)',
                  color: featuredBook.isOfflineSaved ? 'var(--app-accent)' : 'var(--chrome-text)',
                  backgroundColor: featuredBook.isOfflineSaved
                    ? 'var(--app-accent-soft)'
                    : 'transparent',
                }}
              >
                {featuredBook.isOfflineSaved ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Saved Offline</span>
                  </>
                ) : (
                  <>
                    <DownloadCloud className="h-3.5 w-3.5" />
                    <span>Keep Offline</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenFilePicker}
                className="press-scale hover-subtle inline-flex h-11 items-center gap-2 rounded-full px-4 text-xs font-semibold"
                style={{
                  border: '1px solid var(--app-border)',
                  color: 'var(--chrome-text)',
                }}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>Open File…</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
