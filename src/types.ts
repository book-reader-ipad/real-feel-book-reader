export type BookFormat = 'pdf' | 'epub' | 'txt';

export type ThemeId = 'light' | 'dark' | 'pure-black' | 'sepia' | 'warm-night' | 'custom';

export type ReadingMode = 'scroll' | 'paginated';

export type PageLayout = 'single' | 'spread';

export type PdfFitMode = 'width' | 'page' | 'custom';

export type FontFamilyId = 'georgia' | 'literata' | 'newsreader' | 'serif-system' | 'inter' | 'mono';

export type HighlightColor = 'amber' | 'sage' | 'sky' | 'rose' | 'lavender';

export type ActiveAppView = 'library' | 'insights' | 'ideas';

export type DrawerTab = 'contents' | 'bookmarks' | 'notes' | 'ink' | 'search';

export type InkTool = 'pen' | 'highlighter' | 'eraser';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  bg: string;
  text: string;
  chromeBg: string;
  chromeText: string;
  muted: string;
  border: string;
  surface: string;
  surfaceElevated: string;
  accent: string;
  accentSoft: string;
  isDark: boolean;
}

export interface BookRecord {
  id: string; // Content fingerprint hash
  title: string;
  author: string;
  format: BookFormat;
  fileName: string;
  fileSize: number;
  pageCount?: number;
  wordCount?: number;
  coverDataUrl?: string; // Extracted cover or PDF p1 thumbnail
  coverAccent?: string; // Deterministic cloth-cover color
  isOfflineSaved: boolean;
  isSample?: boolean;
  sampleUrl?: string;
  isFixedLayout?: boolean;
  addedAt: number;
  lastOpenedAt: number;
  completedAt?: number;
}

export interface BookBlobRecord {
  id: string; // Matches BookRecord.id
  blob: Blob;
  savedAt: number;
}

export interface ReadingProgressRecord {
  bookId: string;
  format: BookFormat;
  percentage: number; // 0..100
  // PDF fields
  pdfPage?: number; // 1-indexed
  pdfOffsetRatio?: number; // 0..1 within page
  // EPUB fields
  epubCfi?: string;
  epubChapterIndex?: number;
  epubChapterTitle?: string;
  // TXT fields
  txtCharOffset?: number;
  txtLength?: number;
  updatedAt: number;
}

export interface BookmarkRecord {
  id: string;
  bookId: string;
  label: string;
  excerpt?: string;
  format: BookFormat;
  pdfPage?: number;
  epubCfi?: string;
  epubChapterIndex?: number;
  txtCharOffset?: number;
  percentage: number;
  createdAt: number;
}

export interface HighlightRecord {
  id: string;
  bookId: string;
  format: BookFormat;
  color: HighlightColor;
  quote: string;
  note?: string;
  tags?: string[];
  pdfPage?: number;
  epubCfi?: string;
  epubChapterIndex?: number;
  txtStart?: number;
  txtEnd?: number;
  percentage: number;
  createdAt: number;
  updatedAt: number;
}

export interface InkPoint {
  x: number; // Normalized 0..1 relative to page width
  y: number; // Normalized 0..1 relative to page height
  p: number; // Pressure 0..1
}

export interface InkStrokeRecord {
  id: string;
  bookId: string;
  pdfPage: number; // 1-indexed
  tool: 'pen' | 'highlighter';
  color: string;
  width: number; // Relative to a 1000px base width so strokes scale cleanly
  points: InkPoint[];
  createdAt: number;
}

export interface ReadingSessionRecord {
  id: string;
  bookId: string;
  format: BookFormat;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  pagesAdvanced?: number;
  wordsEstimated?: number;
  endPercentage: number;
}

export interface FlashcardRecord {
  id: string;
  bookId: string;
  question: string;
  answer: string;
  sourceQuote: string;
  sourcePercent: number;
  pdfPage?: number;
  epubCfi?: string;
  txtCharOffset?: number;
  createdAt: number;
}

export interface TocItem {
  id: string;
  label: string;
  href?: string;
  pdfPage?: number;
  txtOffset?: number;
  level: number;
  children?: TocItem[];
}

export interface SearchResult {
  id: string;
  snippet: string;
  matchStart: number;
  matchEnd: number;
  label: string;
  pdfPage?: number;
  epubCfi?: string;
  epubHref?: string;
  txtOffset?: number;
  percentage: number;
}

export interface AiSettings {
  enabled: boolean;
  endpoint: string;
  model: string;
  apiKey: string;
}

export type AiTaskMode =
  | 'explain'
  | 'first-principles'
  | 'vocabulary'
  | 'summary'
  | 'quiz'
  | 'flashcards';

export interface AiRequestPayload {
  mode: AiTaskMode;
  bookId: string;
  bookTitle: string;
  selection: string;
  sourcePercent: number;
  pdfPage?: number;
  epubCfi?: string;
  txtCharOffset?: number;
}

export interface BackupPayload {
  app: 'folio-private-reader';
  version: 1;
  exportedAt: string;
  preferences?: {
    themeId: ThemeId;
    customBg: string;
    customText: string;
    fontFamily: FontFamilyId;
    fontSize: number;
    lineHeight: number;
    marginX: number;
    readingMode: ReadingMode;
    pageLayout?: PageLayout;
    pdfFitMode: PdfFitMode;
    pdfZoom: number;
    pdfNightMode: boolean;
    pdfOriginalColors: boolean;
  };
  books: BookRecord[];
  progress: ReadingProgressRecord[];
  bookmarks: BookmarkRecord[];
  highlights: HighlightRecord[];
  inkStrokes: InkStrokeRecord[];
  sessions: ReadingSessionRecord[];
  flashcards: FlashcardRecord[];
}

export interface ToastItem {
  id: string;
  message: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  createdAt: number;
}
