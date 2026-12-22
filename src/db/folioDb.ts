import Dexie, { type Table } from 'dexie';
import type {
  BookBlobRecord,
  BookRecord,
  BookmarkRecord,
  FlashcardRecord,
  HighlightRecord,
  InkStrokeRecord,
  ReadingProgressRecord,
  ReadingSessionRecord,
} from '../types';

export class FolioDatabase extends Dexie {
  books!: Table<BookRecord, string>;
  blobs!: Table<BookBlobRecord, string>;
  progress!: Table<ReadingProgressRecord, string>;
  bookmarks!: Table<BookmarkRecord, string>;
  highlights!: Table<HighlightRecord, string>;
  inkStrokes!: Table<InkStrokeRecord, string>;
  sessions!: Table<ReadingSessionRecord, string>;
  flashcards!: Table<FlashcardRecord, string>;

  constructor() {
    super('folio-private-reader-v1');
    this.version(1).stores({
      books: 'id, format, lastOpenedAt, addedAt, isOfflineSaved, title',
      blobs: 'id, savedAt',
      progress: 'bookId, updatedAt',
      bookmarks: 'id, bookId, createdAt',
      highlights: 'id, bookId, color, createdAt',
      inkStrokes: 'id, bookId, [bookId+pdfPage], createdAt',
      sessions: 'id, bookId, startedAt, endedAt',
      flashcards: 'id, bookId, createdAt',
    });
  }
}

export const db = new FolioDatabase();

export function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; inner?: { name?: string }; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.inner?.name === 'QuotaExceededError' ||
    e.code === 22
  );
}

export async function getStorageSummary(): Promise<{
  usageBytes: number;
  quotaBytes: number;
  savedCopiesBytes: number;
  savedCopiesCount: number;
  booksCount: number;
  progressCount: number;
  bookmarksCount: number;
  highlightsCount: number;
  inkStrokesCount: number;
  sessionsCount: number;
  flashcardsCount: number;
}> {
  let usageBytes = 0;
  let quotaBytes = 0;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage ?? 0;
      quotaBytes = est.quota ?? 0;
    } catch {
      // ignore
    }
  }

  const [
    allBlobs,
    booksCount,
    progressCount,
    bookmarksCount,
    highlightsCount,
    inkStrokesCount,
    sessionsCount,
    flashcardsCount,
  ] = await Promise.all([
    db.blobs.toArray(),
    db.books.count(),
    db.progress.count(),
    db.bookmarks.count(),
    db.highlights.count(),
    db.inkStrokes.count(),
    db.sessions.count(),
    db.flashcards.count(),
  ]);

  const savedCopiesBytes = allBlobs.reduce((sum, item) => sum + (item.blob?.size ?? 0), 0);

  return {
    usageBytes,
    quotaBytes,
    savedCopiesBytes,
    savedCopiesCount: allBlobs.length,
    booksCount,
    progressCount,
    bookmarksCount,
    highlightsCount,
    inkStrokesCount,
    sessionsCount,
    flashcardsCount,
  };
}
