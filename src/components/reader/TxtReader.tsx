import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { usePrefsStore } from '../../store/usePrefsStore';
import { useLibraryStore } from '../../store/useLibraryStore';
import { FONT_STACKS, HIGHLIGHT_COLORS, resolveTheme } from '../../lib/themes';
import { BookSpreadFlip, type BookSpreadFlipHandle } from './BookSpreadFlip';
import type {
  BookRecord,
  HighlightRecord,
  ReadingProgressRecord,
  SearchResult,
  TocItem,
} from '../../types';
import type { ReaderHandle } from './PdfReader';

interface TxtReaderProps {
  book: BookRecord;
  buffer: ArrayBuffer;
  initialProgress?: ReadingProgressRecord;
  onLocationChange: (loc: {
    percentage: number;
    label: string;
    txtCharOffset: number;
    txtLength: number;
  }) => void;
  onTocLoaded: (toc: TocItem[]) => void;
  onSelection: (info: {
    text: string;
    x: number;
    y: number;
    txtStart: number;
    txtEnd: number;
    percentage: number;
  } | null) => void;
  onCenterTap: () => void;
}

interface ParagraphBlock {
  index: number;
  startOffset: number;
  endOffset: number;
  text: string;
  isHeading: boolean;
}

function parsePlainText(raw: string): ParagraphBlock[] {
  const normalized = raw.replace(/\r\n/g, '\n');
  const blocks: ParagraphBlock[] = [];
  const regex = /\n{2,}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  const pushBlock = (start: number, end: number) => {
    const slice = normalized.slice(start, end);
    const trimmed = slice.trim();
    if (!trimmed) return;
    const leadWs = slice.indexOf(trimmed);
    const realStart = start + Math.max(0, leadWs);
    const realEnd = realStart + trimmed.length;
    const isHeading =
      trimmed.length <= 72 &&
      !trimmed.endsWith('.') &&
      (/^(chapter\s+\w+|part\s+\w+|[IVXLC]+\.\s+)/i.test(trimmed) || idx === 0);
    blocks.push({
      index: idx++,
      startOffset: realStart,
      endOffset: realEnd,
      text: trimmed,
      isHeading,
    });
  };

  while ((match = regex.exec(normalized)) !== null) {
    pushBlock(lastIndex, match.index);
    lastIndex = match.index + match[0].length;
  }
  pushBlock(lastIndex, normalized.length);
  return blocks;
}

