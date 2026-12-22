import type { BookFormat, BookRecord } from '../types';
import { computeContentFingerprint } from './hash';
import { stripFileExtension } from './formatters';
import { pickCoverAccent } from './themes';

export class BookImportError extends Error {
  readonly code: 'unsupported' | 'encrypted' | 'damaged' | 'empty';
  constructor(code: BookImportError['code'], message: string) {
    super(message);
    this.name = 'BookImportError';
    this.code = code;
  }
}

export function detectBookFormat(fileName: string, mime?: string): BookFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf') || mime === 'application/pdf') return 'pdf';
  if (lower.endsWith('.epub') || mime === 'application/epub+zip') return 'epub';
  if (lower.endsWith('.txt') || lower.endsWith('.text') || mime === 'text/plain') return 'txt';
  return null;
}

function resolveZipPath(basePath: string, href: string): string {
  const cleanHref = href.split('#')[0];
  if (cleanHref.startsWith('/')) return cleanHref.slice(1);
  const parts = basePath.split('/').slice(0, -1);
  for (const seg of cleanHref.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join('/');
}

function hasPdfSignature(buffer: ArrayBuffer): boolean {
  const len = Math.min(buffer.byteLength, 1024);
  if (len < 5) return false;
  const bytes = new Uint8Array(buffer, 0, len);
  // Look for "%PDF-" within the first 1 KB (per PDF spec)
  for (let i = 0; i <= len - 5; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

async function renderPdfCoverThumbnail(buffer: ArrayBuffer): Promise<{
  title?: string;
  author?: string;
  pageCount?: number;
  coverDataUrl?: string;
  wordEstimate?: number;
}> {
  if (!hasPdfSignature(buffer)) {
    throw new BookImportError(
      'damaged',
      'This file does not start with a valid PDF header (%PDF-). Please check the file in Files.',
    );
  }

  // Skip secondary full-PDF thumbnail parse for large PDFs (> 18 MB) to avoid double RAM spikes on iPad Safari
  if (buffer.byteLength > 18 * 1024 * 1024) {
    return {};
  }

  try {
    const { openPdfLoadingTask, isPasswordPdfError } = await import('./pdfWorker');
    let opened: Awaited<ReturnType<typeof openPdfLoadingTask>>;
    try {
      opened = await openPdfLoadingTask(buffer);
    } catch (err) {
      if (isPasswordPdfError(err)) {
        throw new BookImportError(
          'encrypted',
          'This PDF is password-protected. Folio keeps encryption intact and cannot open locked PDFs yet. Unlock a copy in Files and try again.',
        );
      }
      // On iPad Safari, never block opening a valid PDF purely because cover thumbnail pre-parsing failed!
      return {};
    }

    const { task, doc: pdf } = opened;
    const pageCount = pdf.numPages;

    let title: string | undefined;
    let author: string | undefined;
    try {
      const meta = await pdf.getMetadata();
      const info = meta.info as Record<string, unknown> | undefined;
      if (info?.Title && typeof info.Title === 'string') title = info.Title.trim();
      if (info?.Author && typeof info.Author === 'string') author = info.Author.trim();
    } catch {
      // metadata optional
    }

    let coverDataUrl: string | undefined;
    let wordEstimate: number | undefined;
    try {
      const p1 = await pdf.getPage(1);
      const vp = p1.getViewport({ scale: 1 });
      const targetWidth = 340;
      const scale = targetWidth / Math.max(1, vp.width);
      const scaledVp = p1.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(scaledVp.width));
      canvas.height = Math.max(1, Math.round(scaledVp.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await p1.render({ canvasContext: ctx, viewport: scaledVp, canvas }).promise;
        coverDataUrl = canvas.toDataURL('image/jpeg', 0.82);
      }
      // Explicitly reclaim thumbnail canvas GPU memory on iPadOS WebKit
      canvas.width = 0;
      canvas.height = 0;
      // Estimate word count lightly from page 1 & page 3
      const tc1 = await p1.getTextContent();
      const w1 = tc1.items
        .map((it) => ('str' in it ? it.str : ''))
        .join(' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      if (pageCount > 1) {
        const samplePage = await pdf.getPage(Math.min(pageCount, 3));
        const tc2 = await samplePage.getTextContent();
        const w2 = tc2.items
          .map((it) => ('str' in it ? it.str : ''))
          .join(' ')
          .trim()
          .split(/\s+/)
          .filter(Boolean).length;
        wordEstimate = Math.round(((w1 + w2) / 2) * pageCount);
      } else {
        wordEstimate = w1;
      }
    } catch {
      // cover thumbnail optional — still open the PDF cleanly!
    }

    await task.destroy().catch(() => {});
    return { title, author, pageCount, coverDataUrl, wordEstimate };
  } catch (err) {
    if (err instanceof BookImportError) throw err;
    return {};
  }
}

async function inspectEpub(buffer: ArrayBuffer): Promise<{
  title?: string;
  author?: string;
  coverDataUrl?: string;
  isFixedLayout: boolean;
  wordEstimate?: number;
}> {
  const { default: JSZip } = await import('jszip');
  let zip: Awaited<ReturnType<typeof JSZip.loadAsync>>;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new BookImportError(
      'damaged',
      'This EPUB archive is damaged or incomplete. Please check the file in Files and try again.',
    );
  }

  // Check for DRM encryption.xml (Adobe/Apple FairPlay DRM)
  const encFile = zip.file('META-INF/encryption.xml');
  if (encFile) {
    const encText = await encFile.async('text');
    // Ignore benign font obfuscation entries; flag real content encryption
    if (/CipherData|CipherValue/i.test(encText) && !/embedding-font|obfuscation/i.test(encText)) {
      throw new BookImportError(
        'encrypted',
        'This EPUB is DRM-protected. Folio only reads unlocked, personal EPUB files.',
      );
    }
  }

  const containerXml = await zip.file('META-INF/container.xml')?.async('text');
  if (!containerXml) {
    throw new BookImportError(
      'damaged',
      'This EPUB is missing META-INF/container.xml and cannot be opened.',
    );
  }

  const parser = new DOMParser();
  const containerDoc = parser.parseFromString(containerXml, 'application/xml');
  const opfPath = containerDoc.querySelector('rootfile')?.getAttribute('full-path');
  if (!opfPath) {
    throw new BookImportError('damaged', 'This EPUB package descriptor is missing or invalid.');
  }

  const opfXml = await zip.file(opfPath)?.async('text');
  if (!opfXml) {
    throw new BookImportError('damaged', 'This EPUB content.opf file could not be read.');
  }

  const opfDoc = parser.parseFromString(opfXml, 'application/xml');
  const title =
    opfDoc.querySelector('metadata title')?.textContent?.trim() ||
    opfDoc.getElementsByTagName('dc:title')[0]?.textContent?.trim() ||
    undefined;
  const author =
    opfDoc.querySelector('metadata creator')?.textContent?.trim() ||
    opfDoc.getElementsByTagName('dc:creator')[0]?.textContent?.trim() ||
    undefined;

  // Respect fixed layouts (rendition:layout = pre-paginated)
  let isFixedLayout = false;
  opfDoc.querySelectorAll('meta').forEach((m) => {
    if (
      m.getAttribute('property') === 'rendition:layout' &&
      m.textContent?.trim() === 'pre-paginated'
    ) {
      isFixedLayout = true;
    }
  });

  // Extract cover image (EPUB3 properties="cover-image" OR EPUB2 <meta name="cover" content="id">)
  let coverDataUrl: string | undefined;
  let coverHref: string | undefined;
  let coverMime = 'image/jpeg';

  const manifestItems = Array.from(opfDoc.querySelectorAll('manifest item'));
  const coverItem3 = manifestItems.find((it) =>
    (it.getAttribute('properties') ?? '').split(/\s+/).includes('cover-image'),
  );
  if (coverItem3) {
    coverHref = coverItem3.getAttribute('href') ?? undefined;
    coverMime = coverItem3.getAttribute('media-type') ?? coverMime;
  } else {
    const metaCover = Array.from(opfDoc.querySelectorAll('meta')).find(
      (m) => m.getAttribute('name') === 'cover',
    );
    const coverId = metaCover?.getAttribute('content');
    const coverItem2 = coverId
      ? manifestItems.find((it) => it.getAttribute('id') === coverId)
      : manifestItems.find(
          (it) =>
            /cover/i.test(it.getAttribute('id') ?? '') &&
            (it.getAttribute('media-type') ?? '').startsWith('image/'),
        );
    if (coverItem2) {
      coverHref = coverItem2.getAttribute('href') ?? undefined;
      coverMime = coverItem2.getAttribute('media-type') ?? coverMime;
    }
  }

  if (coverHref) {
    const resolved = resolveZipPath(opfPath, decodeURIComponent(coverHref));
    const imgFile = zip.file(resolved);
    if (imgFile) {
      const b64 = await imgFile.async('base64');
      coverDataUrl = `data:${coverMime};base64,${b64}`;
    }
  }

  // Light word-count estimate across spine HTML items
  let wordEstimate = 0;
  try {
    const idToHref = new Map<string, string>();
    manifestItems.forEach((it) => {
      const id = it.getAttribute('id');
      const href = it.getAttribute('href');
      const mt = it.getAttribute('media-type') ?? '';
      if (id && href && /html|xml/i.test(mt)) idToHref.set(id, href);
    });
    const spineRefs = Array.from(opfDoc.querySelectorAll('spine itemref')).slice(0, 12);
    for (const ref of spineRefs) {
      const idref = ref.getAttribute('idref');
      const href = idref ? idToHref.get(idref) : undefined;
      if (!href) continue;
      const html = await zip.file(resolveZipPath(opfPath, decodeURIComponent(href)))?.async('text');
      if (html) {
        const plain = html.replace(/<[^>]+>/g, ' ').trim();
        wordEstimate += plain.split(/\s+/).filter(Boolean).length;
      }
    }
    const totalSpine = opfDoc.querySelectorAll('spine itemref').length;
    if (spineRefs.length > 0 && totalSpine > spineRefs.length) {
      wordEstimate = Math.round((wordEstimate / spineRefs.length) * totalSpine);
    }
  } catch {
    wordEstimate = 0;
  }

  return { title, author, coverDataUrl, isFixedLayout, wordEstimate: wordEstimate || undefined };
}

function inspectTxt(buffer: ArrayBuffer, fileName: string): {
  title: string;
  author: string;
  wordCount: number;
} {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const text = decoder.decode(buffer);
  if (!text.trim()) {
    throw new BookImportError('empty', 'This text file is empty.');
  }
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const firstLine = lines[0] ?? stripFileExtension(fileName);
  const secondLine = lines[1] ?? '';

  const title =
    firstLine.length > 0 && firstLine.length <= 72 ? firstLine : stripFileExtension(fileName);
  const authorMatch = secondLine.match(/^by\s+(.+)$/i);
  const author = authorMatch ? authorMatch[1].trim() : 'Local Text Document';
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;

  return { title, author, wordCount };
}

export async function parseImportedBook(
  file: File,
  options?: { isSample?: boolean; sampleUrl?: string; overrideTitle?: string; overrideAuthor?: string },
): Promise<{ record: BookRecord; buffer: ArrayBuffer }> {
  const format = detectBookFormat(file.name, file.type);
  if (!format) {
    throw new BookImportError(
      'unsupported',
      `"${file.name}" is not a supported format. Choose a PDF, EPUB, or TXT file.`,
    );
  }

  const buffer = await file.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new BookImportError('empty', `"${file.name}" is empty (0 bytes).`);
  }

  const id = await computeContentFingerprint(buffer);
  const now = Date.now();
  const baseTitle = options?.overrideTitle || stripFileExtension(file.name) || 'Untitled Book';

  let title = baseTitle;
  let author = options?.overrideAuthor || 'Unknown Author';
  let pageCount: number | undefined;
  let wordCount: number | undefined;
  let coverDataUrl: string | undefined;
  let isFixedLayout: boolean | undefined;

  if (format === 'pdf') {
    const info = await renderPdfCoverThumbnail(buffer);
    title = options?.overrideTitle || info.title || baseTitle;
    author = options?.overrideAuthor || info.author || 'PDF Document';
    pageCount = info.pageCount;
    wordCount = info.wordEstimate;
    coverDataUrl = info.coverDataUrl;
  } else if (format === 'epub') {
    const info = await inspectEpub(buffer);
    title = options?.overrideTitle || info.title || baseTitle;
    author = options?.overrideAuthor || info.author || 'EPUB Edition';
    coverDataUrl = info.coverDataUrl;
    isFixedLayout = info.isFixedLayout;
    wordCount = info.wordEstimate;
  } else {
    const info = inspectTxt(buffer, file.name);
    title = options?.overrideTitle || info.title;
    author = options?.overrideAuthor || info.author;
    wordCount = info.wordCount;
  }

  const record: BookRecord = {
    id,
    title,
    author,
    format,
    fileName: file.name,
    fileSize: buffer.byteLength,
    pageCount,
    wordCount,
    coverDataUrl,
    coverAccent: pickCoverAccent(`${title}:${author}:${id}`),
    isOfflineSaved: false,
    isSample: options?.isSample,
    sampleUrl: options?.sampleUrl,
    isFixedLayout,
    addedAt: now,
    lastOpenedAt: now,
  };

  return { record, buffer };
}
