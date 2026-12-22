import { useEffect, useRef } from 'react';
import { FolderOpen, X, FileQuestion } from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';
import { useLibraryStore } from '../../store/useLibraryStore';

export function MissingCopyModal() {
  const book = useUiStore((s) => s.missingBook);
  const setMissingBook = useUiStore((s) => s.setMissingBook);
  const openFile = useLibraryStore((s) => s.openFile);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!book) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMissingBook(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [book, setMissingBook]);

  if (!book) return null;

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    try {
      if (file) await openFile(file, { expectedBookId: book.id });
    } finally {
      input.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={() => setMissingBook(null)}
    >
      <div
        role="dialog"
        aria-label="Re-select original book file"
        onClick={(e) => e.stopPropagation()}
        className="glass-chrome modal-enter w-full max-w-md rounded-[28px] p-6"
        style={{ color: 'var(--chrome-text)' }}
      >
        <div className="flex items-start justify-between">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-accent)' }}
          >
            <FileQuestion className="h-5 w-5" />
          </div>
          <button
            type="button"
            onClick={() => setMissingBook(null)}
            className="press-scale hover-subtle rounded-full p-1.5"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 className="font-display mt-4 text-2xl font-medium">Re-select original file</h2>
        <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
          <strong style={{ color: 'var(--chrome-text)' }}>{book.title}</strong> ({book.fileName})
          was not saved inside Folio for offline use. Select the same file from Files or iCloud
          Drive to resume — your progress, bookmarks, highlights, and notes are safely preserved
          and will re-attach automatically.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setMissingBook(null)}
            className="press-scale hover-subtle rounded-full px-4 py-2.5 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="press-scale inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--app-accent)' }}
          >
            <FolderOpen className="h-4 w-4" />
            <span>Choose from Files</span>
          </button>
        </div>

        <input
          ref={inputRef}
          type="file"
          onChange={(e) => void handleSelect(e)}
          className="sr-only"
          aria-label="Re-select book file"
        />
      </div>
    </div>
  );
}
