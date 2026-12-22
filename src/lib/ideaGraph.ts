import type { BookRecord, HighlightRecord } from '../types';

export interface GraphNode {
  id: string;
  label: string;
  kind: 'book' | 'concept' | 'highlight';
  x: number;
  y: number;
  radius: number;
  color: string;
  bookId?: string;
  highlight?: HighlightRecord;
  meta?: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  weight: number;
}

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'always', 'among', 'because', 'before',
  'being', 'below', 'between', 'books', 'could', 'every', 'first', 'found', 'great',
  'having', 'itself', 'large', 'little', 'might', 'never', 'other', 'place', 'point',
  'quiet', 'right', 'shall', 'should', 'since', 'small', 'still', 'study', 'their',
  'there', 'these', 'thing', 'think', 'those', 'through', 'under', 'until', 'using',
  'where', 'which', 'while', 'without', 'world', 'would', 'years', 'reader', 'reading',
  'page', 'pages', 'chapter', 'words', 'means', 'often', 'becomes', 'within', 'across',
]);

function extractTerms(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
  return words;
}

export function buildKnowledgeGraph(
  books: BookRecord[],
  highlights: HighlightRecord[],
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const bookMap = new Map(books.map((b) => [b.id, b]));
  const conceptCounts = new Map<string, Set<string>>();
  const highlightTerms = new Map<string, string[]>();

  for (const h of highlights) {
    const rawTerms = [
      ...(h.tags ?? []).map((t) => t.toLowerCase().trim()),
      ...extractTerms(`${h.quote} ${h.note ?? ''}`),
    ];
    const unique = Array.from(new Set(rawTerms)).slice(0, 6);
    highlightTerms.set(h.id, unique);
    for (const term of unique) {
      if (!conceptCounts.has(term)) conceptCounts.set(term, new Set());
      conceptCounts.get(term)!.add(h.id);
    }
  }

  // Pick strongest concepts (appear in >= 2 highlights, or top 8 if library is young)
  const rankedConcepts = Array.from(conceptCounts.entries())
    .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .filter(([, set]) => (highlights.length >= 4 ? set.size >= 2 : set.size >= 1));

  const activeBookIds = Array.from(
    new Set(highlights.map((h) => h.bookId).filter((id) => bookMap.has(id))),
  );
  const includedBooks =
    activeBookIds.length > 0
      ? activeBookIds.map((id) => bookMap.get(id)!)
      : books.slice(0, 4);

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  const cx = 420;
  const cy = 260;

  // Inner ring: concept nodes
  const conceptRadius = rankedConcepts.length <= 2 ? 0 : 108;
  rankedConcepts.forEach(([term, set], idx) => {
    const angle = (idx / Math.max(1, rankedConcepts.length)) * Math.PI * 2 - Math.PI / 2;
    nodes.push({
      id: `concept:${term}`,
      label: term.charAt(0).toUpperCase() + term.slice(1),
      kind: 'concept',
      x: cx + Math.cos(angle) * conceptRadius,
      y: cy + Math.sin(angle) * conceptRadius,
      radius: 16 + Math.min(12, set.size * 3),
      color: '#155B51',
      meta: `${set.size} passage${set.size === 1 ? '' : 's'}`,
    });
  });

  // Outer ring: books
  const bookOrbitX = 295;
  const bookOrbitY = 185;
  includedBooks.forEach((book, idx) => {
    const angle = (idx / Math.max(1, includedBooks.length)) * Math.PI * 2 - Math.PI / 3;
    nodes.push({
      id: `book:${book.id}`,
      label: book.title.length > 26 ? `${book.title.slice(0, 24)}…` : book.title,
      kind: 'book',
      x: cx + Math.cos(angle) * bookOrbitX,
      y: cy + Math.sin(angle) * bookOrbitY,
      radius: 26,
      color: book.coverAccent ?? '#233548',
      bookId: book.id,
      meta: `${book.format.toUpperCase()} · ${highlights.filter((h) => h.bookId === book.id).length} notes`,
    });
  });

  // Satellite highlights around their book
  const byBook = new Map<string, HighlightRecord[]>();
  for (const h of highlights) {
    if (!byBook.has(h.bookId)) byBook.set(h.bookId, []);
    byBook.get(h.bookId)!.push(h);
  }

  for (const [bookId, list] of byBook.entries()) {
    const bookNode = nodes.find((n) => n.id === `book:${bookId}`);
    if (!bookNode) continue;
    const capped = list.slice(0, 6);
    capped.forEach((h, i) => {
      const baseAngle = Math.atan2(bookNode.y - cy, bookNode.x - cx);
      const spread = (i - (capped.length - 1) / 2) * 0.42;
      const angle = baseAngle + spread;
      const dist = 62;
      const nx = Math.max(36, Math.min(804, bookNode.x + Math.cos(angle) * dist));
      const ny = Math.max(36, Math.min(484, bookNode.y + Math.sin(angle) * dist));
      const short = h.quote.length > 32 ? `${h.quote.slice(0, 30)}…` : h.quote;
      nodes.push({
        id: `hl:${h.id}`,
        label: short,
        kind: 'highlight',
        x: nx,
        y: ny,
        radius: 9,
        color:
          h.color === 'amber'
            ? '#CA8A04'
            : h.color === 'sage'
              ? '#248258'
              : h.color === 'sky'
                ? '#2563EB'
                : h.color === 'rose'
                  ? '#BE123C'
                  : '#7C3AED',
        bookId,
        highlight: h,
        meta: `${Math.round(h.percentage)}% through book`,
      });
      edges.push({ from: `book:${bookId}`, to: `hl:${h.id}`, weight: 1 });

      const terms = highlightTerms.get(h.id) ?? [];
      for (const [term] of rankedConcepts) {
        if (terms.includes(term)) {
          edges.push({ from: `hl:${h.id}`, to: `concept:${term}`, weight: 1.5 });
        }
      }
    });
  }

  return { nodes, edges };
}
