import { PenTool, Highlighter, Eraser, Undo2, Redo2, Trash2, X } from 'lucide-react';
import type { InkTool } from '../../types';
import { HIGHLIGHTER_SWATCHES, INK_SWATCHES } from '../../lib/themes';

interface PdfInkToolbarProps {
  tool: InkTool;
  color: string;
  strokeWidth: number;
  canUndo: boolean;
  canRedo: boolean;
  onToolChange: (t: InkTool) => void;
  onColorChange: (c: string) => void;
  onWidthChange: (w: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearPage: () => void;
  onDone: () => void;
}

export function PdfInkToolbar({
  tool,
  color,
  strokeWidth,
  canUndo,
  canRedo,
  onToolChange,
  onColorChange,
  onWidthChange,
  onUndo,
  onRedo,
  onClearPage,
  onDone,
}: PdfInkToolbarProps) {
  const swatches = tool === 'highlighter' ? HIGHLIGHTER_SWATCHES : INK_SWATCHES;
  const widths = tool === 'highlighter' ? [18, 28, 38] : [2.2, 3.6, 5.5];

  return (
    <div
      className="glass-chrome popover-enter fixed bottom-24 left-1/2 z-50 flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs shadow-xl"
      style={{ color: 'var(--chrome-text)' }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Tools */}
      <div className="flex items-center gap-1">
        {(
          [
            { id: 'pen', label: 'Pen', Icon: PenTool },
            { id: 'highlighter', label: 'Highlighter', Icon: Highlighter },
            { id: 'eraser', label: 'Eraser', Icon: Eraser },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = tool === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onToolChange(id)}
              title={label}
              aria-label={label}
              className="press-scale flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: active ? 'var(--app-accent)' : 'transparent',
                color: active ? '#FFFFFF' : 'var(--chrome-text)',
              }}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>

      {tool !== 'eraser' && (
        <>
          <span className="h-5 w-px" style={{ backgroundColor: 'var(--app-border)' }} />
          {/* Colors */}
          <div className="flex items-center gap-1.5 px-1">
            {swatches.map((s) => {
              const active = color.toLowerCase() === s.value.toLowerCase();
              return (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => onColorChange(s.value)}
                  aria-label={s.label}
                  title={s.label}
                  className="press-scale h-5 w-5 rounded-full"
                  style={{
                    backgroundColor: s.value,
                    boxShadow: active
                      ? '0 0 0 2px var(--app-surface), 0 0 0 3.5px var(--app-accent)'
                      : '0 0 0 1px rgba(127,127,127,0.3)',
                  }}
                />
              );
            })}
          </div>

          <span className="h-5 w-px" style={{ backgroundColor: 'var(--app-border)' }} />
          {/* Stroke widths */}
          <div className="flex items-center gap-1 px-0.5">
            {widths.map((w, idx) => {
              const active = Math.abs(strokeWidth - w) < 0.6;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => onWidthChange(w)}
                  aria-label={`Stroke width ${idx + 1}`}
                  className="press-scale flex h-7 w-7 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: active ? 'var(--app-accent-soft)' : 'transparent',
                  }}
                >
                  <span
                    className="rounded-full"
                    style={{
                      width: idx === 0 ? 5 : idx === 1 ? 8 : 11,
                      height: idx === 0 ? 5 : idx === 1 ? 8 : 11,
                      backgroundColor: active ? 'var(--app-accent)' : 'var(--chrome-text)',
                    }}
                  />
                </button>
              );
            })}
          </div>
        </>
      )}

      <span className="h-5 w-px" style={{ backgroundColor: 'var(--app-border)' }} />

      {/* Undo / Redo / Clear */}
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Undo stroke"
        title="Undo"
        className="press-scale hover-subtle flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-30"
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label="Redo stroke"
        title="Redo"
        className="press-scale hover-subtle flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-30"
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onClearPage}
        aria-label="Clear ink on this page"
        title="Clear page ink"
        className="press-scale hover-subtle flex h-8 w-8 items-center justify-center rounded-full text-rose-500"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={onDone}
        className="press-scale ml-0.5 flex h-8 items-center gap-1 rounded-full px-3 text-[11px] font-semibold text-white"
        style={{ backgroundColor: 'var(--app-accent)' }}
      >
        <X className="h-3 w-3" />
        <span>Done</span>
      </button>
    </div>
  );
}
