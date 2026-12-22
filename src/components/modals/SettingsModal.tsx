import { useEffect, useRef, useState } from 'react';
import {
  X,
  ShieldCheck,
  Database,
  Download,
  Upload,
  Sparkles,
  CheckCircle2,
  Smartphone,
  Trash2,
  History,
  CloudOff,
  RefreshCw,
} from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';
import { usePrefsStore } from '../../store/usePrefsStore';
import { useLibraryStore } from '../../store/useLibraryStore';
import { getStorageSummary } from '../../db/folioDb';
import { formatBytes } from '../../lib/formatters';
import {
  downloadBackupFile,
  exportBackupJson,
  importBackupPayload,
  parseBackupJson,
} from '../../lib/backup';

export function SettingsModal() {
  const open = useUiStore((s) => s.settingsOpen);
  const tab = useUiStore((s) => s.settingsTab);
  const closeSettings = useUiStore((s) => s.closeSettings);
  const openSettings = useUiStore((s) => s.openSettings);
  const pushToast = useUiStore((s) => s.pushToast);
  const installPromptEvent = useUiStore((s) => s.installPromptEvent);
  const setInstallPromptEvent = useUiStore((s) => s.setInstallPromptEvent);

  const ai = usePrefsStore((s) => s.ai);
  const updateAiSettings = usePrefsStore((s) => s.updateAiSettings);

  const removeAllOfflineCopies = useLibraryStore((s) => s.removeAllOfflineCopies);
  const eraseAllHistory = useLibraryStore((s) => s.eraseAllHistory);
  const reloadFromDb = useLibraryStore((s) => s.reloadFromDb);

  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getStorageSummary>> | null>(
    null,
  );
  const [confirmAction, setConfirmAction] = useState<'copies' | 'history' | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmAction(null);
    void getStorageSummary().then(setSummary);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSettings();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeSettings]);

  if (!open) return null;

  const handleExport = async () => {
    const json = await exportBackupJson();
    downloadBackupFile(json);
    pushToast('JSON backup exported', {
      description: 'Bookmarks, highlights, ink strokes, progress, and sessions saved.',
      tone: 'success',
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) {
      input.value = '';
      return;
    }
    try {
      const text = await file.text();
      const payload = parseBackupJson(text);
      const res = await importBackupPayload(payload);
      await reloadFromDb();
      const s = await getStorageSummary();
      setSummary(s);
      pushToast('Backup imported cleanly', {
        description: `Merged ${res.booksMerged} editions, ${res.progressMerged} progress points, and ${res.annotationsMerged} annotations.`,
        tone: 'success',
        durationMs: 5500,
      });
    } catch (err) {
      pushToast('Import failed', {
        description: err instanceof Error ? err.message : 'Invalid JSON backup file.',
        tone: 'error',
      });
    } finally {
      input.value = '';
    }
  };

  const handleInstallPwa = async () => {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    const res = await installPromptEvent.userChoice;
    if (res.outcome === 'accepted') {
      setInstallPromptEvent(null);
      pushToast('Installed Folio on Home Screen', { tone: 'success' });
    }
  };

  const handleResetAppCache = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } finally {
      window.location.reload();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm"
      onClick={closeSettings}
    >
      <div
        role="dialog"
        aria-label="Folio Settings, Privacy and Backup"
        onClick={(e) => e.stopPropagation()}
        className="glass-chrome modal-enter flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px]"
        style={{ color: 'var(--chrome-text)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div>
            <h2 className="font-display text-2xl font-medium tracking-[-0.02em]">
              Privacy, Storage & Tools
            </h2>
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Zero accounts · Zero analytics · Everything stays on this device
            </p>
          </div>
          <button
            type="button"
            onClick={closeSettings}
            className="press-scale hover-subtle flex h-9 w-9 items-center justify-center rounded-full"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4">
          <div
            className="grid grid-cols-4 gap-1 rounded-2xl p-1 text-[11px] font-semibold sm:text-xs"
            style={{ backgroundColor: 'rgba(127,127,127,0.1)' }}
          >
            {(
              [
                { id: 'privacy', label: 'Storage', Icon: ShieldCheck },
                { id: 'backup', label: 'Backup', Icon: Database },
                { id: 'ai', label: 'Optional AI', Icon: Sparkles },
                { id: 'checklist', label: 'iPad Check', Icon: Smartphone },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => openSettings(id)}
                  className="tab press-scale flex items-center justify-center gap-1.5 rounded-xl py-2"
                  style={{
                    backgroundColor: active ? 'var(--app-surface)' : 'transparent',
                    color: active ? 'var(--chrome-text)' : 'var(--app-muted)',
                    boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="scroll-contain flex-1 space-y-5 px-6 py-5 text-xs">
          {tab === 'privacy' && (
            <>
              <div
                className="rounded-2xl p-4"
                style={{
                  backgroundColor: 'var(--app-accent-soft)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className="mt-0.5 h-5 w-5 shrink-0"
                    style={{ color: 'var(--app-accent)' }}
                  />
                  <div>
                    <p className="font-semibold" style={{ color: 'var(--chrome-text)' }}>
                      Local-only architecture active
                    </p>
                    <p className="mt-1 leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                      Dependencies, fonts, and the PDF worker are bundled locally. Scripted EPUB
                      content is disabled, external book resources are blocked by default, and book
                      text is never written to analytics or server logs.
                    </p>
                  </div>
                </div>
              </div>

              {summary && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Offline copies', val: `${summary.savedCopiesCount}`, sub: formatBytes(summary.savedCopiesBytes) },
                    { label: 'Progress keys', val: `${summary.progressCount}`, sub: 'By file hash' },
                    { label: 'Notes & marks', val: `${summary.highlightsCount + summary.bookmarksCount}`, sub: `${summary.inkStrokesCount} ink strokes` },
                    { label: 'Browser usage', val: formatBytes(summary.usageBytes), sub: summary.quotaBytes ? `of ${formatBytes(summary.quotaBytes)}` : 'Estimated' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl p-3.5"
                      style={{
                        backgroundColor: 'var(--app-surface)',
                        border: '1px solid var(--app-border)',
                      }}
                    >
                      <p className="text-[10.5px]" style={{ color: 'var(--app-muted)' }}>
                        {item.label}
                      </p>
                      <p className="tabular-nums font-display mt-1 text-xl font-semibold">
                        {item.val}
                      </p>
                      <p className="text-[10.5px]" style={{ color: 'var(--app-muted)' }}>
                        {item.sub}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Separate controls to remove saved copies vs erase reading history */}
              <div className="space-y-2.5">
                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    border: '1px solid var(--app-border)',
                  }}
                >
                  <div>
                    <p className="font-semibold">Remove saved offline copies</p>
                    <p className="mt-0.5 text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      Frees storage by deleting cached book bytes. Keeps your progress, notes, and
                      highlights.
                    </p>
                  </div>
                  {confirmAction === 'copies' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await removeAllOfflineCopies();
                        setConfirmAction(null);
                        setSummary(await getStorageSummary());
                      }}
                      className="press-scale inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-3.5 py-2 text-[11px] font-semibold text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Confirm delete copies
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('copies')}
                      className="press-scale hover-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold"
                      style={{ border: '1px solid var(--app-border)' }}
                    >
                      <CloudOff className="h-3.5 w-3.5" /> Remove copies
                    </button>
                  )}
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    border: '1px solid var(--app-border)',
                  }}
                >
                  <div>
                    <p className="font-semibold">Erase reading history</p>
                    <p className="mt-0.5 text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      Deletes progress, bookmarks, highlights, ink strokes, sessions, and
                      flashcards. Offline book copies stay untouched.
                    </p>
                  </div>
                  {confirmAction === 'history' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await eraseAllHistory();
                        setConfirmAction(null);
                        setSummary(await getStorageSummary());
                      }}
                      className="press-scale inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-2 text-[11px] font-semibold text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Confirm erase history
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('history')}
                      className="press-scale hover-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400"
                      style={{ border: '1px solid var(--app-border)' }}
                    >
                      <History className="h-3.5 w-3.5" /> Erase history
                    </button>
                  )}
                </div>
              </div>

              {/* Update / Clear SW Cache + Build Version */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <div className="max-w-md">
                  <p className="font-semibold">Force update app cache</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    Clears the cached service worker and reloads the latest build. Your books,
                    notes, highlights, and progress in IndexedDB stay untouched.{' '}
                    <span className="tabular-nums font-semibold">Build: pdfjs-4.10-safari</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleResetAppCache()}
                  className="press-scale hover-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold"
                  style={{ border: '1px solid var(--app-border)' }}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh app
                </button>
              </div>

              {/* Home Screen Install Card */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <div className="max-w-md">
                  <p className="font-semibold">Add to iPad Home Screen</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    In Safari on iPad, tap Share → <strong>Add to Home Screen</strong> for a
                    standalone, offline-cached app experience with no browser bar.
                  </p>
                </div>
                {installPromptEvent && (
                  <button
                    type="button"
                    onClick={() => void handleInstallPwa()}
                    className="press-scale rounded-full px-4 py-2 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: 'var(--app-accent)' }}
                  >
                    Install App
                  </button>
                )}
              </div>
            </>
          )}

          {tab === 'backup' && (
            <div className="space-y-4">
              <p className="leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                Browser storage can occasionally be cleared or evicted by the operating system.
                Keep your original books in Files or iCloud Drive, and export a portable JSON
                backup for your notes, highlights, bookmarks, Apple Pencil strokes, progress, and
                custom themes.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void handleExport()}
                  className="press-scale flex flex-col items-start gap-2 rounded-2xl p-5 text-left"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    border: '1px solid var(--app-border)',
                  }}
                >
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: 'var(--app-accent-soft)',
                      color: 'var(--app-accent)',
                    }}
                  >
                    <Download className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold">Export JSON Backup</p>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    Downloads a human-readable snapshot of progress, annotations, ink marks, and
                    sessions.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="press-scale flex flex-col items-start gap-2 rounded-2xl p-5 text-left"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    border: '1px solid var(--app-border)',
                  }}
                >
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: 'rgba(127,127,127,0.12)',
                      color: 'var(--chrome-text)',
                    }}
                  >
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold">Import JSON Backup</p>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    Merges newer progress and annotations cleanly without removing existing offline
                    book copies.
                  </p>
                </button>
              </div>
              <input
                ref={importInputRef}
                type="file"
                onChange={(e) => void handleImportFile(e)}
                className="sr-only"
                aria-label="Import Folio JSON backup file"
              />
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <div
                className="flex items-center justify-between rounded-2xl p-4"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <div>
                  <p className="text-sm font-semibold">Enable Optional AI Companion</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    Off by default. Ordinary reading works completely without AI. Every request
                    shows the exact passage and asks consent before sending.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={ai.enabled}
                  onClick={() => updateAiSettings({ enabled: !ai.enabled })}
                  className="press-scale relative h-6 w-11 shrink-0 rounded-full transition-colors"
                  style={{
                    backgroundColor: ai.enabled ? 'var(--app-accent)' : 'rgba(127,127,127,0.28)',
                  }}
                >
                  <span
                    className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform"
                    style={{
                      left: '2px',
                      transform: ai.enabled ? 'translateX(20px)' : 'translateX(0)',
                    }}
                  />
                </button>
              </div>

              <div className="space-y-3">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold">
                    Endpoint URL (Private Qwen / Ollama / OpenAI-compatible)
                  </span>
                  <input
                    type="url"
                    value={ai.endpoint}
                    onChange={(e) => updateAiSettings({ endpoint: e.target.value })}
                    placeholder="http://ubuntu-laptop.local:11434/v1/chat/completions"
                    autoCapitalize="none"
                    autoCorrect="off"
                    className="h-10 w-full rounded-xl px-3 text-[16px] outline-none sm:text-xs"
                    style={{
                      backgroundColor: 'var(--app-surface)',
                      border: '1px solid var(--app-border)',
                      color: 'var(--chrome-text)',
                    }}
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold">Model Name</span>
                    <input
                      type="text"
                      value={ai.model}
                      onChange={(e) => updateAiSettings({ model: e.target.value })}
                      placeholder="qwen2.5:7b"
                      className="h-10 w-full rounded-xl px-3 text-[16px] outline-none sm:text-xs"
                      style={{
                        backgroundColor: 'var(--app-surface)',
                        border: '1px solid var(--app-border)',
                        color: 'var(--chrome-text)',
                      }}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold">
                      Optional API Key (local only)
                    </span>
                    <input
                      type="password"
                      value={ai.apiKey}
                      onChange={(e) => updateAiSettings({ apiKey: e.target.value })}
                      placeholder="Not required for local Ollama"
                      className="h-10 w-full rounded-xl px-3 text-[16px] outline-none sm:text-xs"
                      style={{
                        backgroundColor: 'var(--app-surface)',
                        border: '1px solid var(--app-border)',
                        color: 'var(--chrome-text)',
                      }}
                    />
                  </label>
                </div>

                <p
                  className="rounded-xl p-3 text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: 'rgba(127,127,127,0.08)',
                    color: 'var(--app-muted)',
                  }}
                >
                  Tip for private Qwen on Ubuntu: run Ollama with{' '}
                  <code className="font-mono">OLLAMA_ORIGINS=*</code> on your trusted LAN so Safari
                  on iPad can reach your laptop directly without cloud fees. Note: HTTPS sites may
                  require a local HTTPS tunnel (e.g. Tailscale Serve) to avoid mixed-content blocks.
                </p>
              </div>
            </div>
          )}

          {tab === 'checklist' && (
            <div className="space-y-4">
              <div
                className="rounded-2xl p-4"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <p className="mb-2.5 font-semibold">Implemented Feature Phases</p>
                <ul className="space-y-2 text-[11.5px]">
                  {[
                    'Phase 1 — PDF.js viewer with night mode, Original colours switch, fit/zoom, swipe & scroll, automatic resume',
                    'Phase 1 — Hardened EPUB reader (scripts disabled, external resources blocked) + safe plain-text TXT reader',
                    'Phase 1 — Home Screen PWA manifest, bundled fonts & PDF worker, Keep offline copy & graceful errors',
                    'Phase 2 — Bookshelf with covers, bookmarks, full-text search, colored highlights, notes & JSON backup',
                    'Phase 2 — Custom theme color pickers with WCAG contrast preview, reading stats, streaks & ETA',
                    'Phase 2 — Apple Pencil / Pointer ink annotations stored relative to PDF page dimensions',
                    'Phase 3 — Consent-first AI explain/summary/quiz/flashcards + offline cross-book Idea Graph',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--app-accent)' }}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className="rounded-2xl p-4"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  border: '1px solid var(--app-border)',
                }}
              >
                <p className="mb-2.5 font-semibold">Release Checks to Verify on Physical iPad</p>
                <div className="space-y-2.5 text-[11.5px]">
                  <div>
                    <p className="font-semibold">Reopen and rotate</p>
                    <p style={{ color: 'var(--app-muted)' }}>
                      Confirm the same passage returns after closing, rotating portrait↔landscape,
                      or resizing text in PDF, EPUB, and TXT.
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold">Airplane mode</p>
                    <p style={{ color: 'var(--app-muted)' }}>
                      Save a copy with Keep offline, enable Airplane mode, and relaunch from Home
                      Screen. Missing copies prompt you to re-select from Files.
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold">Privacy and visuals</p>
                    <p style={{ color: 'var(--app-muted)' }}>
                      Verify zero book data leaves the browser, and test Original colours on Page 6
                      of the sample PDF monograph.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
