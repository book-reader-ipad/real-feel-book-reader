import type { BookRecord } from '../types';

export interface SampleSpec {
  id: string;
  url: string;
  fileName: string;
  mime: string;
  title: string;
  author: string;
  format: BookRecord['format'];
  fileSize: number;
  pageCount?: number;
  wordCount?: number;
  coverAccent: string;
  coverDataUrl?: string;
}

const PDF_COVER_SVG = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900">
  <rect width="600" height="900" fill="#15423B"/>
  <rect x="34" y="34" width="532" height="832" fill="none" stroke="#E0D4B7" stroke-width="1.6" stroke-opacity="0.45"/>
  <rect x="44" y="44" width="512" height="812" fill="none" stroke="#E0D4B7" stroke-width="0.8" stroke-opacity="0.28"/>
  <text x="72" y="114" font-family="Helvetica, sans-serif" font-size="14" font-weight="700" letter-spacing="2.4" fill="#DEC794">FOLIO MONOGRAPH · NO. 01</text>
  <text x="72" y="218" font-family="Georgia, serif" font-size="56" font-weight="700" fill="#F7F5F0">A Field Guide</text>
  <text x="72" y="280" font-family="Georgia, serif" font-size="56" font-style="italic" fill="#EDE3CC">to Quiet Reading</text>
  <line x1="72" y1="316" x2="196" y2="316" stroke="#C9704A" stroke-width="3"/>
  <text x="72" y="362" font-family="Georgia, serif" font-size="20" fill="#DCE2DD">Typography, paper luminance, and</text>
  <text x="72" y="390" font-family="Georgia, serif" font-size="20" fill="#DCE2DD">the architecture of calm digital books.</text>
  <g transform="translate(72,462)">
    <rect width="456" height="252" fill="#F5EDE0"/>
    <circle cx="282" cy="96" r="64" fill="#D66E42"/>
    <circle cx="282" cy="96" r="44" fill="#F0AD57"/>
    <rect y="160" width="456" height="92" fill="#24574F"/>
    <rect y="148" width="296" height="36" fill="#3D7A6E"/>
    <rect x="28" y="106" width="122" height="9" fill="#293840"/>
    <rect x="28" y="124" width="84" height="5" fill="#8C7354"/>
  </g>
  <text x="72" y="794" font-family="Helvetica, sans-serif" font-size="18" font-weight="700" letter-spacing="2.5" fill="#F5F0E3">CLARA HOLLIS</text>
  <text x="72" y="824" font-family="Georgia, serif" font-size="14" font-style="italic" fill="#C2D1C9">Color plates &amp; sketchpad</text>
</svg>`)}`;

const EPUB_COVER_SVG = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900">
  <rect width="600" height="900" fill="#233548"/>
  <rect x="34" y="34" width="532" height="832" fill="none" stroke="#E5D6BA" stroke-width="2" stroke-opacity="0.45"/>
  <rect x="46" y="46" width="508" height="808" fill="none" stroke="#E5D6BA" stroke-width="1" stroke-opacity="0.25"/>
  <text x="72" y="130" font-family="Helvetica, sans-serif" font-size="18" letter-spacing="4" fill="#D5B885">FOLIO EDITIONS</text>
  <text x="72" y="290" font-family="Georgia, serif" font-size="68" fill="#F7F5F0">Notes on</text>
  <text x="72" y="370" font-family="Georgia, serif" font-size="68" font-style="italic" fill="#EFE4CC">Slow Craft</text>
  <line x1="72" y1="420" x2="210" y2="420" stroke="#C96F4B" stroke-width="4"/>
  <text x="72" y="485" font-family="Georgia, serif" font-size="24" fill="#CFD8DF">Five essays on attention,</text>
  <text x="72" y="520" font-family="Georgia, serif" font-size="24" fill="#CFD8DF">paper, and enduring tools.</text>
  <text x="72" y="790" font-family="Helvetica, sans-serif" font-size="22" font-weight="bold" letter-spacing="3" fill="#F7F5F0">JULIAN MERCER</text>
</svg>`)}`;

export const SAMPLE_SPECS: SampleSpec[] = [
  {
    id: 'sha256_9bf29abda61a5505d21f151d_13559',
    url: '/samples/field-guide-light.pdf',
    fileName: 'field-guide-light.pdf',
    mime: 'application/pdf',
    title: 'A Field Guide to Quiet Reading',
    author: 'Clara Hollis',
    format: 'pdf',
    fileSize: 13559,
    pageCount: 8,
    wordCount: 920,
    coverAccent: '#15423B',
    coverDataUrl: PDF_COVER_SVG,
  },
  {
    id: 'sha256_f9a2b007fb99dcf0ace59687_7101',
    url: '/samples/notes-on-craft.epub',
    fileName: 'notes-on-craft.epub',
    mime: 'application/epub+zip',
    title: 'Notes on Slow Craft',
    author: 'Julian Mercer',
    format: 'epub',
    fileSize: 7101,
    wordCount: 680,
    coverAccent: '#233548',
    coverDataUrl: EPUB_COVER_SVG,
  },
  {
    id: 'sha256_3185c491885ce7c84d45e20b_2226',
    url: '/samples/letters-from-a-study.txt',
    fileName: 'letters-from-a-study.txt',
    mime: 'text/plain',
    title: 'Letters from a Quiet Study',
    author: 'Elena Vance',
    format: 'txt',
    fileSize: 2226,
    wordCount: 365,
    coverAccent: '#5A3229',
  },
];

export async function loadSampleFile(spec: SampleSpec): Promise<File> {
  const res = await fetch(spec.url);
  if (!res.ok) throw new Error(`Could not load sample file: ${spec.fileName}`);
  const blob = await res.blob();
  return new File([blob], spec.fileName, { type: spec.mime });
}

/**
 * Synchronous deterministic sample records so the shelf renders on Frame 1 with zero layout shift
 * and zero blocking PDF worker startup until the reader opens a book.
 */
export function getInitialSampleRecords(): BookRecord[] {
  const now = Date.now();
  return SAMPLE_SPECS.map((spec, idx) => ({
    id: spec.id,
    title: spec.title,
    author: spec.author,
    format: spec.format,
    fileName: spec.fileName,
    fileSize: spec.fileSize,
    pageCount: spec.pageCount,
    wordCount: spec.wordCount,
    coverDataUrl: spec.coverDataUrl,
    coverAccent: spec.coverAccent,
    isOfflineSaved: false,
    isSample: true,
    sampleUrl: spec.url,
    addedAt: now - (idx + 1) * 60_000,
    lastOpenedAt: now - (idx + 1) * 3_600_000,
  }));
}
