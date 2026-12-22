import { StickyNote, Copy, Sparkles, X } from 'lucide-react';
import type { HighlightColor } from '../../types';
import { HIGHLIGHT_COLORS } from '../../lib/themes';

interface SelectionPopoverProps {
  x: number;
  y: number;
  text: string;
  onHighlight: (color: HighlightColor) => void;
  onAddNote: (color: HighlightColor) => void;
  onCopy: () => void;
  onExplain: () => void;
  onDismiss: () => void;
}

const COLOR_ORDER: HighlightColor[] = ['amber', 'sage', 'sky', 'rose', 'lavender'];

export function SelectionPopover({
  x,
  y,
  onHighlight,
  onAddNote,
  onCopy,
  onExplain,
  onDismiss,
}: SelectionPopoverProps) {
  const clampedX = Math.min(window.innerWidth - 165, Math.max(165, x));
  const clampedY = Math.max(76, y - 12);

  return (
    <div
      className="popover-enter fixed z-50 flex items-center gap-1 rounded-full px-2.5 py-1.5 text-white shadow-2xl"
      style={{
        left: clampedX,
        top: clampedY,
        transform: 'translate(-50%, -100%)',
        backgroundColor: 'rgba(24, 24, 27, 0.94)',
        backdropFilter: 'blur(18px)',
        border: '1px solid rgba(255, 255, 255, 0.14)',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* 5 Editorial Highlight Dots */}
      <div className="flex items-center gap-1 pr-1.5">
        {COLOR_ORDER.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onHighlight(c)}
            aria-label={`Highlight in ${HIGHLIGHT_COLORS[c].name}`}
            title={`Highlight ${HIGHLIGHT_COLORS[c].name}`}
            className="press-scale h-5 w-5 rounded-full ring-1 ring-white/25 transition-transform"
            style={{ backgroundColor: HIGHLIGHT_COLORS[c].swatch }}
          />
        ))}
      </div>

      <span className="h-4 w-px bg-white/15" />

      <button
        type="button"
        onClick={() => onAddNote('amber')}
        className="press-scale flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-medium hover:bg-white/10"
        title="Highlight with note"
      >
        <StickyNote className="h-3.5 w-3.5" />
        <span>Note</span>
      </button>

      <button
        type="button"
        onClick={onCopy}
        className="press-scale flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/10"
        aria-label="Copy selection"
        title="Copy"
      >
        <Copy className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={onExplain}
        className="press-scale flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-medium text-teal-300 hover:bg-white/10"
        title="Explain passage (shows exact text & asks consent first)"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>Explain</span>
      </button>

      <button
        type="button"
        onClick={onDismiss}
        className="press-scale flex h-6 w-6 items-center justify-center rounded-full text-white/60 hover:bg-white/10"
        aria-label="Dismiss selection toolbar"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
