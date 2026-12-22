import { create } from 'zustand';
import { db, isQuotaError } from '../db/folioDb';
import type {
  BookRecord,
  BookmarkRecord,
  FlashcardRecord,
  HighlightColor,
  HighlightRecord,
  InkPoint,
  InkStrokeRecord,
  ReadingProgressRecord,
  ReadingSessionRecord,
} from '../types';
import { parseImportedBook, BookImportError } from '../lib/fileImport';
import { getInitialSampleRecords, loadSampleFile, SAMPLE_SPECS } from '../lib/sampleBooks';
import { uid } from '../lib/hash';
import { usePrefsStore } from './usePrefsStore';
import { useUiStore } from './useUiStore';

interface LibraryState {
  hydrated: boolean;
  books: BookRecord[];
  progressMap: Record<string, ReadingProgressRecord>;
  bookmarks: BookmarkRecord[];
  highlights: HighlightRecord[];
  inkStrokes: InkStrokeRecord[];
  sessions: ReadingSessionRecord[];
  flashcards: FlashcardRecord[];

  // Currently open book in memory (released on close if not saved offline)
  activeBookId: string | null;
  activeBuffer: ArrayBuffer | null;
  activeFileName: string | null;
  memoryOnlyWarning: string | null;

  hydrate: () => Promise<void>;
  openFile: (file: File, options?: { keepOfflineDefault?: boolean; expectedBookId?: string }) => Promise<boolean>;
  openExistingBook: (book: BookRecord) => Promise<void>;
  closeActiveBook: () => void;

  // Offline copy & privacy controls (explicitly separate!)
  toggleKeepOffline: (bookId: string) => Promise<void>;
  removeOfflineCopy: (bookId: string) => Promise<void>;
  removeAllOfflineCopies: () => Promise<void>;
  eraseBookHistory: (bookId: string, options?: { silent?: boolean }) => Promise<void>;
  eraseAllHistory: () => Promise<void>;
  removeBookFromLibrary: (bookId: string) => Promise<void>;
  updateBookMetadata: (
    bookId: string,
    patch: { title: string; author: string; coverAccent?: string },
  ) => Promise<void>;
  restorePageInk: (strokes: InkStrokeRecord[]) => Promise<void>;

  // Progress
  saveProgress: (record: ReadingProgressRecord) => Promise<void>;

  // Bookmarks
  addBookmark: (bm: Omit<BookmarkRecord, 'id' | 'createdAt'>) => Promise<BookmarkRecord>;
  deleteBookmark: (id: string) => Promise<void>;

  // Highlights & Notes
  addHighlight: (
    hl: Omit<HighlightRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ) => Promise<HighlightRecord>;
  updateHighlight: (
    id: string,
    patch: { note?: string; color?: HighlightColor; tags?: string[] },
  ) => Promise<void>;
  deleteHighlight: (id: string) => Promise<void>;

  // Apple Pencil / Ink Strokes (normalized 0..1 coords)
  addInkStroke: (stroke: {
    bookId: string;
    pdfPage: number;
    tool: 'pen' | 'highlighter';
    color: string;
    width: number;
    points: InkPoint[];
  }) => Promise<InkStrokeRecord>;
  deleteInkStroke: (id: string) => Promise<void>;
  clearPageInk: (bookId: string, pdfPage: number) => Promise<void>;
  restoreInkStroke: (stroke: InkStrokeRecord) => Promise<void>;

  // Reading sessions
  recordSession: (session: Omit<ReadingSessionRecord, 'id'>) => Promise<void>;

  // Flashcards (Phase 3)
  addFlashcards: (cards: Array<Omit<FlashcardRecord, 'id' | 'createdAt'>>) => Promise<void>;
  deleteFlashcard: (id: string) => Promise<void>;

  // Reload all tables from Dexie (e.g. after JSON import)
  reloadFromDb: () => Promise<void>;
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  hydrated: false,
  books: [],
  progressMap: {},
  bookmarks: [],
  highlights: [],
  inkStrokes: [],
  sessions: [],
  flashcards: [],
  activeBookId: null,
  activeBuffer: null,
  activeFileName: null,
  memoryOnlyWarning: null,

