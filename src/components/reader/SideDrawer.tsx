import { useState, useMemo } from 'react';
import {
  X,
  Search,
  Bookmark,
  Highlighter,
  List,
  PenTool,
  Trash2,
  Pencil,
  Loader2,
  ArrowUpRight,
} from 'lucide-react';
import type {
  BookFormat,
  BookmarkRecord,
  DrawerTab,
  HighlightColor,
  HighlightRecord,
  InkStrokeRecord,
  SearchResult,
  TocItem,
} from '../../types';
import { HIGHLIGHT_COLORS } from '../../lib/themes';
import { formatRelativeDate } from '../../lib/formatters';

interface SideDrawerProps {
  open: boolean;
  tab: DrawerTab;
  format: BookFormat;
  toc: TocItem[];
  bookmarks: BookmarkRecord[];
  highlights: HighlightRecord[];
  inkStrokes: InkStrokeRecord[];
  onClose: () => void;
  onTabChange: (tab: DrawerTab) => void;
  onJumpToc: (item: TocItem) => void;
  onJumpBookmark: (bm: BookmarkRecord) => void;
  onDeleteBookmark: (id: string) => void;
  onJumpHighlight: (hl: HighlightRecord) => void;
  onEditHighlight: (hl: HighlightRecord) => void;
  onDeleteHighlight: (id: string) => void;
  onJumpPage: (page: number) => void;
  onSearch: (query: string) => Promise<SearchResult[]>;
  onJumpSearchResult: (res: SearchResult) => void;
}

