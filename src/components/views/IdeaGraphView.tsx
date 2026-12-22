import { useMemo, useState } from 'react';
import { Network, Sparkles, RotateCw, Trash2, ArrowUpRight, Layers } from 'lucide-react';
import type { BookRecord, FlashcardRecord, HighlightRecord } from '../../types';
import { buildKnowledgeGraph, type GraphNode } from '../../lib/ideaGraph';
import { useUiStore } from '../../store/useUiStore';
import { usePrefsStore } from '../../store/usePrefsStore';

interface IdeaGraphViewProps {
  books: BookRecord[];
  highlights: HighlightRecord[];
  flashcards: FlashcardRecord[];
  onOpenBook: (book: BookRecord) => void;
  onDeleteFlashcard: (id: string) => void;
}

export function IdeaGraphView({
  books,
  highlights,
  flashcards,
  onOpenBook,
  onDeleteFlashcard,
}: IdeaGraphViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flippedCardIds, setFlippedCardIds] = useState<Set<string>>(new Set());
  const openSettings = useUiStore((s) => s.openSettings);
  const aiEnabled = usePrefsStore((s) => s.ai.enabled);

  const { nodes, edges } = useMemo(
    () => buildKnowledgeGraph(books, highlights),
    [books, highlights],
  );

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const selectedNode: GraphNode | undefined = selectedId ? nodeMap.get(selectedId) : undefined;

  const connectedIds = useMemo(() => {
    if (!selectedId) return new Set<string>();
    const set = new Set<string>([selectedId]);
    for (const e of edges) {
      if (e.from === selectedId) set.add(e.to);
      if (e.to === selectedId) set.add(e.from);
    }
    return set;
  }, [selectedId, edges]);

  const toggleCard = (id: string) => {
    setFlippedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <main className="mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p
            className="text-[11px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: 'var(--app-accent)' }}
          >
            Local Knowledge Graph
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-medium tracking-[-0.025em] sm:text-4xl">
            Ideas Across Books
          </h1>
          <p className="mt-2 max-w-xl text-sm" style={{ color: 'var(--app-muted)' }}>
            Recurring concepts and tags link your highlights automatically right on this device —
            no AI server required. Enable optional local Qwen anytime in Settings for summaries
            and flashcards.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openSettings('ai')}
          className="press-scale inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--app-accent-soft)',
            color: 'var(--app-accent)',
          }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{aiEnabled ? 'AI Companion Active' : 'Configure Optional AI'}</span>
        </button>
      </div>

      {/* Interactive Knowledge Graph */}
      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <div
          className="paper-grain relative overflow-hidden rounded-3xl p-4"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
          }}
        >
          <div className="mb-2 flex items-center justify-between px-2">
            <div className="flex items-center gap-3 text-[11px]" style={{ color: 'var(--app-muted)' }}>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#233548]" /> Books
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#155B51]" /> Concepts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#CA8A04]" /> Highlights
              </span>
            </div>
            {selectedId && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-[11px] font-medium"
                style={{ color: 'var(--app-accent)' }}
              >
                Reset focus
              </button>
            )}
          </div>

          <svg viewBox="0 0 840 520" className="h-[360px] w-full sm:h-[440px]">
            {/* Edges */}
            {edges.map((e, idx) => {
              const a = nodeMap.get(e.from);
              const b = nodeMap.get(e.to);
              if (!a || !b) return null;
              const active =
                !selectedId || (connectedIds.has(e.from) && connectedIds.has(e.to));
              return (
                <line
                  key={idx}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={e.weight > 1 ? '#155B51' : 'currentColor'}
                  strokeOpacity={active ? (e.weight > 1 ? 0.42 : 0.2) : 0.05}
                  strokeWidth={e.weight > 1 ? 1.8 : 1.1}
                />
              );
            })}

            {/* Nodes */}
            {nodes.map((n) => {
              const active = !selectedId || connectedIds.has(n.id);
              const isSelected = selectedId === n.id;
              return (
                <g
                  key={n.id}
                  onClick={() => setSelectedId(isSelected ? null : n.id)}
                  style={{ cursor: 'pointer', opacity: active ? 1 : 0.28 }}
                >
                  {isSelected && (
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={n.radius + 7}
                      fill="none"
                      stroke="var(--app-accent)"
                      strokeWidth="2"
                      strokeOpacity="0.65"
                    />
                  )}
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={n.radius}
                    fill={n.color}
                    fillOpacity={n.kind === 'concept' ? 0.16 : 0.92}
                    stroke={n.color}
                    strokeWidth={n.kind === 'concept' ? 1.8 : 1}
                  />
                  {n.kind !== 'highlight' && (
                    <text
                      x={n.x}
                      y={n.kind === 'book' ? n.y + n.radius + 16 : n.y + 4}
                      textAnchor="middle"
                      fontSize={n.kind === 'book' ? 11 : 10.5}
                      fontWeight={600}
                      fill="var(--chrome-text)"
                    >
                      {n.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {highlights.length === 0 && (
            <div
              className="pointer-events-none absolute inset-x-6 bottom-6 rounded-2xl px-4 py-3 text-center text-xs"
              style={{
                backgroundColor: 'var(--chrome-bg)',
                backdropFilter: 'blur(12px)',
                border: '1px solid var(--app-border)',
                color: 'var(--app-muted)',
              }}
            >
              Highlight passages in your books (and add tags) to watch concepts weave across your
              library automatically.
            </div>
          )}
        </div>

        {/* Selected Node Inspector */}
        <aside
          className="rounded-3xl p-6"
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
          }}
        >
          {selectedNode ? (
            <div>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em]"
                style={{
                  backgroundColor: 'var(--app-accent-soft)',
                  color: 'var(--app-accent)',
                }}
              >
                {selectedNode.kind}
              </span>
              <h2 className="font-display mt-3 text-2xl font-medium leading-snug">
                {selectedNode.kind === 'highlight' && selectedNode.highlight
                  ? `“${selectedNode.highlight.quote}”`
                  : selectedNode.label}
              </h2>
              {selectedNode.meta && (
                <p className="mt-1.5 text-xs" style={{ color: 'var(--app-muted)' }}>
                  {selectedNode.meta}
                </p>
              )}
              {selectedNode.highlight?.note && (
                <div
                  className="mt-4 rounded-2xl p-3.5 text-xs leading-relaxed"
                  style={{ backgroundColor: 'rgba(127,127,127,0.08)' }}
                >
                  {selectedNode.highlight.note}
                </div>
              )}
              {selectedNode.kind === 'concept' && (
                <div className="mt-4 space-y-2">
                  <p
                    className="text-[10.5px] font-semibold uppercase tracking-[0.12em]"
                    style={{ color: 'var(--app-muted)' }}
                  >
                    Connected Passages
                  </p>
                  {Array.from(connectedIds)
                    .map((cid) => nodeMap.get(cid))
                    .filter((n): n is GraphNode => Boolean(n && n.kind === 'highlight' && n.highlight))
                    .map((hn) => (
                      <button
                        key={hn.id}
                        type="button"
                        onClick={() => setSelectedId(hn.id)}
                        className="press-scale hover-subtle block w-full rounded-xl p-2.5 text-left text-[11.5px] leading-relaxed"
                        style={{
                          backgroundColor: 'rgba(127,127,127,0.07)',
                          borderLeft: `3px solid ${hn.color}`,
                        }}
                      >
                        “{hn.highlight!.quote.slice(0, 120)}
                        {hn.highlight!.quote.length > 120 ? '…' : ''}”
                      </button>
                    ))}
                </div>
              )}
              {selectedNode.bookId && (
                <button
                  type="button"
                  onClick={() => {
                    const b = books.find((x) => x.id === selectedNode.bookId);
                    if (b) onOpenBook(b);
                  }}
                  className="press-scale mt-5 inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--app-accent)' }}
                >
                  <span>Open source book</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: 'var(--app-accent-soft)',
                  color: 'var(--app-accent)',
                }}
              >
                <Network className="h-6 w-6" />
              </div>
              <h2 className="font-display mt-4 text-xl font-medium">Inspect any thread</h2>
              <p
                className="mt-2 max-w-[26ch] text-xs leading-relaxed"
                style={{ color: 'var(--app-muted)' }}
              >
                Click any book, concept, or highlight dot in the graph to trace how ideas connect
                across editions.
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* Saved Flashcards Deck (Phase 3) */}
      <section className="mt-8">
        <div className="mb-4 flex items-center gap-2">
          <Layers className="h-4 w-4" style={{ color: 'var(--app-accent)' }} />
          <h2 className="font-display text-2xl font-medium">Saved Flashcards</h2>
          <span className="tabular-nums text-xs" style={{ color: 'var(--app-muted)' }}>
            {flashcards.length}
          </span>
        </div>

        {flashcards.length === 0 ? (
          <div
            className="rounded-3xl px-6 py-10 text-center text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--app-surface)',
              border: '1px solid var(--app-border)',
              color: 'var(--app-muted)',
            }}
          >
            Flashcards you generate from consented passages using the optional AI companion appear
            here, each linked back to its source quote.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {flashcards.map((card) => {
              const flipped = flippedCardIds.has(card.id);
              const bk = books.find((b) => b.id === card.bookId);
              return (
                <div
                  key={card.id}
                  className="flex flex-col justify-between rounded-2xl p-5"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    border: '1px solid var(--app-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleCard(card.id)}
                    className="flex-1 text-left"
                  >
                    <p
                      className="text-[10px] font-semibold uppercase tracking-[0.12em]"
                      style={{ color: flipped ? 'var(--app-accent)' : 'var(--app-muted)' }}
                    >
                      {flipped ? 'Answer' : 'Prompt · Tap to reveal'}
                    </p>
                    <p className="font-display mt-2.5 text-base leading-relaxed">
                      {flipped ? card.answer : card.question}
                    </p>
                    <p
                      className="mt-3 border-l-2 pl-2.5 text-[11px] italic"
                      style={{
                        borderColor: 'var(--app-border)',
                        color: 'var(--app-muted)',
                      }}
                    >
                      “{card.sourceQuote.slice(0, 90)}
                      {card.sourceQuote.length > 90 ? '…' : ''}”
                    </p>
                  </button>
                  <div className="mt-4 flex items-center justify-between pt-2">
                    <span className="truncate text-[10.5px]" style={{ color: 'var(--app-muted)' }}>
                      {bk?.title ?? 'Source book'} · {Math.round(card.sourcePercent)}%
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleCard(card.id)}
                        className="press-scale hover-subtle rounded-full p-1.5"
                        aria-label="Flip card"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFlashcard(card.id)}
                        className="press-scale hover-subtle rounded-full p-1.5 text-rose-500/80"
                        aria-label="Delete flashcard"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