  reloadFromDb: async () => {
    const [books, progressList, bookmarks, highlights, inkStrokes, sessions, flashcards, blobs] =
      await Promise.all([
        db.books.orderBy('lastOpenedAt').reverse().toArray(),
        db.progress.toArray(),
        db.bookmarks.orderBy('createdAt').reverse().toArray(),
        db.highlights.orderBy('createdAt').reverse().toArray(),
        db.inkStrokes.orderBy('createdAt').toArray(),
        db.sessions.orderBy('startedAt').reverse().toArray(),
        db.flashcards.orderBy('createdAt').reverse().toArray(),
        db.blobs.toCollection().primaryKeys(),
      ]);

    const blobSet = new Set(blobs);
    const normalizedBooks = books.map((b) => ({
      ...b,
      isOfflineSaved: blobSet.has(b.id),
    }));

    const progressMap: Record<string, ReadingProgressRecord> = {};
    for (const p of progressList) progressMap[p.bookId] = p;

    set({
      books: normalizedBooks,
      progressMap,
      bookmarks,
      highlights,
      inkStrokes,
      sessions,
      flashcards,
      hydrated: true,
    });
  },

  hydrate: async () => {
    if (get().hydrated) return;

    const prefs = usePrefsStore.getState();
    const shouldSeed = !prefs.samplesSeeded;
    if (shouldSeed && get().books.length === 0) {
      set({ books: getInitialSampleRecords() });
    }

    try {
      const existingCount = await db.books.count();
      if (existingCount === 0 && shouldSeed) {
        const sampleRecords = getInitialSampleRecords();
        await db.books.bulkPut(sampleRecords);
        prefs.setSamplesSeeded(true);
      }
      await get().reloadFromDb();
    } catch {
      set({
        books: get().books.length > 0 ? get().books : getInitialSampleRecords(),
        hydrated: true,
      });
    }
  },

  openFile: async (file, options) => {
    const ui = useUiStore.getState();
    try {
      const { record, buffer } = await parseImportedBook(file);

      if (options?.expectedBookId && record.id !== options.expectedBookId) {
        ui.pushToast('Selected file does not match this edition', {
          description:
            'Opening it as its own book instead. Your previous notes remain attached to the original fingerprint.',
          tone: 'warning',
          durationMs: 5500,
        });
      }

      const existing = await db.books.get(record.id).catch(() => undefined);
      const hasBlob = await db.blobs.get(record.id).catch(() => undefined);
      const now = Date.now();
      const merged: BookRecord = existing
        ? {
            ...existing,
            title: existing.title || record.title,
            author: existing.author || record.author,
            coverDataUrl: existing.coverDataUrl ?? record.coverDataUrl,
            pageCount: record.pageCount ?? existing.pageCount,
            wordCount: record.wordCount ?? existing.wordCount,
            isOfflineSaved: Boolean(hasBlob),
            lastOpenedAt: now,
          }
        : { ...record, lastOpenedAt: now };

      let warning: string | null = null;
      try {
        await db.books.put(merged);
      } catch (err) {
        if (isQuotaError(err)) {
          warning =
            'Browser storage is full. You can still read this book in memory; metadata was not saved.';
        }
      }

      set((s) => ({
        activeBookId: merged.id,
        activeBuffer: buffer,
        activeFileName: file.name,
        memoryOnlyWarning: warning,
        books: [merged, ...s.books.filter((b) => b.id !== merged.id)],
      }));

      ui.setMissingBook(null);
      ui.setReaderOpen(true);

      const savedProgress = get().progressMap[merged.id];
      if (savedProgress && savedProgress.percentage > 1) {
        ui.pushToast(`Resumed at ${Math.round(savedProgress.percentage)}%`, {
          description: merged.title,
          tone: 'success',
          durationMs: 2800,
        });
      } else if (warning) {
        ui.pushToast('Reading in temporary memory', {
          description: warning,
          tone: 'warning',
          durationMs: 6000,
        });
      }

      return true;
    } catch (err) {
      // Never lose the currently open book on import errors!
      const message =
        err instanceof BookImportError
          ? err.message
          : 'Could not read this file. Your current book remains safely open.';
      ui.pushToast('Unable to open file', {
        description: message,
        tone: 'error',
        durationMs: 6000,
      });
      return false;
    }
  },

