import { db } from '../db/folioDb';
import type { BackupPayload } from '../types';
import { usePrefsStore } from '../store/usePrefsStore';

export async function exportBackupJson(): Promise<string> {
  const prefs = usePrefsStore.getState();
  const [books, progress, bookmarks, highlights, inkStrokes, sessions, flashcards] =
    await Promise.all([
      db.books.toArray(),
      db.progress.toArray(),
      db.bookmarks.toArray(),
      db.highlights.toArray(),
      db.inkStrokes.toArray(),
      db.sessions.toArray(),
      db.flashcards.toArray(),
    ]);

  // Note: book blobs are excluded to keep JSON backup portable and fast; original files live in Files.
  const payload: BackupPayload = {
    app: 'folio-private-reader',
    version: 1,
    exportedAt: new Date().toISOString(),
    preferences: {
      themeId: prefs.themeId,
      customBg: prefs.customBg,
      customText: prefs.customText,
      fontFamily: prefs.fontFamily,
      fontSize: prefs.fontSize,
      lineHeight: prefs.lineHeight,
      marginX: prefs.marginX,
      readingMode: prefs.readingMode,
      pageLayout: prefs.pageLayout,
      pdfFitMode: prefs.pdfFitMode,
      pdfZoom: prefs.pdfZoom,
      pdfNightMode: prefs.pdfNightMode,
      pdfOriginalColors: prefs.pdfOriginalColors,
    },
    books: books.map((b) => ({ ...b, isOfflineSaved: false })),
    progress,
    bookmarks,
    highlights,
    inkStrokes,
    sessions,
    flashcards,
  };

  return JSON.stringify(payload, null, 2);
}

export function downloadBackupFile(jsonString: string): void {
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `folio-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupJson(raw: string): BackupPayload {
  const parsed = JSON.parse(raw) as Partial<BackupPayload>;
  if (parsed.app !== 'folio-private-reader' || parsed.version !== 1) {
    throw new Error('This file is not a recognized Folio backup (version 1).');
  }
  return {
    app: 'folio-private-reader',
    version: 1,
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    preferences: parsed.preferences,
    books: Array.isArray(parsed.books) ? parsed.books : [],
    progress: Array.isArray(parsed.progress) ? parsed.progress : [],
    bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
    highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
    inkStrokes: Array.isArray(parsed.inkStrokes) ? parsed.inkStrokes : [],
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : [],
  };
}

export async function importBackupPayload(payload: BackupPayload): Promise<{
  booksMerged: number;
  progressMerged: number;
  annotationsMerged: number;
  sessionsMerged: number;
}> {
  let booksMerged = 0;
  let progressMerged = 0;

  await db.transaction(
    'rw',
    [db.books, db.progress, db.bookmarks, db.highlights, db.inkStrokes, db.sessions, db.flashcards],
    async () => {
      for (const incoming of payload.books) {
        if (!incoming.id) continue;
        const existing = await db.books.get(incoming.id);
        const hasBlob = await db.blobs.get(incoming.id);
        if (!existing) {
          await db.books.put({
            ...incoming,
            isOfflineSaved: Boolean(hasBlob),
          });
          booksMerged++;
        } else {
          await db.books.put({
            ...existing,
            ...incoming,
            isOfflineSaved: Boolean(hasBlob),
            lastOpenedAt: Math.max(existing.lastOpenedAt ?? 0, incoming.lastOpenedAt ?? 0),
          });
          booksMerged++;
        }
      }

      for (const prog of payload.progress) {
        if (!prog.bookId) continue;
        const existing = await db.progress.get(prog.bookId);
        if (!existing || (prog.updatedAt ?? 0) >= (existing.updatedAt ?? 0)) {
          await db.progress.put(prog);
          progressMerged++;
        }
      }

      if (payload.bookmarks.length) await db.bookmarks.bulkPut(payload.bookmarks);
      if (payload.highlights.length) await db.highlights.bulkPut(payload.highlights);
      if (payload.inkStrokes.length) await db.inkStrokes.bulkPut(payload.inkStrokes);
      if (payload.sessions.length) await db.sessions.bulkPut(payload.sessions);
      if (payload.flashcards.length) await db.flashcards.bulkPut(payload.flashcards);
    },
  );

  if (payload.preferences) {
    const prefs = usePrefsStore.getState();
    prefs.applyBackupPreferences(payload.preferences);
  }

  return {
    booksMerged,
    progressMerged,
    annotationsMerged:
      payload.bookmarks.length +
      payload.highlights.length +
      payload.inkStrokes.length +
      payload.flashcards.length,
    sessionsMerged: payload.sessions.length,
  };
}
