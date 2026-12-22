import { useEffect, useState } from 'react';
import { X, Check } from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';
import { useLibraryStore } from '../../store/useLibraryStore';
import { CLOTH_COVER_PALETTES } from '../../lib/themes';

export function EditBookModal() {
  const book = useUiStore((s) => s.editingBook);
  const setEditingBook = useUiStore((s) => s.setEditingBook);
  const updateBookMetadata = useLibraryStore((s) => s.updateBookMetadata);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [coverAccent, setCoverAccent] = useState(CLOTH_COVER_PALETTES[0]);

  useEffect(() => {
    if (!book) return;
    setTitle(book.title);
    setAuthor(book.author);
    setCoverAccent(book.coverAccent ?? CLOTH_COVER_PALETTES[0]);
  }, [book]);

  useEffect(() => {
    if (!book) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingBook(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [book, setEditingBook]);

  if (!book) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await updateBookMetadata(book.id, { title, author, coverAccent });
    setEditingBook(null);
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={() => setEditingBook(null)}
    >
      <form
        role="dialog"
        aria-label="Edit book metadata"
        onSubmit={(e) => void handleSave(e)}
        onClick={(e) => e.stopPropagation()}
        className="glass-chrome modal-enter w-full max-w-md rounded-[28px] p-6"
        style={{ color: 'var(--chrome-text)' }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-medium">Edit Edition Details</h2>
          <button
            type="button"
            onClick={() => setEditingBook(null)}
            className="press-scale hover-subtle rounded-full p-1.5"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold" style={{ color: 'var(--app-muted)' }}>
              Title
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              className="h-10 w-full rounded-xl px-3 text-sm outline-none"
              style={{
                backgroundColor: 'var(--app-surface)',
                border: '1px solid var(--app-border)',
                color: 'var(--chrome-text)',
              }}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold" style={{ color: 'var(--app-muted)' }}>
              Author
            </span>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="h-10 w-full rounded-xl px-3 text-sm outline-none"
              style={{
                backgroundColor: 'var(--app-surface)',
                border: '1px solid var(--app-border)',
                color: 'var(--chrome-text)',
              }}
            />
          </label>

          <div>
            <span className="mb-2 block text-[11px] font-semibold" style={{ color: 'var(--app-muted)' }}>
              Cloth cover tint
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {CLOTH_COVER_PALETTES.map((hex) => {
                const active = coverAccent.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setCoverAccent(hex)}
                    aria-label={`Select cover tint ${hex}`}
                    className="press-scale h-7 w-7 rounded-full"
                    style={{
                      backgroundColor: hex,
                      boxShadow: active
                        ? '0 0 0 2px var(--app-surface), 0 0 0 4px var(--app-accent)'
                        : '0 0 0 1px rgba(127,127,127,0.28)',
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditingBook(null)}
            className="press-scale hover-subtle rounded-full px-4 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="press-scale inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--app-accent)' }}
          >
            <Check className="h-3.5 w-3.5" /> Save Details
          </button>
        </div>
      </form>
    </div>
  );
}