  openExistingBook: async (book) => {
    const ui = useUiStore.getState();

    // 1. Check IndexedDB offline copy first
    try {
      const saved = await db.blobs.get(book.id);
      if (saved?.blob) {
        const buffer = await saved.blob.arrayBuffer();
        const now = Date.now();
        const updated = { ...book, lastOpenedAt: now, isOfflineSaved: true };
        await db.books.update(book.id, { lastOpenedAt: now }).catch(() => {});
        set((s) => ({
          activeBookId: book.id,
          activeBuffer: buffer,
          activeFileName: book.fileName,
          memoryOnlyWarning: null,
          books: [updated, ...s.books.filter((b) => b.id !== book.id)],
        }));
        ui.setReaderOpen(true);
        return;
      }
    } catch {
      // fall through
    }

    // 2. Built-in sample editions load from local cached PWA bundle
    if (book.isSample && book.sampleUrl) {
      const spec = SAMPLE_SPECS.find((s) => s.url === book.sampleUrl);
      if (spec) {
        try {
          const file = await loadSampleFile(spec);
          const buffer = await file.arrayBuffer();
          const now = Date.now();
          const updated = { ...book, lastOpenedAt: now };
          await db.books.update(book.id, { lastOpenedAt: now }).catch(() => {});
          set((s) => ({
            activeBookId: book.id,
            activeBuffer: buffer,
            activeFileName: book.fileName,
            memoryOnlyWarning: null,
            books: [updated, ...s.books.filter((b) => b.id !== book.id)],
          }));
          ui.setReaderOpen(true);
          return;
        } catch {
          // fall through to missing copy prompt
        }
      }
    }

    // 3. Not saved offline — prompt reader to re-select original file from Files
    ui.setMissingBook(book);
  },

  closeActiveBook: () => {
    const ui = useUiStore.getState();
    ui.setReaderOpen(false);
    // Release book bytes from memory immediately on close
    set({
      activeBookId: null,
      activeBuffer: null,
      activeFileName: null,
      memoryOnlyWarning: null,
    });
  },

  toggleKeepOffline: async (bookId) => {
    const state = get();
    const book = state.books.find((b) => b.id === bookId);
    if (!book) return;
    const ui = useUiStore.getState();

    if (book.isOfflineSaved) {
      await get().removeOfflineCopy(bookId);
      return;
    }

    // Need bytes from either active memory or sample URL
    let buffer: ArrayBuffer | null =
      state.activeBookId === bookId && state.activeBuffer ? state.activeBuffer : null;

    if (!buffer && book.isSample && book.sampleUrl) {
      const spec = SAMPLE_SPECS.find((s) => s.url === book.sampleUrl);
      if (spec) {
        try {
          const f = await loadSampleFile(spec);
          buffer = await f.arrayBuffer();
        } catch {
          buffer = null;
        }
      }
    }

    if (!buffer) {
      ui.setMissingBook(book);
      ui.pushToast('Re-select the file to save it offline', {
        description: 'Open this book from Files first, then enable Keep offline.',
        tone: 'info',
      });
      return;
    }

    const mime =
      book.format === 'pdf'
        ? 'application/pdf'
        : book.format === 'epub'
          ? 'application/epub+zip'
          : 'text/plain';

    try {
      await db.blobs.put({
        id: bookId,
        blob: new Blob([buffer], { type: mime }),
        savedAt: Date.now(),
      });
      await db.books.update(bookId, { isOfflineSaved: true });
      set((s) => ({
        books: s.books.map((b) => (b.id === bookId ? { ...b, isOfflineSaved: true } : b)),
      }));
      ui.pushToast('Saved for offline reading', {
        description: 'A private copy is stored in this browser only.',
        tone: 'success',
      });
    } catch (err) {
      if (isQuotaError(err)) {
        ui.pushToast('Storage quota reached', {
          description:
            'Could not keep an offline copy. You can keep reading this file in memory, or remove older offline copies in Settings.',
          tone: 'warning',
          durationMs: 6500,
        });
      } else {
        ui.pushToast('Could not save offline copy', { tone: 'error' });
      }
    }
  },