export function SideDrawer({
  open,
  tab,
  format,
  toc,
  bookmarks,
  highlights,
  inkStrokes,
  onClose,
  onTabChange,
  onJumpToc,
  onJumpBookmark,
  onDeleteBookmark,
  onJumpHighlight,
  onEditHighlight,
  onDeleteHighlight,
  onJumpPage,
  onSearch,
  onJumpSearchResult,
}: SideDrawerProps) {
  const [hlFilter, setHlFilter] = useState<'all' | HighlightColor>('all');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const filteredHighlights = useMemo(
    () => (hlFilter === 'all' ? highlights : highlights.filter((h) => h.color === hlFilter)),
    [highlights, hlFilter],
  );

  const inkByPage = useMemo(() => {
    const map = new Map<number, number>();
    for (const s of inkStrokes) {
      map.set(s.pdfPage, (map.get(s.pdfPage) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [inkStrokes]);

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setHasSearched(true);
    try {
      const hits = await onSearch(q);
      setResults(hits);
    } finally {
      setSearching(false);
    }
  };

  const tabs: Array<{ id: DrawerTab; label: string; Icon: typeof List; badge?: number }> = [
    { id: 'contents', label: format === 'pdf' ? 'Pages' : 'Contents', Icon: List },
    { id: 'bookmarks', label: 'Marks', Icon: Bookmark, badge: bookmarks.length || undefined },
    { id: 'notes', label: 'Notes', Icon: Highlighter, badge: highlights.length || undefined },
    ...(format === 'pdf'
      ? [{ id: 'ink' as DrawerTab, label: 'Ink', Icon: PenTool, badge: inkByPage.length || undefined }]
      : []),
    { id: 'search', label: 'Find', Icon: Search },
  ];

  return (
    <>
      {/* Dimmed Scrim */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-50 bg-black/25 backdrop-blur-[2px] ${
          open ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        style={{
          opacity: open ? 1 : 0,
          transition: 'opacity 220ms var(--ease-out)',
        }}
      />

      {/* Frosted Right Drawer */}
      <aside
        role="dialog"
        aria-label="Book navigation and annotations"
        className="glass-chrome fixed bottom-0 right-0 top-0 z-50 flex w-[min(390px,92vw)] flex-col safe-top safe-bottom"
        style={{
          transform: open ? 'translateX(0)' : 'translateX(102%)',
          transition: 'transform 340ms var(--ease-drawer)',
          borderLeft: '1px solid var(--app-border)',
          borderTop: 'none',
          borderRight: 'none',
          borderBottom: 'none',
          color: 'var(--chrome-text)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <h2 className="font-display text-lg font-semibold tracking-[-0.015em]">
            {tabs.find((t) => t.id === tab)?.label ?? 'Contents'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="press-scale hover-subtle flex h-8 w-8 items-center justify-center rounded-full"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-4 pb-3">
          <div
            className="flex items-center gap-0.5 rounded-xl p-1"
            style={{ backgroundColor: 'rgba(127,127,127,0.1)' }}
          >
            {tabs.map(({ id, label, Icon, badge }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className="tab press-scale flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: active ? 'var(--app-surface)' : 'transparent',
                    color: active ? 'var(--chrome-text)' : 'var(--app-muted)',
                    boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden min-[380px]:inline">{label}</span>
                  {badge !== undefined && (
                    <span className="tabular-nums text-[9.5px] opacity-70">{badge}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="scroll-contain flex-1 px-4 pb-6">
          {/* Contents / Pages */}
          {tab === 'contents' && (
            <div className="space-y-0.5">
              {toc.length === 0 ? (
                <p className="py-10 text-center text-xs" style={{ color: 'var(--app-muted)' }}>
                  No table of contents entries in this edition.
                </p>
              ) : (
                toc.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onJumpToc(item);
                      onClose();
                    }}
                    className="press-scale hover-subtle flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-[13px]"
                    style={{ paddingLeft: `${12 + Math.min(3, item.level) * 14}px` }}
                  >
                    <span className="truncate font-medium">{item.label}</span>
                    {item.pdfPage !== undefined && (
                      <span
                        className="tabular-nums shrink-0 text-[11px]"
                        style={{ color: 'var(--app-muted)' }}
                      >
                        p. {item.pdfPage}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          )}

          {/* Bookmarks */}
          {tab === 'bookmarks' && (
            <div className="space-y-2">
              {bookmarks.length === 0 ? (
                <p className="py-10 text-center text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  No bookmarks yet. Tap the bookmark ribbon in the top toolbar to mark a passage.
                </p>
              ) : (
                bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="group flex items-start justify-between gap-2 rounded-2xl p-3"
                    style={{
                      backgroundColor: 'var(--app-surface)',
                      border: '1px solid var(--app-border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onJumpBookmark(bm);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <Bookmark className="h-3.5 w-3.5 shrink-0 text-[#C96F4B]" />
                        <span className="truncate text-xs font-semibold">{bm.label}</span>
                      </div>
                      {bm.excerpt && (
                        <p
                          className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed"
                          style={{ color: 'var(--app-muted)' }}
                        >
                          {bm.excerpt}
                        </p>
                      )}
                      <p
                        className="tabular-nums mt-1.5 text-[10.5px]"
                        style={{ color: 'var(--app-muted)' }}
                      >
                        {Math.round(bm.percentage)}% · {formatRelativeDate(bm.createdAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBookmark(bm.id)}
                      className="press-scale hover-subtle rounded-full p-1.5 text-rose-500/80"
                      aria-label="Remove bookmark"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Highlights & Notes */}
          {tab === 'notes' && (
            <div>
              {highlights.length > 0 && (
                <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setHlFilter('all')}
                    className="chip rounded-full px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor:
                        hlFilter === 'all' ? 'var(--chrome-text)' : 'rgba(127,127,127,0.1)',
                      color: hlFilter === 'all' ? 'var(--app-surface)' : 'var(--chrome-text)',
                    }}
                  >
                    All
                  </button>
                  {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setHlFilter(c)}
                      title={HIGHLIGHT_COLORS[c].name}
                      className="press-scale h-6 w-6 shrink-0 rounded-full"
                      style={{
                        backgroundColor: HIGHLIGHT_COLORS[c].swatch,
                        opacity: hlFilter === 'all' || hlFilter === c ? 1 : 0.35,
                        boxShadow:
                          hlFilter === c ? '0 0 0 2px var(--app-surface), 0 0 0 3.5px var(--chrome-text)' : 'none',
                      }}
                    />
                  ))}
                </div>
              )}

              <div className="space-y-2.5">
                {filteredHighlights.length === 0 ? (
                  <p className="py-10 text-center text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    Select any text while reading to highlight it in color or attach a margin note.
                  </p>
                ) : (
                  filteredHighlights.map((hl) => (
                    <div
                      key={hl.id}
                      className="rounded-2xl p-3"
                      style={{
                        backgroundColor: 'var(--app-surface)',
                        border: '1px solid var(--app-border)',
                        borderLeft: `3.5px solid ${HIGHLIGHT_COLORS[hl.color].swatch}`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onJumpHighlight(hl);
                          onClose();
                        }}
                        className="w-full text-left"
                      >
                        <p className="font-display text-[13.5px] leading-relaxed">
                          “{hl.quote}”
                        </p>
                        {hl.note && (
                          <p
                            className="mt-2 rounded-lg px-2.5 py-1.5 text-xs leading-relaxed"
                            style={{
                              backgroundColor: 'rgba(127,127,127,0.08)',
                              color: 'var(--chrome-text)',
                            }}
                          >
                            {hl.note}
                          </p>
                        )}
                      </button>
                      <div className="mt-2 flex items-center justify-between">
                        <span
                          className="tabular-nums text-[10.5px]"
                          style={{ color: 'var(--app-muted)' }}
                        >
                          {hl.pdfPage ? `p. ${hl.pdfPage} · ` : ''}
                          {Math.round(hl.percentage)}% · {formatRelativeDate(hl.createdAt)}
                        </span>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onEditHighlight(hl)}
                            className="press-scale hover-subtle rounded-full p-1.5"
                            aria-label="Edit note"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteHighlight(hl.id)}
                            className="press-scale hover-subtle rounded-full p-1.5 text-rose-500/80"
                            aria-label="Delete highlight"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* PDF Ink Marks Summary */}
          {tab === 'ink' && (
            <div className="space-y-2">
              {inkByPage.length === 0 ? (
                <p className="py-10 text-center text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  No Apple Pencil or ink annotations yet. Tap the pen icon in the top toolbar to
                  sketch directly on any PDF page.
                </p>
              ) : (
                inkByPage.map(([pg, count]) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => {
                      onJumpPage(pg);
                      onClose();
                    }}
                    className="press-scale hover-subtle flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-left"
                    style={{
                      backgroundColor: 'var(--app-surface)',
                      border: '1px solid var(--app-border)',
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      <PenTool className="h-4 w-4" style={{ color: 'var(--app-accent)' }} />
                      <div>
                        <p className="text-xs font-semibold">Page {pg}</p>
                        <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                          {count} stroke{count === 1 ? '' : 's'} · Zoom-aligned
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4" style={{ color: 'var(--app-muted)' }} />
                  </button>
                ))
              )}
            </div>
          )}

          {/* In-book Full Text Search */}
          {tab === 'search' && (
            <div>
              <form onSubmit={runSearch} className="relative mb-3">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--app-muted)' }}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search inside this book…"
                  enterKeyHint="search"
                  autoFocus
                  className="h-10 w-full rounded-xl pl-9 pr-16 text-[16px] outline-none sm:text-xs"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--chrome-text)',
                  }}
                />
                <button
                  type="submit"
                  className="press-scale absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                  style={{ backgroundColor: 'var(--app-accent)' }}
                >
                  Find
                </button>
              </form>

              {searching && (
                <div className="flex items-center justify-center gap-2 py-8 text-xs" style={{ color: 'var(--app-muted)' }}>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Searching locally on device…</span>
                </div>
              )}

              {!searching && hasSearched && results.length === 0 && (
                <p className="py-8 text-center text-xs" style={{ color: 'var(--app-muted)' }}>
                  No passages matched “{query}”.
                </p>
              )}

              {!searching && results.length > 0 && (
                <div className="space-y-2">
                  <p className="tabular-nums text-[11px] font-medium" style={{ color: 'var(--app-muted)' }}>
                    {results.length} match{results.length === 1 ? '' : 'es'}
                  </p>
                  {results.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        onJumpSearchResult(r);
                        onClose();
                      }}
                      className="press-scale hover-subtle block w-full rounded-2xl p-3 text-left"
                      style={{
                        backgroundColor: 'var(--app-surface)',
                        border: '1px solid var(--app-border)',
                      }}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span style={{ color: 'var(--app-accent)' }}>{r.label}</span>
                        <span className="tabular-nums" style={{ color: 'var(--app-muted)' }}>
                          {Math.round(r.percentage)}%
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed">
                        {r.snippet.slice(0, r.matchStart)}
                        <mark
                          className="rounded px-0.5 font-semibold"
                          style={{
                            backgroundColor: 'rgba(250, 204, 21, 0.42)',
                            color: 'inherit',
                          }}
                        >
                          {r.snippet.slice(r.matchStart, r.matchEnd)}
                        </mark>
                        {r.snippet.slice(r.matchEnd)}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
