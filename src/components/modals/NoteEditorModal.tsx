import { useEffect, useState } from 'react';
import { X, Check } from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';
import { useLibraryStore } from '../../store/useLibraryStore';
import { HIGHLIGHT_COLORS } from '../../lib/themes';
import type { HighlightColor } from '../../types';

const COLORS: HighlightColor[] = ['amber', 'sage', 'sky', 'rose', 'lavender'];

export function NoteEditorModal() {
  const hl = useUiStore((s) => s.editingHighlight);
  const setEditingHighlight = useUiStore((s) => s.setEditingHighlight);
  const updateHighlight = useLibraryStore((s) => s.updateHighlight);
  const pushToast = useUiStore((s) => s.pushToast);

  const [note, setNote] = useState('');
  const [color, setColor] = useState<HighlightColor>('amber');
  const [tagsRaw, setTagsRaw] = useState('');

  useEffect(() => {
    if (!hl) return;
    setNote(hl.note ?? '');
    setColor(hl.color);
    setTagsRaw((hl.tags ?? []).join(', '));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingHighlight(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hl, setEditingHighlight]);

  if (!hl) return null;

  const handleSave = async () => {
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    await updateHighlight(hl.id, { note: note.trim(), color, tags });
    setEditingHighlight(null);
    pushToast('Note saved', { tone: 'success', durationMs: 1800 });
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={() => setEditingHighlight(null)}
    >
      <div
        role="dialog"
        aria-label="Edit highlight note"
        onClick={(e) => e.stopPropagation()}
        className="glass-chrome modal-enter w-full max-w-md rounded-[28px] p-6"
        style={{ color: 'var(--chrome-text)' }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-medium">Margin Note</h2>
          <button
            type="button"
            onClick={() => setEditingHighlight(null)}
            className="press-scale hover-subtle rounded-full p-1.5"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <blockquote
          className="font-display mt-3 max-h-28 overflow-y-auto rounded-2xl p-3 text-sm leading-relaxed"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
            borderLeft: `3.5px solid ${HIGHLIGHT_COLORS[color].swatch}`,
          }}
        >
          “{hl.quote}”
        </blockquote>

        <div className="mt-4 flex items-center gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={HIGHLIGHT_COLORS[c].name}
              className="press-scale h-6 w-6 rounded-full"
              style={{
                backgroundColor: HIGHLIGHT_COLORS[c].swatch,
                boxShadow:
                  color === c
                    ? '0 0 0 2px var(--app-surface), 0 0 0 3.5px var(--chrome-text)'
                    : 'none',
              }}
            />
          ))}
        </div>

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Write why this passage mattered to you…"
          rows={4}
          autoFocus
          className="mt-4 w-full rounded-2xl p-3 text-[16px] leading-relaxed outline-none sm:text-sm"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
            color: 'var(--chrome-text)',
          }}
        />

        <input
          type="text"
          value={tagsRaw}
          onChange={(e) => setTagsRaw(e.target.value)}
          placeholder="Tags (comma-separated, links Idea Graph)"
          className="mt-2.5 h-10 w-full rounded-xl px-3 text-[16px] outline-none sm:text-xs"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
            color: 'var(--chrome-text)',
          }}
        />

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditingHighlight(null)}
            className="press-scale hover-subtle rounded-full px-4 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="press-scale inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--app-accent)' }}
          >
            <Check className="h-3.5 w-3.5" /> Save Note
          </button>
        </div>
      </div>
    </div>
  );
}