  removeOfflineCopy: async (bookId) => {
    await db.blobs.delete(bookId).catch(() => {});
    await db.books.update(bookId, { isOfflineSaved: false }).catch(() => {});
    set((s) => ({
      books: s.books.map((b) => (b.id === bookId ? { ...b, isOfflineSaved: false } : b)),
    }));
    useUiStore.getState().pushToast('Offline copy removed', {
      description: 'Your reading progress, highlights, and notes were kept.',
      tone: 'info',
    });
  },

  removeAllOfflineCopies: async () => {
    await db.blobs.clear();
    await db.books.toCollection().modify({ isOfflineSaved: false });
    set((s) => ({
      books: s.books.map((b) => ({ ...b, isOfflineSaved: false })),
    }));
    useUiStore.getState().pushToast('All offline book copies removed', {
      description: 'Reading progress and notes remain intact.',
      tone: 'info',
    });
  },

  eraseBookHistory: async (bookId, options) => {
    await db.transaction(
      'rw',
      [db.progress, db.bookmarks, db.highlights, db.inkStrokes, db.sessions, db.flashcards],
      async () => {
        await db.progress.delete(bookId);
        await db.bookmarks.where('bookId').equals(bookId).delete();
        await db.highlights.where('bookId').equals(bookId).delete();
        await db.inkStrokes.where('bookId').equals(bookId).delete();
        await db.sessions.where('bookId').equals(bookId).delete();
        await db.flashcards.where('bookId').equals(bookId).delete();
      },
    );
    set((s) => {
      const nextProgress = { ...s.progressMap };
      delete nextProgress[bookId];
      return {
        progressMap: nextProgress,
        bookmarks: s.bookmarks.filter((x) => x.bookId !== bookId),
        highlights: s.highlights.filter((x) => x.bookId !== bookId),
        inkStrokes: s.inkStrokes.filter((x) => x.bookId !== bookId),
        sessions: s.sessions.filter((x) => x.bookId !== bookId),
        flashcards: s.flashcards.filter((x) => x.bookId !== bookId),
      };
    });
    if (!options?.silent) {
      useUiStore.getState().pushToast('Reading history erased', {
        description: 'Progress, bookmarks, highlights, ink marks, and sessions were deleted.',
        tone: 'info',
      });
    }
  },

  eraseAllHistory: async () => {
    await db.transaction(
      'rw',
      [db.progress, db.bookmarks, db.highlights, db.inkStrokes, db.sessions, db.flashcards],
      async () => {
        await Promise.all([
          db.progress.clear(),
          db.bookmarks.clear(),
          db.highlights.clear(),
          db.inkStrokes.clear(),
          db.sessions.clear(),
          db.flashcards.clear(),
        ]);
      },
    );
    set({
      progressMap: {},
      bookmarks: [],
      highlights: [],
      inkStrokes: [],
      sessions: [],
      flashcards: [],
    });
    useUiStore.getState().pushToast('All reading history erased', {
      description: 'Offline book copies were left untouched.',
      tone: 'info',
    });
  },

  removeBookFromLibrary: async (bookId) => {
    const target = get().books.find((b) => b.id === bookId);
    const isActive = get().activeBookId === bookId;
    if (isActive) get().closeActiveBook();
    await db.transaction('rw', [db.books, db.blobs], async () => {
      await db.books.delete(bookId);
      await db.blobs.delete(bookId);
    });
    await get().eraseBookHistory(bookId, { silent: true });
    set((s) => ({ books: s.books.filter((b) => b.id !== bookId) }));
    useUiStore.getState().pushToast('Removed from shelf', {
      description: target?.title,
      tone: 'info',
      durationMs: 2800,
    });
  },

  updateBookMetadata: async (bookId, patch) => {
    const title = patch.title.trim();
    const author = patch.author.trim();
    if (!title) return;
    const cleanPatch = {
      title,
      author: author || 'Unknown Author',
      ...(patch.coverAccent ? { coverAccent: patch.coverAccent } : {}),
    };
    set((s) => ({
      books: s.books.map((b) => (b.id === bookId ? { ...b, ...cleanPatch } : b)),
    }));
    await db.books.update(bookId, cleanPatch).catch(() => {});
    useUiStore.getState().pushToast('Edition details updated', {
      tone: 'success',
      durationMs: 2000,
    });
  },

