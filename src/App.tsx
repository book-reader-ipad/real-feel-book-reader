import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { useLibraryStore } from './store/useLibraryStore';
import { useUiStore, type BeforeInstallPromptEvent } from './store/useUiStore';
import { TopNav } from './components/library/TopNav';
import { ContinueHero } from './components/library/ContinueHero';
import { Bookshelf } from './components/library/Bookshelf';
import { DropOverlay } from './components/library/DropOverlay';
import { ToastViewport } from './components/ui/ToastViewport';

// Lazy-load secondary views, reader shell, and modals so initial paint stays ultra-fast
const ReaderShell = lazy(() =>
  import('./components/reader/ReaderShell').then((m) => ({ default: m.ReaderShell })),
);
const InsightsView = lazy(() =>
  import('./components/views/InsightsView').then((m) => ({ default: m.InsightsView })),
);
const IdeaGraphView = lazy(() =>
  import('./components/views/IdeaGraphView').then((m) => ({ default: m.IdeaGraphView })),
);
const SettingsModal = lazy(() =>
  import('./components/modals/SettingsModal').then((m) => ({ default: m.SettingsModal })),
);
const AiConsentModal = lazy(() =>
  import('./components/modals/AiConsentModal').then((m) => ({ default: m.AiConsentModal })),
);
const MissingCopyModal = lazy(() =>
  import('./components/modals/MissingCopyModal').then((m) => ({ default: m.MissingCopyModal })),
);
const NoteEditorModal = lazy(() =>
  import('./components/modals/NoteEditorModal').then((m) => ({ default: m.NoteEditorModal })),
);
const EditBookModal = lazy(() =>
  import('./components/modals/EditBookModal').then((m) => ({ default: m.EditBookModal })),
);