function renderHighlightedText(
  text: string,
  paraStart: number,
  paraEnd: number,
  highlights: HighlightRecord[],
  isDark: boolean,
) {
  const overlapping = highlights
    .filter(
      (h) =>
        typeof h.txtStart === 'number' &&
        typeof h.txtEnd === 'number' &&
        h.txtEnd > paraStart &&
        h.txtStart < paraEnd,
    )
    .sort((a, b) => (a.txtStart ?? 0) - (b.txtStart ?? 0));

  if (overlapping.length === 0) return text;

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (const h of overlapping) {
    const s = Math.max(0, (h.txtStart ?? 0) - paraStart);
    const e = Math.min(text.length, (h.txtEnd ?? 0) - paraStart);
    if (e <= s || s < cursor) continue;
    if (s > cursor) parts.push(text.slice(cursor, s));
    const palette = HIGHLIGHT_COLORS[h.color];
    parts.push(
      <mark
        key={h.id}
        data-hl-id={h.id}
        className="rounded-[3px] px-0.5 text-inherit"
        style={{ backgroundColor: isDark ? palette.bgDark : palette.bgLight }}
      >
        {text.slice(s, e)}
      </mark>,
    );
    cursor = e;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

export const TxtReader = forwardRef<ReaderHandle, TxtReaderProps>(function TxtReader(
  { book, buffer, initialProgress, onLocationChange, onTocLoaded, onSelection, onCenterTap },
  ref,
) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<BookSpreadFlipHandle>(null);
  const paraRefs = useRef<Record<number, HTMLElement | null>>({});
  const spreadRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const initialRef = useRef(initialProgress);
  const restoredRef = useRef(false);
  const selTimerRef = useRef<number | undefined>(undefined);

  const themeId = usePrefsStore((s) => s.themeId);
  const customBg = usePrefsStore((s) => s.customBg);
  const customText = usePrefsStore((s) => s.customText);
  const fontFamily = usePrefsStore((s) => s.fontFamily);
  const fontSize = usePrefsStore((s) => s.fontSize);
  const lineHeight = usePrefsStore((s) => s.lineHeight);
  const marginX = usePrefsStore((s) => s.marginX);
  const readingMode = usePrefsStore((s) => s.readingMode);
  const pageLayout = usePrefsStore((s) => s.pageLayout);

  const allHighlights = useLibraryStore((s) => s.highlights);
  const bookHighlights = useMemo(
    () => allHighlights.filter((h) => h.bookId === book.id),
    [allHighlights, book.id],
  );

  const rawText = useMemo(() => {
    const decoder = new TextDecoder('utf-8', { fatal: false });
    return decoder.decode(buffer).replace(/\r\n/g, '\n');
  }, [buffer]);

  const paragraphs = useMemo(() => parsePlainText(rawText), [rawText]);
  const totalLen = Math.max(1, rawText.length);
  const currentOffsetRef = useRef(initialProgress?.txtCharOffset ?? 0);
  const [pageIdx, setPageIdx] = useState(0);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  });

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const theme = resolveTheme(themeId, customBg, customText);
  const fontCss = FONT_STACKS[fontFamily]?.css ?? FONT_STACKS.georgia.css;
  const effectiveSpread = pageLayout === 'spread' && viewport.w >= 760;

  // Compute page slot dimensions for physical book spread & single-page 3D flip
  const slotSize = useMemo(() => {
    const padX = Math.max(24, Math.min(56, viewport.w * 0.04));
    const maxH = Math.max(420, Math.min(820, viewport.h - (readingMode === 'paginated' ? 168 : 140)));
    if (effectiveSpread) {
      const singleW = Math.round(Math.min(560, (viewport.w - padX * 2 - 28) / 2));
      return { w: Math.max(300, singleW), h: Math.round(maxH) };
    }
    const singleW = Math.round(Math.min(720, viewport.w - padX * 2));
    return { w: Math.max(280, singleW), h: Math.round(maxH) };
  }, [viewport, effectiveSpread, readingMode]);

  // Adaptive page chunking scaled with fontSize, lineHeight, and slot height so pages feel balanced
  const pages = useMemo(() => {
    const linesPerPage = Math.max(8, Math.floor((slotSize.h - 110) / (fontSize * lineHeight)));
    const charsPerLine = Math.max(26, Math.floor((slotSize.w - 64) / (fontSize * 0.54)));
    const charBudget = Math.max(280, Math.min(1800, Math.round(linesPerPage * charsPerLine * 0.78)));

    const out: ParagraphBlock[][] = [];
    let bucket: ParagraphBlock[] = [];
    let chars = 0;
    for (const p of paragraphs) {
      const cost = p.text.length + (p.isHeading ? 120 : 60);
      if (bucket.length > 0 && chars + cost > charBudget) {
        out.push(bucket);
        bucket = [];
        chars = 0;
      }
      bucket.push(p);
      chars += cost;
    }
    if (bucket.length > 0) out.push(bucket);
    return out;
  }, [paragraphs, slotSize, fontSize, lineHeight]);

  // Group pages into facing spreads: [p0, p1], [p2, p3], ...
  const spreads = useMemo(() => {
    const list: Array<[number | null, number | null]> = [];
    for (let i = 0; i < pages.length; i += 2) {
      list.push([i, i + 1 < pages.length ? i + 1 : null]);
    }
    return list;
  }, [pages.length]);

  const currentSpreadIdx = Math.floor(pageIdx / 2);

  useEffect(() => {
    const toc: TocItem[] = paragraphs
      .filter((p) => p.isHeading)
      .map((p) => ({
        id: `txt-h-${p.index}`,
        label: p.text,
        txtOffset: p.startOffset,
        level: p.index === 0 ? 0 : 1,
      }));
    onTocLoaded(toc);
  }, [paragraphs, onTocLoaded]);

  const reportPagePos = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(Math.max(0, pages.length - 1), idx));
      const off = pages[clamped]?.[0]?.startOffset ?? 0;
      currentOffsetRef.current = off;
      const label = effectiveSpread
        ? (() => {
            const sIdx = Math.floor(clamped / 2);
            const [l, r] = spreads[sIdx] ?? [clamped, null];
            if (l !== null && r !== null) return `Pages ${l + 1}–${r + 1} of ${pages.length}`;
            return `Page ${(l ?? r ?? 0) + 1} of ${pages.length}`;
          })()
        : `Page ${clamped + 1} of ${Math.max(1, pages.length)}`;
      onLocationChange({
        percentage: (off / totalLen) * 100,
        label,
        txtCharOffset: off,
        txtLength: totalLen,
      });
    },
    [pages, spreads, effectiveSpread, totalLen, onLocationChange],
  );

  const scrollToOffset = useCallback(
    (offset: number, behavior: ScrollBehavior = 'auto') => {
      const clamped = Math.max(0, Math.min(totalLen, offset));
      currentOffsetRef.current = clamped;

      if (readingMode === 'paginated' || effectiveSpread) {
        const foundPage = Math.max(
          0,
          pages.findIndex((pg) => pg.length > 0 && pg[pg.length - 1].endOffset >= clamped),
        );
        setPageIdx(foundPage);
        if (readingMode === 'scroll' && effectiveSpread) {
          const sIdx = Math.floor(foundPage / 2);
          const node = spreadRefs.current[sIdx];
          if (node && scrollerRef.current) {
            scrollerRef.current.scrollTo({ top: Math.max(0, node.offsetTop - 24), behavior });
          }
        }
        reportPagePos(foundPage);
        return;
      }

      const targetPara = paragraphs.find((p) => p.endOffset >= clamped) ?? paragraphs[0];
      if (targetPara && scrollerRef.current) {
        const node = paraRefs.current[targetPara.index];
        if (node) {
          scrollerRef.current.scrollTo({ top: Math.max(0, node.offsetTop - 92), behavior });
        }
      }
      const pct = (clamped / totalLen) * 100;
      onLocationChange({
        percentage: pct,
        label: `${Math.round(pct)}% · Paragraph`,
        txtCharOffset: clamped,
        txtLength: totalLen,
      });
    },
    [paragraphs, pages, readingMode, effectiveSpread, totalLen, reportPagePos, onLocationChange],
  );

  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const savedOffset = initialRef.current?.txtCharOffset ?? 0;
    requestAnimationFrame(() => scrollToOffset(savedOffset, 'auto'));
  }, [scrollToOffset]);

  const handleScroll = () => {
    if (readingMode !== 'scroll') return;
    const scroller = scrollerRef.current;
    if (!scroller) return;

    if (effectiveSpread) {
      const probeY = scroller.scrollTop + Math.min(200, scroller.clientHeight * 0.3);
      let foundSpread = 0;
      for (let i = 0; i < spreads.length; i++) {
        const node = spreadRefs.current[i];
        if (!node) continue;
        if (probeY >= node.offsetTop && probeY <= node.offsetTop + node.offsetHeight + 40) {
          foundSpread = i;
          break;
        }
        if (node.offsetTop > probeY) break;
        foundSpread = i;
      }
      const firstPg = spreads[foundSpread]?.[0] ?? 0;
      if (firstPg !== pageIdx) {
        setPageIdx(firstPg);
        reportPagePos(firstPg);
      }
      return;
    }

    const probeY = scroller.scrollTop + 120;
    let offset = 0;
    for (const p of paragraphs) {
      const node = paraRefs.current[p.index];
      if (!node) continue;
      if (node.offsetTop + node.offsetHeight >= probeY) {
        offset = p.startOffset;
        break;
      }
      offset = p.endOffset;
    }
    if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 24) {
      offset = totalLen;
    }
    currentOffsetRef.current = offset;
    const pct = (offset / totalLen) * 100;
    onLocationChange({
      percentage: Math.min(100, pct),
      label: `${Math.round(pct)}% · Paragraph`,
      txtCharOffset: offset,
      txtLength: totalLen,
    });
  };

  useImperativeHandle(ref, () => ({
    prev: () => {
      if (readingMode === 'paginated') {
        flipRef.current?.turnBackward();
      } else if (effectiveSpread) {
        const target = Math.max(0, (currentSpreadIdx - 1) * 2);
        setPageIdx(target);
        const node = spreadRefs.current[Math.floor(target / 2)];
        if (node && scrollerRef.current) {
          scrollerRef.current.scrollTo({ top: Math.max(0, node.offsetTop - 24), behavior: 'smooth' });
        }
        reportPagePos(target);
      } else if (scrollerRef.current) {
        scrollerRef.current.scrollBy({
          top: -scrollerRef.current.clientHeight * 0.85,
          behavior: 'smooth',
        });
      }
    },
    next: () => {
      if (readingMode === 'paginated') {
        flipRef.current?.turnForward();
      } else if (effectiveSpread) {
        const target = Math.min(Math.max(0, (spreads.length - 1) * 2), (currentSpreadIdx + 1) * 2);
        setPageIdx(target);
        const node = spreadRefs.current[Math.floor(target / 2)];
        if (node && scrollerRef.current) {
          scrollerRef.current.scrollTo({ top: Math.max(0, node.offsetTop - 24), behavior: 'smooth' });
        }
        reportPagePos(target);
      } else if (scrollerRef.current) {
        scrollerRef.current.scrollBy({
          top: scrollerRef.current.clientHeight * 0.85,
          behavior: 'smooth',
        });
      }
    },
    scrubToPercent: (percent) => scrollToOffset(Math.round((percent / 100) * totalLen), 'auto'),
    jumpToToc: (item) => {
      if (item.txtOffset !== undefined) scrollToOffset(item.txtOffset, 'auto');
    },
    jumpToPage: (pg) => {
      const idx = Math.max(0, Math.min(pages.length - 1, pg - 1));
      setPageIdx(idx);
      reportPagePos(idx);
    },
    jumpToProgress: (spec) => {
      if (spec.txtCharOffset !== undefined) scrollToOffset(spec.txtCharOffset, 'auto');
      else scrollToOffset(Math.round((spec.percentage / 100) * totalLen), 'auto');
    },
    search: async (query) => {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      const lower = rawText.toLowerCase();
      const hits: SearchResult[] = [];
      let pos = lower.indexOf(q);
      while (pos !== -1 && hits.length < 50) {
        const start = Math.max(0, pos - 40);
        const end = Math.min(rawText.length, pos + q.length + 52);
        const snippet = `${start > 0 ? '…' : ''}${rawText
          .slice(start, end)
          .replace(/\s+/g, ' ')}${end < rawText.length ? '…' : ''}`;
        const matchStart = snippet.toLowerCase().indexOf(q);
        hits.push({
          id: `txt-hit-${pos}`,
          snippet,
          matchStart: Math.max(0, matchStart),
          matchEnd: matchStart >= 0 ? matchStart + q.length : 0,
          label: `Char ${pos.toLocaleString()}`,
          txtOffset: pos,
          percentage: (pos / totalLen) * 100,
        });
        pos = lower.indexOf(q, pos + q.length);
      }
      return hits;
    },
    getCurrentLocation: () => ({
      percentage: (currentOffsetRef.current / totalLen) * 100,
      label:
        readingMode === 'paginated' || effectiveSpread
          ? `Page ${pageIdx + 1} of ${Math.max(1, pages.length)}`
          : `${Math.round((currentOffsetRef.current / totalLen) * 100)}%`,
    }),
  }));

  // Exact DOM-range character offset calculation (works on iPad Safari touch selection too!)
  const captureDomSelection = useCallback(() => {
    const sel = window.getSelection();
    const txt = sel?.toString().trim() ?? '';
    if (txt.length < 2 || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const findParaEl = (node: Node): HTMLElement | null => {
      const el = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
      return el?.closest('[data-para-start]') ?? null;
    };
    const startPara = findParaEl(range.startContainer);
    const endPara = findParaEl(range.endContainer);
    if (!startPara || !endPara) return;

    let finalStart = -1;
    let finalEnd = -1;
    try {
      const preStart = document.createRange();
      preStart.selectNodeContents(startPara);
      preStart.setEnd(range.startContainer, range.startOffset);
      finalStart = Number(startPara.dataset.paraStart) + preStart.toString().length;

      const preEnd = document.createRange();
      preEnd.selectNodeContents(endPara);
      preEnd.setEnd(range.endContainer, range.endOffset);
      finalEnd = Number(endPara.dataset.paraStart) + preEnd.toString().length;
    } catch {
      return;
    }

    if (finalStart < 0 || finalEnd <= finalStart) return;
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    onSelection({
      text: txt,
      x: rect.left + rect.width / 2,
      y: rect.top,
      txtStart: finalStart,
      txtEnd: finalEnd,
      percentage: (finalStart / totalLen) * 100,
    });
  }, [totalLen, onSelection]);

  useEffect(() => {
    const onSelectionChange = () => {
      window.clearTimeout(selTimerRef.current);
      selTimerRef.current = window.setTimeout(captureDomSelection, 260);
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      window.clearTimeout(selTimerRef.current);
      document.removeEventListener('selectionchange', onSelectionChange);
    };
  }, [captureDomSelection]);

  const renderBlock = (p: ParagraphBlock, compact = false) => {
    const content = renderHighlightedText(
      p.text,
      p.startOffset,
      p.endOffset,
      bookHighlights,
      theme.isDark,
    );
    if (p.isHeading) {
      return (
        <h2
          key={p.index}
          data-para-start={p.startOffset}
          ref={(el) => {
            if (!compact) paraRefs.current[p.index] = el;
          }}
          className={
            p.index === 0
              ? 'mb-5 text-[1.55em] font-semibold leading-[1.18] tracking-[-0.02em]'
              : 'mb-3 mt-6 text-[1.2em] font-semibold leading-[1.26] tracking-[-0.015em]'
          }
        >
          {content}
        </h2>
      );
    }
    return (
      <p
        key={p.index}
        data-para-start={p.startOffset}
        ref={(el) => {
          if (!compact) paraRefs.current[p.index] = el;
        }}
        className="mb-[1.02em] whitespace-pre-wrap"
      >
        {content}
      </p>
    );
  };

  const renderTxtPageFace = (idx: number | null, side: 'left' | 'right') => {
    if (idx === null || !pages[idx]) {
      return (
        <div
          className="flex h-full w-full items-center justify-center"
          style={{ backgroundColor: theme.bg, color: theme.text, opacity: 0.16 }}
        >
          <div className="h-[80%] w-[74%] rounded-sm border border-current" />
        </div>
      );
    }
    const blocks = pages[idx];
    return (
      <div
        className="flex h-full w-full flex-col justify-between overflow-hidden"
        style={{
          backgroundColor: theme.bg,
          color: theme.text,
          fontFamily: fontCss,
          fontSize: `${fontSize}px`,
          lineHeight,
          paddingTop: '34px',
          paddingBottom: '26px',
          paddingLeft: side === 'left' ? `${Math.max(28, marginX)}px` : '44px',
          paddingRight: side === 'right' ? `${Math.max(28, marginX)}px` : '44px',
        }}
      >
        {/* Running book header */}
        <div
          className="mb-3 flex shrink-0 items-center justify-between text-[10px] font-sans uppercase tracking-[0.14em]"
          style={{ opacity: 0.44 }}
        >
          <span className="truncate">{side === 'left' ? book.author : book.title}</span>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          {blocks.map((b) => renderBlock(b, true))}
        </div>

        <div
          className={`tabular-nums mt-3 shrink-0 font-sans text-[11px] font-medium ${
            side === 'left' ? 'text-left' : 'text-right'
          }`}
          style={{ opacity: 0.48 }}
        >
          {idx + 1}
        </div>
      </div>
    );
  };

  const commitFlip = useCallback(
    (delta: 1 | -1) => {
      if (effectiveSpread) {
        const nextIdx = Math.max(0, Math.min(spreads.length - 1, currentSpreadIdx + delta));
        const targetPg = spreads[nextIdx]?.[0] ?? 0;
        setPageIdx(targetPg);
        reportPagePos(targetPg);
      } else {
        const targetPg = Math.max(0, Math.min(pages.length - 1, pageIdx + delta));
        setPageIdx(targetPg);
        reportPagePos(targetPg);
      }
    },
    [effectiveSpread, spreads, currentSpreadIdx, pages.length, pageIdx, reportPagePos],
  );

  // Type 2: Realistic 3D page turn (2-page spread OR single leaf)
  if (readingMode === 'paginated') {
    const curSpread = spreads[currentSpreadIdx] ?? [0, null];
    const nxtSpread = spreads[currentSpreadIdx + 1] ?? [null, null];
    const prvSpread = spreads[currentSpreadIdx - 1] ?? [null, null];
    return (
      <div
        className="flex h-full w-full items-center justify-center overflow-hidden px-4 pb-20 pt-16"
        style={{
          backgroundColor: theme.isDark ? '#0E0D0C' : '#E7E3D9',
          transition: 'background-color 280ms ease',
        }}
        onMouseUp={captureDomSelection}
      >
        {effectiveSpread ? (
          <BookSpreadFlip
            ref={flipRef}
            layout="spread"
            pageWidth={slotSize.w}
            pageHeight={slotSize.h}
            canGoPrev={currentSpreadIdx > 0}
            canGoNext={currentSpreadIdx < spreads.length - 1}
            onCommitNext={() => commitFlip(1)}
            onCommitPrev={() => commitFlip(-1)}
            onCenterTap={onCenterTap}
            paperBg={theme.bg}
            coverTint={book.coverAccent ?? '#2A2724'}
            currentLeft={renderTxtPageFace(curSpread[0], 'left')}
            currentRight={renderTxtPageFace(curSpread[1], 'right')}
            nextLeft={renderTxtPageFace(nxtSpread[0], 'left')}
            nextRight={renderTxtPageFace(nxtSpread[1], 'right')}
            prevLeft={renderTxtPageFace(prvSpread[0], 'left')}
            prevRight={renderTxtPageFace(prvSpread[1], 'right')}
          />
        ) : (
          <BookSpreadFlip
            ref={flipRef}
            layout="single"
            pageWidth={slotSize.w}
            pageHeight={slotSize.h}
            canGoPrev={pageIdx > 0}
            canGoNext={pageIdx < pages.length - 1}
            onCommitNext={() => commitFlip(1)}
            onCommitPrev={() => commitFlip(-1)}
            onCenterTap={onCenterTap}
            paperBg={theme.bg}
            coverTint={book.coverAccent ?? '#2A2724'}
            currentLeft={null}
            currentRight={renderTxtPageFace(pageIdx, 'right')}
            nextLeft={null}
            nextRight={renderTxtPageFace(pageIdx + 1 < pages.length ? pageIdx + 1 : null, 'right')}
            prevLeft={null}
            prevRight={renderTxtPageFace(pageIdx - 1 >= 0 ? pageIdx - 1 : null, 'right')}
          />
        )}
      </div>
    );
  }

  // Type 1: Two-page open book spreads scrolled vertically
  if (effectiveSpread) {
    return (
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        onMouseUp={captureDomSelection}
        onClick={(e) => {
          const sel = window.getSelection()?.toString().trim();
          if (sel) return;
          const frac = e.clientX / Math.max(1, window.innerWidth);
          if (frac >= 0.22 && frac <= 0.78) onCenterTap();
        }}
        className="scroll-contain h-full w-full overflow-x-auto pb-28 pt-20"
        style={{
          backgroundColor: theme.isDark ? '#0E0D0C' : '#E7E3D9',
          transition: 'background-color 280ms ease',
        }}
      >
        <div className="mx-auto flex flex-col items-center gap-10 px-6">
          {spreads.map(([lIdx, rIdx], idx) => (
            <div
              key={idx}
              ref={(el) => {
                spreadRefs.current[idx] = el;
              }}
              className="book-spread-board p-[6px] sm:p-[8px]"
              style={{
                backgroundColor: book.coverAccent ?? '#2A2724',
                borderRadius: '11px',
              }}
            >
              <div
                className="book-spread-edges relative grid grid-cols-2 rounded-[5px]"
                style={{
                  width: `${slotSize.w * 2}px`,
                  height: `${slotSize.h}px`,
                  backgroundColor: theme.bg,
                }}
              >
                <div className="relative overflow-hidden rounded-l-[4px]">
                  {renderTxtPageFace(lIdx, 'left')}
                </div>
                <div className="relative overflow-hidden rounded-r-[4px]">
                  {renderTxtPageFace(rIdx, 'right')}
                </div>
                <div aria-hidden="true" className="book-spine-gutter" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Standard Vertical Single-Column Reading
  return (
    <div
      ref={scrollerRef}
      onScroll={handleScroll}
      onMouseUp={captureDomSelection}
      onClick={(e) => {
        const sel = window.getSelection()?.toString().trim();
        if (sel) return;
        const frac = e.clientX / Math.max(1, window.innerWidth);
        if (frac >= 0.2 && frac <= 0.8) onCenterTap();
      }}
      className="scroll-contain h-full w-full"
      style={{
        backgroundColor: theme.bg,
        color: theme.text,
        transition: 'background-color 280ms ease, color 280ms ease',
      }}
    >
      <article
        className="mx-auto min-h-full pb-32 pt-24"
        style={{
          fontFamily: fontCss,
          fontSize: `${fontSize}px`,
          lineHeight,
          maxWidth: `min(100%, ${Math.min(920, 680 + marginX * 2)}px)`,
          paddingLeft: `${Math.max(20, marginX)}px`,
          paddingRight: `${Math.max(20, marginX)}px`,
        }}
      >
        {paragraphs.map((p) => renderBlock(p, false))}
      </article>
    </div>
  );
});
