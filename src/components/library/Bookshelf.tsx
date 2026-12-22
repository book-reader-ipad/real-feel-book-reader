import { useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  MoreHorizontal,
  DownloadCloud,
  Upload,
  CheckCircle2,
  Circle,
  X,
} from 'lucide-react';
import type { BookFormat, BookRecord, HighlightRecord, ReadingProgressRecord } from '../../types';
import { BookCover } from './BookCover';
import { BookCardMenu } from './BookCardMenu';
import { formatBytes, formatRelativeDate } from '../../lib/formatters';
import { usePrefsStore } from '../../store/usePrefsStore';

interface BookshelfProps {
  books: BookRecord[];
  progressMap: Record<string, ReadingProgressRecord>;
  highlights: HighlightRecord[];
  onOpenBook: (book: BookRecord) => void;
  onEditBook: (book: BookRecord) => void;
  onToggleOffline: (bookId: string) => void;
  onEraseHistory: (bookId: string) => void;
  onRemoveBook: (bookId: string) => void;
  onOpenFilePicker: () => void;
}

type FilterId = 'all' | BookFormat | 'offline';
type SortId = 'recent' | 'title' | 'progress';

export function Bookshelf({
  books,
  progressMap,
  highlights,
  onOpenBook,
  onEditBook,
  onToggleOffline,
  onEraseHistory,
  onRemoveBook,
  onOpenFilePicker,
}: BookshelfProps) {
  const shelfView = usePrefsStore((s) => s.shelfView);
  const setShelfView = usePrefsStore((s) => s.setShelfView);

  const [filter, setFilter] = useState<FilterId>('all');
  const [sort, setSort] = useState<SortId>('recent');
  const [query, setQuery] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const hlCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const h of highlights) map[h.bookId] = (map[h.bookId] ?? 0) + 1;
    return map;
  }, [highlights]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = books.filter((b) => {
      if (filter === 'offline' && !b.isOfflineSaved) return false;
      if ((filter === 'pdf' || filter === 'epub' || filter === 'txt') && b.format !== filter)
        return false;
      if (q) {
        const hit =
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.fileName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title);
      if (sort === 'progress') {
        const pa = progressMap[a.id]?.percentage ?? 0;
        const pb = progressMap[b.id]?.percentage ?? 0;
        return pb - pa;
      }
      return b.lastOpenedAt - a.lastOpenedAt;
    });
  }, [books, filter, query, sort, progressMap]);

  const counts = useMemo(() => {
    const out = { all: books.length, pdf: 0, epub: 0, txt: 0, offline: 0 };
    for (const b of books) {
      out[b.format]++;
      if (b.isOfflineSaved) out.offline++;
    }
    return out;
  }, [books]);

  const filters: Array<{ id: FilterId; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'pdf', label: 'PDF', count: counts.pdf },
    { id: 'epub', label: 'EPUB', count: counts.epub },
    { id: 'txt', label: 'TXT', count: counts.txt },
    { id: 'offline', label: 'Offline', count: counts.offline },
  ];

  return (
    <section className="mx-auto max-w-6xl px-5 pb-16 pt-2 sm:px-8">
      {/* Shelf Controls Row */}
      <div className="flex flex-col gap-3 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-2xl font-medium tracking-[-0.02em]">Your Shelf</h2>
          <span className="tabular-nums text-xs font-medium" style={{ color: 'var(--app-muted)' }}>
            {filtered.length} {filtered.length === 1 ? 'edition' : 'editions'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search Input */}
          <div className="relative flex-1 sm:w-56 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--app-muted)' }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter shelf…"
              enterKeyHint="search"
              className="h-9 w-full rounded-full pl-9 pr-8 text-[16px] outline-none transition-colors sm:text-xs"
              style={{
                backgroundColor: 'var(--app-surface)',
                border: '1px solid var(--app-border)',
                color: 'var(--chrome-text)',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5"
                style={{ color: 'var(--app-muted)' }}
                aria-label="Clear filter"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Sort Select */}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortId)}
            aria-label="Sort books"
            className="h-9 rounded-full px-3 text-[16px] font-medium outline-none sm:text-xs"
            style={{
              backgroundColor: 'var(--app-surface)',
              border: '1px solid var(--app-border)',
              color: 'var(--chrome-text)',
            }}
          >
            <option value="recent">Recent</option>
            <option value="title">Title</option>
            <option value="progress">Progress</option>
          </select>

          {/* Grid / List Toggle */}
          <div
            className="flex items-center rounded-full p-0.5"
            style={{
              backgroundColor: 'var(--app-surface)',
              border: '1px solid var(--app-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setShelfView('covers')}
              aria-label="Cover grid view"
              className="press-scale rounded-full p-1.5"
              style={{
                backgroundColor:
                  shelfView === 'covers' ? 'var(--app-accent-soft)' : 'transparent',
                color: shelfView === 'covers' ? 'var(--app-accent)' : 'var(--app-muted)',
              }}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShelfView('list')}
              aria-label="List view"
              className="press-scale rounded-full p-1.5"
              style={{
                backgroundColor: shelfView === 'list' ? 'var(--app-accent-soft)' : 'transparent',
                color: shelfView === 'list' ? 'var(--app-accent)' : 'var(--app-muted)',
              }}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Format Filter Pills */}
      <div className="mb-6 flex items-center gap-1.5 overflow-x-auto pb-1">
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className="chip press-scale inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: active ? 'var(--chrome-text)' : 'var(--app-surface)',
                color: active ? 'var(--app-surface)' : 'var(--chrome-text)',
                border: `1px solid ${active ? 'transparent' : 'var(--app-border)'}`,
              }}
            >
              <span>{f.label}</span>
              <span
                className="tabular-nums text-[10px]"
                style={{ opacity: active ? 0.72 : 0.55 }}
              >
                {f.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Covers Grid */}
      {shelfView === 'covers' ? (
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtered.map((book, idx) => {
            const pct = Math.round(progressMap[book.id]?.percentage ?? 0);
            const hlCount = hlCounts[book.id] ?? 0;
            return (
              <article
                key={book.id}
                className="book-card-group stagger-card relative flex flex-col"
                style={{ animationDelay: `${Math.min(idx * 45, 240)}ms` }}
              >
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => onOpenBook(book)}
                    className="block w-full text-left"
                    aria-label={`Open ${book.title} by ${book.author}`}
                  >
                    <BookCover book={book} progress={pct} />
                  </button>

                  {/* Quick menu trigger */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(openMenuId === book.id ? null : book.id);
                    }}
                    aria-label={`More options for ${book.title}`}
                    className="press-scale absolute right-2 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </button>

                  {openMenuId === book.id && (
                    <BookCardMenu
                      book={book}
                      highlightsCount={hlCount}
                      onClose={() => setOpenMenuId(null)}
                      onOpen={() => onOpenBook(book)}
                      onEdit={() => onEditBook(book)}
                      onToggleOffline={() => onToggleOffline(book.id)}
                      onEraseHistory={() => onEraseHistory(book.id)}
                      onRemoveBook={() => onRemoveBook(book.id)}
                    />
                  )}
                </div>

                {/* Metadata below cover */}
                <div className="mt-3 flex flex-1 flex-col">
                  <button
                    type="button"
                    onClick={() => onOpenBook(book)}
                    className="text-left"
                  >
                    <h3 className="line-clamp-2 text-[13.5px] font-semibold leading-snug tracking-[-0.01em]">
                      {book.title}
                    </h3>
                    <p
                      className="mt-0.5 truncate text-xs"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      {book.author}
                    </p>
                  </button>

                  <div className="mt-auto pt-2.5">
                    <div
                      className="h-[3px] w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: 'rgba(127, 127, 127, 0.16)' }}
                    >
                      <div
                        className="h-full w-full origin-left rounded-full"
                        style={{
                          transform: `scaleX(${pct > 0 ? Math.max(0.04, Math.min(1, pct / 100)) : 0})`,
                          backgroundColor: 'var(--app-accent)',
                        }}
                      />
                    </div>
                    <div
                      className="mt-1.5 flex items-center justify-between text-[11px]"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      <span className="tabular-nums font-medium">{pct}%</span>
                      <span className="inline-flex items-center gap-1">
                        {book.isOfflineSaved ? (
                          <>
                            <CheckCircle2
                              className="h-3 w-3"
                              style={{ color: 'var(--app-accent)' }}
                            />
                            <span>Offline</span>
                          </>
                        ) : book.isSample ? (
                          <span>Sample</span>
                        ) : (
                          <>
                            <Circle className="h-2.5 w-2.5" />
                            <span>Files</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {/* Subtle "Add Book" dashed shelf slot */}
          <button
            type="button"
            onClick={onOpenFilePicker}
            className="press-scale group flex aspect-[2/3] w-full flex-col items-center justify-center gap-3 rounded-lg p-5 text-center transition-colors"
            style={{
              border: '1.5px dashed var(--app-border)',
              backgroundColor: 'transparent',
              color: 'var(--app-muted)',
            }}
          >
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-accent)' }}
            >
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--chrome-text)' }}>
                Add from Files
              </p>
              <p className="mt-0.5 text-[11px]">PDF, EPUB or TXT</p>
            </div>
          </button>
        </div>
      ) : (
        /* Editorial List View */
        <div
          className="divide-y overflow-hidden rounded-2xl"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
            // divide color via borderColor on rows
          }}
        >
          {filtered.map((book) => {
            const pct = Math.round(progressMap[book.id]?.percentage ?? 0);
            const hlCount = hlCounts[book.id] ?? 0;
            return (
              <div
                key={book.id}
                className="hover-subtle relative flex items-center gap-4 px-4 py-3.5 transition-colors sm:px-5"
                style={{ borderColor: 'var(--app-border)' }}
              >
                <button
                  type="button"
                  onClick={() => onOpenBook(book)}
                  className="w-11 shrink-0"
                  aria-label={`Open ${book.title}`}
                >
                  <BookCover book={book} size="sm" showPagesEdge={false} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenBook(book)}
                  className="min-w-0 flex-1 text-left"
                >
                  <h3 className="truncate text-sm font-semibold">{book.title}</h3>
                  <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--app-muted)' }}>
                    {book.author} · {book.format.toUpperCase()} · {formatBytes(book.fileSize)} ·{' '}
                    {formatRelativeDate(book.lastOpenedAt)}
                  </p>
                </button>
                <div className="hidden items-center gap-4 sm:flex">
                  <div className="w-24">
                    <div
                      className="h-1.5 overflow-hidden rounded-full"
                      style={{ backgroundColor: 'rgba(127,127,127,0.16)' }}
                    >
                      <div
                        className="h-full w-full origin-left rounded-full"
                        style={{
                          transform: `scaleX(${Math.max(0, Math.min(1, pct / 100))})`,
                          backgroundColor: 'var(--app-accent)',
                        }}
                      />
                    </div>
                    <p
                      className="tabular-nums mt-1 text-right text-[10px] font-medium"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      {pct}%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleOffline(book.id)}
                    className="press-scale rounded-full p-2"
                    style={{
                      color: book.isOfflineSaved ? 'var(--app-accent)' : 'var(--app-muted)',
                    }}
                    title={book.isOfflineSaved ? 'Remove offline copy' : 'Keep offline'}
                  >
                    {book.isOfflineSaved ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <DownloadCloud className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenuId(openMenuId === book.id ? null : book.id)}
                    className="press-scale hover-subtle rounded-full p-2"
                    style={{ color: 'var(--app-muted)' }}
                    aria-label={`More options for ${book.title}`}
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                  {openMenuId === book.id && (
                    <BookCardMenu
                      book={book}
                      highlightsCount={hlCount}
                      onClose={() => setOpenMenuId(null)}
                      onOpen={() => onOpenBook(book)}
                      onEdit={() => onEditBook(book)}
                      onToggleOffline={() => onToggleOffline(book.id)}
                      onEraseHistory={() => onEraseHistory(book.id)}
                      onRemoveBook={() => onRemoveBook(book.id)}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length === 0 && query && (
        <div
          className="mt-6 rounded-2xl px-6 py-10 text-center text-sm"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
            color: 'var(--app-muted)',
          }}
        >
          No editions match “{query}”.
        </div>
      )}

      {/* Calm Privacy Reassurance Footer */}
      <footer
        className="mt-14 flex flex-col items-center justify-between gap-3 border-t pt-6 text-xs sm:flex-row"
        style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
      >
        <p>
          Folio runs strictly in your browser. Selected files are never uploaded to a server.
        </p>
        <p className="tabular-nums">PDF · EPUB · TXT · Offline Ready</p>
      </footer>
    </section>
  );
}
