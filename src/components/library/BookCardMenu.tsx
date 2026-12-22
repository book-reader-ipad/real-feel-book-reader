import { useEffect, useRef } from 'react';
import {
  DownloadCloud,
  CloudOff,
  Trash2,
  History,
  Highlighter,
  BookOpen,
  Pencil,
} from 'lucide-react';
import type { BookRecord } from '../../types';
import { formatBytes } from '../../lib/formatters';

interface BookCardMenuProps {
  book: BookRecord;
  highlightsCount: number;
  onClose: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onToggleOffline: () => void;
  onEraseHistory: () => void;
  onRemoveBook: () => void;
}

export function BookCardMenu({
  book,
  highlightsCount,
  onClose,
  onOpen,
  onEdit,
  onToggleOffline,
  onEraseHistory,
  onRemoveBook,
}: BookCardMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="menu"
      className="glass-chrome popover-enter absolute right-0 top-9 z-30 w-60 origin-top-right rounded-2xl p-1.5 text-xs"
      style={{ color: 'var(--chrome-text)' }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-2.5 py-2">
        <p className="truncate font-semibold">{book.title}</p>
        <p className="mt-0.5 text-[11px]" style={{ color: 'var(--app-muted)' }}>
          {book.format.toUpperCase()} · {formatBytes(book.fileSize)}
          {book.isOfflineSaved ? ' · Saved offline' : ' · Not stored locally'}
        </p>
      </div>
      <div className="my-1 h-px" style={{ backgroundColor: 'var(--app-border)' }} />

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onOpen();
          onClose();
        }}
        className="press-scale hover-subtle flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium"
      >
        <BookOpen className="h-3.5 w-3.5" />
        <span>Open book</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onEdit();
          onClose();
        }}
        className="press-scale hover-subtle flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium"
      >
        <Pencil className="h-3.5 w-3.5" />
        <span>Edit title & author</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onToggleOffline();
          onClose();
        }}
        className="press-scale hover-subtle flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium"
      >
        {book.isOfflineSaved ? (
          <>
            <CloudOff className="h-3.5 w-3.5" />
            <span>Remove offline copy</span>
          </>
        ) : (
          <>
            <DownloadCloud className="h-3.5 w-3.5" style={{ color: 'var(--app-accent)' }} />
            <span>Keep offline ({formatBytes(book.fileSize)})</span>
          </>
        )}
      </button>

      {highlightsCount > 0 && (
        <div
          className="flex items-center gap-2.5 px-2.5 py-1.5 text-[11px]"
          style={{ color: 'var(--app-muted)' }}
        >
          <Highlighter className="h-3.5 w-3.5" />
          <span>
            {highlightsCount} highlight{highlightsCount === 1 ? '' : 's'} & note
            {highlightsCount === 1 ? '' : 's'} saved
          </span>
        </div>
      )}

      <div className="my-1 h-px" style={{ backgroundColor: 'var(--app-border)' }} />

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onEraseHistory();
          onClose();
        }}
        className="press-scale hover-subtle flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium text-amber-700 dark:text-amber-400"
      >
        <History className="h-3.5 w-3.5" />
        <span>Erase reading history</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onRemoveBook();
          onClose();
        }}
        className="press-scale hover-subtle flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium text-rose-600 dark:text-rose-400"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>Remove from shelf</span>
      </button>
    </div>
  );
}
