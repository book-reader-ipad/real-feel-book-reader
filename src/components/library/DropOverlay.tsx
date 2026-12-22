import { Upload } from 'lucide-react';

export function DropOverlay({ visible }: { visible: boolean }) {
  if (!visible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[110] flex items-center justify-center p-6 backdrop-blur-md"
      style={{
        backgroundColor: 'rgba(21, 91, 81, 0.14)',
        animation: 'folioFadeIn 160ms var(--ease-out) both',
      }}
    >
      <div
        className="glass-chrome flex max-w-md flex-col items-center rounded-3xl px-10 py-12 text-center"
        style={{
          border: '2px dashed var(--app-accent)',
          color: 'var(--chrome-text)',
        }}
      >
        <div
          className="flex h-16 w-16 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-accent)' }}
        >
          <Upload className="h-7 w-7" />
        </div>
        <h2 className="font-display mt-5 text-2xl font-medium">Drop to open privately</h2>
        <p className="mt-2 text-sm" style={{ color: 'var(--app-muted)' }}>
          PDF, EPUB, or TXT — processed locally in memory with zero upload.
        </p>
      </div>
    </div>
  );
}
