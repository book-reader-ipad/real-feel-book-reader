import { useEffect, useRef, useCallback } from 'react';
import type { InkPoint, InkStrokeRecord, InkTool } from '../../types';

interface PdfInkLayerProps {
  width: number;
  height: number;
  strokes: InkStrokeRecord[];
  active: boolean;
  nightInvert: boolean;
  tool: InkTool;
  color: string;
  strokeWidth: number;
  onAddStroke: (stroke: {
    tool: 'pen' | 'highlighter';
    color: string;
    width: number;
    points: InkPoint[];
  }) => void;
  onEraseStroke: (id: string) => void;
}

function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Pick<InkStrokeRecord, 'tool' | 'color' | 'width' | 'points'>,
  width: number,
  height: number,
  nightInvert: boolean,
) {
  if (stroke.points.length === 0) return;
  const scaleFactor = width / 1000;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.color;

  if (stroke.tool === 'highlighter') {
    // Use 'screen' on dark inverted PDFs so highlights stay luminous instead of disappearing
    ctx.globalAlpha = nightInvert ? 0.36 : 0.34;
    ctx.globalCompositeOperation = nightInvert ? 'screen' : 'multiply';
  } else {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  if (stroke.points.length === 1) {
    const pt = stroke.points[0];
    ctx.fillStyle = stroke.color;
    ctx.beginPath();
    ctx.arc(
      pt.x * width,
      pt.y * height,
      Math.max(1.2, (stroke.width * scaleFactor) / 2),
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
    return;
  }

  for (let i = 1; i < stroke.points.length; i++) {
    const p0 = stroke.points[i - 1];
    const p1 = stroke.points[i];
    const pressure = stroke.tool === 'highlighter' ? 1 : 0.65 + Math.min(1, p1.p || 0.5) * 0.7;
    ctx.lineWidth = Math.max(1, stroke.width * scaleFactor * pressure);
    ctx.beginPath();
    ctx.moveTo(p0.x * width, p0.y * height);
    const mx = ((p0.x + p1.x) / 2) * width;
    const my = ((p0.y + p1.y) / 2) * height;
    ctx.quadraticCurveTo(p0.x * width, p0.y * height, mx, my);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Dual-canvas ink overlay:
 * - committedRef paints saved strokes ONLY when strokes/size/theme change
 * - liveRef paints ONLY the in-progress Apple Pencil stroke on pointermove
 * Keeps ink silky at 120Hz even with hundreds of strokes on a page.
 */
export function PdfInkLayer({
  width,
  height,
  strokes,
  active,
  nightInvert,
  tool,
  color,
  strokeWidth,
  onAddStroke,
  onEraseStroke,
}: PdfInkLayerProps) {
  const committedRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<HTMLCanvasElement>(null);
  const draftRef = useRef<InkPoint[] | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  const setupCanvas = (canvas: HTMLCanvasElement | null, w: number, h: number) => {
    if (!canvas || w <= 0 || h <= 0) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  };

  // Repaint saved strokes only when committed data or dimensions change
  useEffect(() => {
    const ctx = setupCanvas(committedRef.current, width, height);
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    for (const s of strokes) {
      drawStroke(ctx, s, width, height, nightInvert);
    }
  }, [width, height, strokes, nightInvert]);

  // Keep live canvas sized cleanly
  useEffect(() => {
    const ctx = setupCanvas(liveRef.current, width, height);
    ctx?.clearRect(0, 0, width, height);
  }, [width, height]);

  const redrawLive = useCallback(() => {
    const ctx = setupCanvas(liveRef.current, width, height);
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    if (draftRef.current && draftRef.current.length > 0 && tool !== 'eraser') {
      drawStroke(
        ctx,
        {
          tool: tool === 'highlighter' ? 'highlighter' : 'pen',
          color,
          width: strokeWidth,
          points: draftRef.current,
        },
        width,
        height,
        nightInvert,
      );
    }
  }, [width, height, tool, color, strokeWidth, nightInvert]);

  const toNorm = (e: React.PointerEvent<HTMLCanvasElement>): InkPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
    const p = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;
    return { x, y, p };
  };

  const eraseAt = (pt: InkPoint) => {
    const hitRadius = 0.028;
    for (let i = strokes.length - 1; i >= 0; i--) {
      const s = strokes[i];
      if (s.points.some((sp) => Math.hypot(sp.x - pt.x, sp.y - pt.y) < hitRadius)) {
        onEraseStroke(s.id);
        return;
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active || pointerIdRef.current !== null) return;
    e.stopPropagation();
    e.preventDefault();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNorm(e);
    if (tool === 'eraser') {
      eraseAt(pt);
      return;
    }
    draftRef.current = [pt];
    redrawLive();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active || pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    const pt = toNorm(e);
    if (tool === 'eraser') {
      eraseAt(pt);
      return;
    }
    const draft = draftRef.current;
    if (!draft) return;
    const prev = draft[draft.length - 1];
    if (prev && Math.hypot(prev.x - pt.x, prev.y - pt.y) < 0.002) return;
    draft.push(pt);
    redrawLive();
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    if (tool === 'eraser') return;
    const pts = draftRef.current;
    draftRef.current = null;
    redrawLive();
    if (pts && pts.length > 0) {
      onAddStroke({
        tool: tool === 'highlighter' ? 'highlighter' : 'pen',
        color,
        width: strokeWidth,
        points: pts,
      });
    }
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <canvas
        ref={committedRef}
        style={{ width: `${width}px`, height: `${height}px` }}
        className="pointer-events-none absolute inset-0"
      />
      <canvas
        ref={liveRef}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          touchAction: active ? 'none' : 'auto',
          cursor: active ? (tool === 'eraser' ? 'cell' : 'crosshair') : 'default',
        }}
        className={`absolute inset-0 ${active ? 'pointer-events-auto' : 'pointer-events-none'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      />
    </div>
  );
}