function ViewFallback() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--app-accent)' }} />
    </div>
  );
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);

  const hydrate = useLibraryStore((s) => s.hydrate);
  const books = useLibraryStore((s) => s.books);
  const progressMap = useLibraryStore((s) => s.progressMap);
  const highlights = useLibraryStore((s) => s.highlights);
  const sessions = useLibraryStore((s) => s.sessions);
  const flashcards = useLibraryStore((s) => s.flashcards);
  const openFile = useLibraryStore((s) => s.openFile);
  const openExistingBook = useLibraryStore((s) => s.openExistingBook);
  const toggleKeepOffline = useLibraryStore((s) => s.toggleKeepOffline);
  const eraseBookHistory = useLibraryStore((s) => s.eraseBookHistory);
  const removeBookFromLibrary = useLibraryStore((s) => s.removeBookFromLibrary);
  const deleteFlashcard = useLibraryStore((s) => s.deleteFlashcard);

  const activeView = useUiStore((s) => s.activeView);
  const readerOpen = useUiStore((s) => s.readerOpen);
  const dragActive = useUiStore((s) => s.dragActive);
  const settingsOpen = useUiStore((s) => s.settingsOpen);
  const aiModalPayload = useUiStore((s) => s.aiModalPayload);
  const missingBook = useUiStore((s) => s.missingBook);
  const editingHighlight = useUiStore((s) => s.editingHighlight);
  const editingBook = useUiStore((s) => s.editingBook);
  const setEditingBook = useUiStore((s) => s.setEditingBook);
  const setDragActive = useUiStore((s) => s.setDragActive);
  const setInstallPromptEvent = useUiStore((s) => s.setInstallPromptEvent);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Capture PWA install prompt (Chrome/Edge/Android)
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, [setInstallPromptEvent]);

  // Global drag-and-drop file handler (PDF / EPUB / TXT)
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      dragDepthRef.current++;
      setDragActive(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setDragActive(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setDragActive(false);
      const file = e.dataTransfer.files[0];
      if (file) void openFile(file);
    };
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [openFile, setDragActive]);

  // Estimate personal reading pace from recorded sessions
  const { userWpm, userPph } = useMemo(() => {
    const validWordSessions = sessions.filter(
      (s) => (s.wordsEstimated ?? 0) > 20 && s.durationSec >= 20,
    );
    const totalWords = validWordSessions.reduce((sum, s) => sum + (s.wordsEstimated ?? 0), 0);
    const totalWordMins = validWordSessions.reduce((sum, s) => sum + s.durationSec / 60, 0);
    const wpm =
      totalWordMins >= 2
        ? Math.max(100, Math.min(600, Math.round(totalWords / totalWordMins)))
        : 230;

    const validPageSessions = sessions.filter(
      (s) => (s.pagesAdvanced ?? 0) >= 1 && s.durationSec >= 20,
    );
    const totalPages = validPageSessions.reduce((sum, s) => sum + (s.pagesAdvanced ?? 0), 0);
    const totalPageHrs = validPageSessions.reduce((sum, s) => sum + s.durationSec / 3600, 0);
    const pph =
      totalPageHrs >= 0.05
        ? Math.max(8, Math.min(120, Math.round(totalPages / totalPageHrs)))
        : 32;

    return { userWpm: wpm, userPph: pph };
  }, [sessions]);

  const featuredBook = books[0] ?? null;

  const triggerFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    try {
      if (file) await openFile(file);
    } finally {
      // Clear value AFTER reading completes so iPadOS Safari Files/iCloud Drive keeps the File handle valid
      input.value = '';
    }
  };

  return (
    <div
      className="min-h-[100dvh]"
      style={{ backgroundColor: 'var(--app-bg)', color: 'var(--chrome-text)' }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.epub,.txt,application/pdf,application/epub+zip,text/plain"
        onChange={(e) => void handleFileChange(e)}
        className="sr-only"
      />

      {!readerOpen && (
        <>
          <TopNav onOpenFilePicker={triggerFilePicker} />

          {activeView === 'library' && (
            <main>
              <ContinueHero
                featuredBook={featuredBook}
                progress={featuredBook ? progressMap[featuredBook.id] : undefined}
                userWpm={userWpm}
                userPph={userPph}
                onResume={(b) => void openExistingBook(b)}
                onToggleOffline={(id) => void toggleKeepOffline(id)}
                onOpenFilePicker={triggerFilePicker}
              />
              <Bookshelf
                books={books}
                progressMap={progressMap}
                highlights={highlights}
                onOpenBook={(b) => void openExistingBook(b)}
                onEditBook={(b) => setEditingBook(b)}
                onToggleOffline={(id) => void toggleKeepOffline(id)}
                onEraseHistory={(id) => void eraseBookHistory(id)}
                onRemoveBook={(id) => void removeBookFromLibrary(id)}
                onOpenFilePicker={triggerFilePicker}
              />
            </main>
          )}

          {activeView === 'insights' && (
            <Suspense fallback={<ViewFallback />}>
              <InsightsView
                books={books}
                progressMap={progressMap}
                sessions={sessions}
                userWpm={userWpm}
                userPph={userPph}
                onOpenBook={(b) => void openExistingBook(b)}
              />
            </Suspense>
          )}

          {activeView === 'ideas' && (
            <Suspense fallback={<ViewFallback />}>
              <IdeaGraphView
                books={books}
                highlights={highlights}
                flashcards={flashcards}
                onOpenBook={(b) => void openExistingBook(b)}
                onDeleteFlashcard={(id) => void deleteFlashcard(id)}
              />
            </Suspense>
          )}
        </>
      )}

      {readerOpen && (
        <Suspense fallback={<ViewFallback />}>
          <ReaderShell userWpm={userWpm} userPph={userPph} />
        </Suspense>
      )}

      <DropOverlay visible={dragActive} />

      <Suspense fallback={null}>
        {settingsOpen && <SettingsModal />}
        {aiModalPayload && <AiConsentModal />}
        {missingBook && <MissingCopyModal />}
        {editingHighlight && <NoteEditorModal />}
        {editingBook && <EditBookModal />}
      </Suspense>

      <ToastViewport />
    </div>
  );
}
