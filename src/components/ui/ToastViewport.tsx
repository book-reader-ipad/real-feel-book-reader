import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';

export function ToastViewport() {
  const toasts = useUiStore((s) => s.toasts);
  const dismissToast = useUiStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex flex-col items-center gap-2 px-4 safe-bottom"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((t) => {
        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'warning'
              ? AlertTriangle
              : t.tone === 'error'
                ? XCircle
                : Info;
        const iconColor =
          t.tone === 'success'
            ? '#2E9E75'
            : t.tone === 'warning'
              ? '#D97706'
              : t.tone === 'error'
                ? '#DC2626'
                : 'var(--app-accent)';

        return (
          <div
            key={t.id}
            role="status"
            className="glass-chrome popover-enter pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-sm"
            style={{ color: 'var(--chrome-text)' }}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: iconColor }} />
            <div className="min-w-0 flex-1">
              <p className="font-medium leading-snug">{t.message}</p>
              {t.description && (
                <p
                  className="mt-0.5 text-xs leading-relaxed"
                  style={{ color: 'var(--app-muted)' }}
                >
                  {t.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="press-scale hover-subtle -mr-1 -mt-0.5 rounded-full p-1"
              style={{ color: 'var(--app-muted)' }}
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