  saveProgress: async (record) => {
    set((s) => ({
      progressMap: { ...s.progressMap, [record.bookId]: record },
      books: s.books.map((b) =>
        b.id === record.bookId
          ? {
              ...b,
              completedAt:
                record.percentage >= 98.5 ? b.completedAt ?? Date.now() : b.completedAt,
            }
          : b,
      ),
    }));
    try {
      await db.progress.put(record);
      if (record.percentage >= 98.5) {
        const b = get().books.find((x) => x.id === record.bookId);
        if (b && !b.completedAt) {
          await db.books.update(record.bookId, { completedAt: Date.now() });
        }
      }
    } catch (err) {
      if (isQuotaError(err)) {
        set({
          memoryOnlyWarning: 'Storage is full — reading progress could not be saved.',
        });
      }
    }
  },

  addBookmark: async (bm) => {
    const rec: BookmarkRecord = {
      ...bm,
      id: uid('bm'),
      createdAt: Date.now(),
    };
    set((s) => ({ bookmarks: [rec, ...s.bookmarks] }));
    await db.bookmarks.put(rec).catch(() => {});
    return rec;
  },

  deleteBookmark: async (id) => {
    set((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== id) }));
    await db.bookmarks.delete(id).catch(() => {});
  },

  addHighlight: async (hl) => {
    const now = Date.now();
    const rec: HighlightRecord = {
      ...hl,
      id: uid('hl'),
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({ highlights: [rec, ...s.highlights] }));
    await db.highlights.put(rec).catch(() => {});
    return rec;
  },

  updateHighlight: async (id, patch) => {
    const updatedAt = Date.now();
    set((s) => ({
      highlights: s.highlights.map((h) => (h.id === id ? { ...h, ...patch, updatedAt } : h)),
    }));
    await db.highlights.update(id, { ...patch, updatedAt }).catch(() => {});
  },

  deleteHighlight: async (id) => {
    set((s) => ({ highlights: s.highlights.filter((h) => h.id !== id) }));
    await db.highlights.delete(id).catch(() => {});
  },

  addInkStroke: async (stroke) => {
    const rec: InkStrokeRecord = {
      ...stroke,
      id: uid('ink'),
      createdAt: Date.now(),
    };
    set((s) => ({ inkStrokes: [...s.inkStrokes, rec] }));
    await db.inkStrokes.put(rec).catch(() => {});
    return rec;
  },

  deleteInkStroke: async (id) => {
    set((s) => ({ inkStrokes: s.inkStrokes.filter((k) => k.id !== id) }));
    await db.inkStrokes.delete(id).catch(() => {});
  },

  restoreInkStroke: async (stroke) => {
    set((s) => ({ inkStrokes: [...s.inkStrokes, stroke] }));
    await db.inkStrokes.put(stroke).catch(() => {});
  },

  restorePageInk: async (strokes) => {
    if (strokes.length === 0) return;
    set((s) => ({ inkStrokes: [...s.inkStrokes, ...strokes] }));
    await db.inkStrokes.bulkPut(strokes).catch(() => {});
  },

  clearPageInk: async (bookId, pdfPage) => {
    set((s) => ({
      inkStrokes: s.inkStrokes.filter((k) => !(k.bookId === bookId && k.pdfPage === pdfPage)),
    }));
    await db.inkStrokes
      .where('[bookId+pdfPage]')
      .equals([bookId, pdfPage])
      .delete()
      .catch(() => {});
  },

  recordSession: async (session) => {
    if (session.durationSec < 10) return;
    const rec: ReadingSessionRecord = {
      ...session,
      id: uid('sess'),
    };
    set((s) => ({ sessions: [rec, ...s.sessions] }));
    await db.sessions.put(rec).catch(() => {});
  },

  addFlashcards: async (cards) => {
    const now = Date.now();
    const recs: FlashcardRecord[] = cards.map((c) => ({
      ...c,
      id: uid('fc'),
      createdAt: now,
    }));
    set((s) => ({ flashcards: [...recs, ...s.flashcards] }));
    await db.flashcards.bulkPut(recs).catch(() => {});
  },

  deleteFlashcard: async (id) => {
    set((s) => ({ flashcards: s.flashcards.filter((f) => f.id !== id) }));
    await db.flashcards.delete(id).catch(() => {});
  },
}));
