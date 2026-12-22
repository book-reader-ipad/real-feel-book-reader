import { useEffect, useState } from 'react';
import { X, Sparkles, ShieldAlert, Loader2, Check, Layers, Settings } from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';
import { usePrefsStore } from '../../store/usePrefsStore';
import { useLibraryStore } from '../../store/useLibraryStore';
import { runConsentedAiRequest } from '../../lib/aiClient';
import type { AiTaskMode } from '../../types';

const MODES: Array<{ id: AiTaskMode; label: string }> = [
  { id: 'explain', label: 'Explain' },
  { id: 'first-principles', label: 'First principles' },
  { id: 'vocabulary', label: 'Vocabulary' },
  { id: 'summary', label: 'Summary' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'flashcards', label: 'Flashcards' },
];

export function AiConsentModal() {
  const payload = useUiStore((s) => s.aiModalPayload);
  const closeAiModal = useUiStore((s) => s.closeAiModal);
  const openSettings = useUiStore((s) => s.openSettings);
  const pushToast = useUiStore((s) => s.pushToast);

  const ai = usePrefsStore((s) => s.ai);
  const addFlashcards = useLibraryStore((s) => s.addFlashcards);

  const [mode, setMode] = useState<AiTaskMode>('explain');
  const [consented, setConsented] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resultText, setResultText] = useState<string | null>(null);
  const [generatedCards, setGeneratedCards] = useState<
    Array<{ question: string; answer: string }>
  >([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!payload) return;
    setMode(payload.mode);
    setConsented(false);
    setResultText(null);
    setGeneratedCards([]);
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAiModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [payload, closeAiModal]);

  if (!payload) return null;

  const handleSend = async () => {
    if (!consented) return;
    setLoading(true);
    setError(null);
    setResultText(null);
    setGeneratedCards([]);
    try {
      const res = await runConsentedAiRequest(ai, mode, payload.selection, payload.bookTitle);
      setResultText(res.text);
      if (res.flashcards && res.flashcards.length > 0) {
        setGeneratedCards(res.flashcards);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveFlashcards = async () => {
    if (generatedCards.length === 0) return;
    await addFlashcards(
      generatedCards.map((c) => ({
        bookId: payload.bookId,
        question: c.question,
        answer: c.answer,
        sourceQuote: payload.selection,
        sourcePercent: payload.sourcePercent,
        pdfPage: payload.pdfPage,
        epubCfi: payload.epubCfi,
        txtCharOffset: payload.txtCharOffset,
      })),
    );
    pushToast(`Saved ${generatedCards.length} flashcards`, {
      description: 'Find them inside the Ideas tab, linked back to this passage.',
      tone: 'success',
    });
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={closeAiModal}
    >
      <div
        role="dialog"
        aria-label="Consent-gated AI passage companion"
        onClick={(e) => e.stopPropagation()}
        className="glass-chrome modal-enter flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-[28px]"
        style={{ color: 'var(--chrome-text)' }}
      >
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" style={{ color: 'var(--app-accent)' }} />
            <h2 className="font-display text-xl font-medium">Explain Selection (Optional)</h2>
          </div>
          <button
            type="button"
            onClick={closeAiModal}
            className="press-scale hover-subtle flex h-8 w-8 items-center justify-center rounded-full"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="scroll-contain flex-1 space-y-4 px-6 py-5 text-xs">
          {/* Task Mode Pills */}
          <div className="flex flex-wrap gap-1.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setResultText(null);
                  setGeneratedCards([]);
                }}
                className="chip press-scale rounded-full px-3 py-1.5 text-[11px] font-semibold"
                style={{
                  backgroundColor:
                    mode === m.id ? 'var(--app-accent)' : 'rgba(127,127,127,0.1)',
                  color: mode === m.id ? '#FFFFFF' : 'var(--chrome-text)',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Exact Text Preview (Transparency Gate!) */}
          <div>
            <p
              className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em]"
              style={{ color: 'var(--app-muted)' }}
            >
              Exact passage that would be shared ({payload.selection.length} chars)
            </p>
            <blockquote
              className="font-display max-h-36 overflow-y-auto rounded-2xl p-3.5 text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--app-surface)',
                border: '1px solid var(--app-border)',
              }}
            >
              “{payload.selection}”
            </blockquote>
          </div>

          {/* Destination disclosure */}
          <div
            className="flex items-start gap-2.5 rounded-2xl p-3.5"
            style={{
              backgroundColor: 'rgba(217, 119, 6, 0.1)',
              border: '1px solid rgba(217, 119, 6, 0.25)',
            }}
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {ai.enabled ? 'Destination endpoint:' : 'Optional AI is currently off'}
              </p>
              <p className="mt-0.5 break-all text-[11px]" style={{ color: 'var(--app-muted)' }}>
                {ai.enabled
                  ? `${ai.endpoint} · model ${ai.model}`
                  : 'No data has been sent. Enable your private local Qwen/Ollama or custom endpoint in Settings first.'}
              </p>
              {!ai.enabled && (
                <button
                  type="button"
                  onClick={() => {
                    closeAiModal();
                    openSettings('ai');
                  }}
                  className="mt-2 inline-flex items-center gap-1 font-semibold underline"
                  style={{ color: 'var(--app-accent)' }}
                >
                  <Settings className="h-3 w-3" /> Open AI Settings
                </button>
              )}
            </div>
          </div>

          {ai.enabled && (
            <label className="flex cursor-pointer items-start gap-2.5 text-xs">
              <input
                type="checkbox"
                checked={consented}
                onChange={(e) => setConsented(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#155B51]"
              />
              <span className="leading-relaxed">
                I consent to sending the exact passage shown above (and book title) to{' '}
                <strong>{ai.endpoint}</strong>.
              </span>
            </label>
          )}

          {error && (
            <div className="rounded-2xl bg-rose-500/12 p-3 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2 py-4" style={{ color: 'var(--app-muted)' }}>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Waiting for response from configured model…</span>
            </div>
          )}

          {resultText && (
            <div
              className="rounded-2xl p-4 text-[13px] leading-relaxed whitespace-pre-wrap"
              style={{
                backgroundColor: 'var(--app-surface)',
                border: '1px solid var(--app-border)',
              }}
            >
              {resultText}
              <p className="mt-3 text-[10.5px]" style={{ color: 'var(--app-muted)' }}>
                Source: {payload.bookTitle} · {Math.round(payload.sourcePercent)}%
              </p>
            </div>
          )}

          {generatedCards.length > 0 && (
            <button
              type="button"
              onClick={() => void handleSaveFlashcards()}
              className="press-scale inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--app-accent)' }}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Save {generatedCards.length} Flashcards to Ideas</span>
            </button>
          )}
        </div>

        <div
          className="flex items-center justify-end gap-2 border-t px-6 py-3.5"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <button
            type="button"
            onClick={closeAiModal}
            className="press-scale hover-subtle rounded-full px-4 py-2 text-xs font-semibold"
          >
            Close
          </button>
          {ai.enabled && (
            <button
              type="button"
              disabled={!consented || loading}
              onClick={() => void handleSend()}
              className="press-scale inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
              style={{ backgroundColor: 'var(--app-accent)' }}
            >
              <Check className="h-3.5 w-3.5" />
              <span>Send this exact passage</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
