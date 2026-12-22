import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export interface BookSpreadFlipHandle {
  /** Trigger a realistic 3D page turn programmatically (arrow keys, buttons, Space). */
  turnForward: () => void;
  turnBackward: () => void;
  isTurning: () => boolean;
}

interface BookSpreadFlipProps {
  /** Width & height of ONE single page slot inside the book. */
  pageWidth: number;
  pageHeight: number;
  /** 'spread' shows two side-by-side pages like an open book; 'single' shows one page with 3D leaf curl. */
  layout: 'spread' | 'single';
  canGoPrev: boolean;
  canGoNext: boolean;
  /** Called once the turning leaf finishes landing (0ms flicker handoff). */
  onCommitNext: () => void;
  onCommitPrev: () => void;
  /** Disable drag-to-turn when Apple Pencil ink mode or text selection is active. */
  dragDisabled?: boolean;
  onCenterTap?: () => void;
  /** Paper backdrop color matching active reading theme. */
  paperBg?: string;
  /** Static cover/board accent tint behind outer margins. */
  coverTint?: string;
  /** Current spread slots */
  currentLeft: ReactNode;
  currentRight: ReactNode;
  /** Adjacent spread slots revealed under & on the back of the turning leaf */
  nextLeft: ReactNode;
  nextRight: ReactNode;
  prevLeft: ReactNode;
  prevRight: ReactNode;
}

interface TurnState {
  dir: 'next' | 'prev';
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Physical 3D page-turn engine inspired by real hardcover books & Apple Books.
 * - Zero React re-renders during pointer drag: drives transform & directional shadows directly via refs.
 * - True double-sided turning leaf (rotateY 0 -> -180deg) with front/back faces, specular light sweep,
 *   progressive spine cast shadow onto the opposite page, and slight Z-lift as the leaf arcs overhead.
 * - Interruptible: velocity-aware release decides complete vs cancel smoothly from current angle.
 */
export const BookSpreadFlip = forwardRef<BookSpreadFlipHandle, BookSpreadFlipProps>(
  function BookSpreadFlip(
    {
      pageWidth,
      pageHeight,
      layout,
      canGoPrev,
      canGoNext,
      onCommitNext,
      onCommitPrev,
      dragDisabled = false,
      onCenterTap,
      paperBg = '#FFFFFF',
      coverTint = '#2B2825',
      currentLeft,
      currentRight,
      nextLeft,
      nextRight,
      prevLeft,
      prevRight,
    },
    ref,
  ) {
    const [turn, setTurn] = useState<TurnState | null>(null);
    const turnRef = useRef<TurnState | null>(null);
    const reducedTimerRef = useRef<number | undefined>(undefined);
    const leafRef = useRef<HTMLDivElement>(null);
    const leafFrontShadeRef = useRef<HTMLDivElement>(null);
    const leafBackShadeRef = useRef<HTMLDivElement>(null);
    const oppositeShadowRef = useRef<HTMLDivElement>(null);
    const revealShadowRef = useRef<HTMLDivElement>(null);
    const progressRef = useRef(0); // 0 = flat at start, 1 = fully landed at target
    const animRafRef = useRef<number | null>(null);
    const pendingCommitRef = useRef<'next' | 'prev' | null>(null);
    const dragRef = useRef<{
      pointerId: number;
      startX: number;
      startY: number;
      lastX: number;
      lastTime: number;
      velocity: number;
      dir: 'next' | 'prev' | null;
      dragging: boolean;
    } | null>(null);

    const stopAnim = () => {
      if (animRafRef.current !== null) {
        cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
      if (reducedTimerRef.current !== undefined) {
        window.clearTimeout(reducedTimerRef.current);
        reducedTimerRef.current = undefined;
      }
    };

    useEffect(() => () => stopAnim(), []);

    // Keep DOM refs visually synchronized with normalized progress p in [0, 1]
    const paintProgress = useCallback(
      (dir: 'next' | 'prev', p: number) => {
        progressRef.current = p;
        const leaf = leafRef.current;
        if (!leaf) return;

        const clamped = Math.max(0, Math.min(1, p));
        // Subtle lift off the desk peaking at 90 degrees for physical realism
        const sinP = Math.sin(clamped * Math.PI);
        const angle = dir === 'next' ? -180 * clamped : 180 * clamped;
        const liftZ = layout === 'spread' ? sinP * 26 : sinP * 18;
        const subtleScale = 1 + sinP * 0.012;

        leaf.style.transform = `translate3d(0, 0, ${liftZ.toFixed(1)}px) rotateY(${angle.toFixed(2)}deg) scale(${subtleScale.toFixed(4)})`;

        // Front face darkens gently as it tilts away from overhead light toward 90°
        if (leafFrontShadeRef.current) {
          const frontShade = Math.max(0, Math.sin(Math.min(0.5, clamped) * Math.PI)) * 0.34;
          const sheenPos = dir === 'next' ? (1 - clamped) * 100 : clamped * 100;
          leafFrontShadeRef.current.style.opacity = frontShade.toFixed(3);
          leafFrontShadeRef.current.style.background =
            dir === 'next'
              ? `linear-gradient(90deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,${(0.32 * sinP).toFixed(3)}) ${Math.max(8, sheenPos - 14)}%, rgba(255,255,255,${(0.24 * sinP).toFixed(3)}) ${sheenPos}%, rgba(0,0,0,0.12) 100%)`
              : `linear-gradient(270deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,${(0.32 * sinP).toFixed(3)}) ${Math.max(8, sheenPos - 14)}%, rgba(255,255,255,${(0.24 * sinP).toFixed(3)}) ${sheenPos}%, rgba(0,0,0,0.12) 100%)`;
        }

        // Back face emerges from shadow past 90° and brightens flat onto opposite side
        if (leafBackShadeRef.current) {
          const backPhase = Math.max(0, (clamped - 0.5) * 2); // 0 at 90°, 1 at 180°
          const backShade = (1 - backPhase) * 0.32;
          leafBackShadeRef.current.style.opacity = backShade.toFixed(3);
          leafBackShadeRef.current.style.background =
            dir === 'next'
              ? 'linear-gradient(270deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.1) 55%, rgba(255,255,255,0.12) 100%)'
              : 'linear-gradient(90deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.1) 55%, rgba(255,255,255,0.12) 100%)';
        }

        // Dynamic cast shadow sweeping across the newly revealed page underneath
        if (revealShadowRef.current) {
          const revealOpacity = Math.max(0, 1 - clamped * 1.15) * 0.42;
          revealShadowRef.current.style.opacity = revealOpacity.toFixed(3);
          revealShadowRef.current.style.transform =
            dir === 'next'
              ? `translate3d(${(-clamped * 32).toFixed(1)}%, 0, 0)`
              : `translate3d(${(clamped * 32).toFixed(1)}%, 0, 0)`;
        }

        // Dynamic shadow cast onto the opposite static page as the leaf lands
        if (oppositeShadowRef.current) {
          const oppOpacity = sinP * 0.32;
          oppositeShadowRef.current.style.opacity = oppOpacity.toFixed(3);
        }
      },
      [layout],
    );

    const finishTurn = useCallback(
      (dir: 'next' | 'prev', commit: boolean) => {
        stopAnim();
        pendingCommitRef.current = null;
        turnRef.current = null;
        progressRef.current = 0;
        if (commit) {
          if (dir === 'next') onCommitNext();
          else onCommitPrev();
        }
        setTurn(null);
      },
      [onCommitNext, onCommitPrev],
    );

    const animateTo = useCallback(
      (dir: 'next' | 'prev', target: 0 | 1, durationMs: number) => {
        stopAnim();
        if (prefersReducedMotion()) {
          // Gentle immediate commit on reduced motion
          reducedTimerRef.current = window.setTimeout(
            () => finishTurn(dir, target === 1),
            target === 1 ? 120 : 0,
          );
          return;
        }
        const startP = progressRef.current;
        const delta = target - startP;
        if (Math.abs(delta) < 0.005) {
          finishTurn(dir, target === 1);
          return;
        }
        const startTime = performance.now();
        // Smooth physical deceleration mimicking paper settling against the binding
        const easePaper = (t: number) => 1 - Math.pow(1 - t, 3.2);

        const tick = (now: number) => {
          const elapsed = now - startTime;
          const t = Math.min(1, elapsed / Math.max(120, durationMs));
          paintProgress(dir, startP + delta * easePaper(t));
          if (t < 1) {
            animRafRef.current = requestAnimationFrame(tick);
          } else {
            animRafRef.current = null;
            finishTurn(dir, target === 1);
          }
        };
        animRafRef.current = requestAnimationFrame(tick);
      },
      [finishTurn, paintProgress],
    );

    // Run queued programmatic turn animation after leaf DOM mounts
    useEffect(() => {
      if (!turn) return;
      paintProgress(turn.dir, progressRef.current);
      if (pendingCommitRef.current === turn.dir) {
        pendingCommitRef.current = null;
        requestAnimationFrame(() => {
          animateTo(turn.dir, 1, layout === 'spread' ? 560 : 460);
        });
      }
    }, [turn, paintProgress, animateTo, layout]);

    const triggerTurn = useCallback(
      (dir: 'next' | 'prev') => {
        if (dir === 'next' && !canGoNext) return;
        if (dir === 'prev' && !canGoPrev) return;
        // If a previous turn is mid-flight, finish it cleanly before starting next (rapid-tap safe!)
        if (turnRef.current) {
          const active = turnRef.current.dir;
          stopAnim();
          if (active === 'next') onCommitNext();
          else onCommitPrev();
          turnRef.current = null;
          progressRef.current = 0;
        }
        progressRef.current = 0;
        pendingCommitRef.current = dir;
        turnRef.current = { dir };
        setTurn({ dir });
      },
      [canGoNext, canGoPrev, onCommitNext, onCommitPrev],
    );

    useImperativeHandle(ref, () => ({
      turnForward: () => triggerTurn('next'),
      turnBackward: () => triggerTurn('prev'),
      isTurning: () => Boolean(turnRef.current),
    }));

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragDisabled) return;
      if ((e.target as HTMLElement).closest('button, input, a')) return;
      // Don't hijack right-click
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      stopAnim();
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastTime: performance.now(),
        velocity: 0,
        dir: null,
        dragging: false,
      };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const d = dragRef.current;
      if (!d || d.pointerId !== e.pointerId || dragDisabled) return;

      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      const now = performance.now();
      const dt = Math.max(1, now - d.lastTime);
      d.velocity = (e.clientX - d.lastX) / dt; // px/ms
      d.lastX = e.clientX;
      d.lastTime = now;

      if (!d.dragging) {
        if (Math.abs(dx) < 10 || Math.abs(dy) > Math.abs(dx)) return;
        const dir: 'next' | 'prev' = dx < 0 ? 'next' : 'prev';
        if ((dir === 'next' && !canGoNext) || (dir === 'prev' && !canGoPrev)) return;
        d.dragging = true;
        d.dir = dir;
        e.currentTarget.setPointerCapture(e.pointerId);
        turnRef.current = { dir };
        progressRef.current = 0;
        pendingCommitRef.current = null;
        setTurn({ dir });
      }

      if (d.dir) {
        const span = Math.max(200, pageWidth * (layout === 'spread' ? 1.55 : 0.95));
        const raw = d.dir === 'next' ? -dx / span : dx / span;
        paintProgress(d.dir, Math.max(0, Math.min(1, raw)));
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      const d = dragRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      dragRef.current = null;

      if (d.dragging && d.dir) {
        const p = progressRef.current;
        const towardComplete = d.dir === 'next' ? -d.velocity : d.velocity;
        const shouldCommit = p > 0.38 || towardComplete > 0.32;
        const remain = shouldCommit ? 1 - p : p;
        const duration = Math.max(180, Math.min(480, Math.round(remain * 520)));
        animateTo(d.dir, shouldCommit ? 1 : 0, duration);
        return;
      }

      // It was a tap / click (not a drag)
      const sel = window.getSelection()?.toString().trim();
      if (sel) return;
      const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
      if (dist > 10) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const frac = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (frac < 0.28) triggerTurn('prev');
      else if (frac > 0.72) triggerTurn('next');
      else onCenterTap?.();
    };

    const totalW = layout === 'spread' ? pageWidth * 2 : pageWidth;
    const isNext = turn?.dir === 'next';
    const isPrev = turn?.dir === 'prev';

    // Static base slots underneath the turning leaf
    const baseLeftContent = isPrev ? prevLeft : currentLeft;
    const baseRightContent = isNext ? nextRight : currentRight;

    // For single-page mode, only render one slot with a spine on the left edge
    if (layout === 'single') {
      const singleBase = isNext ? nextRight : isPrev ? prevRight : currentRight;
      return (
        <div
          className="book-spread-stage flex h-full w-full items-center justify-center select-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: dragDisabled ? 'none' : 'pan-y' }}
        >
          <div
            className="book-spread-board relative"
            style={{
              width: `${pageWidth}px`,
              height: `${pageHeight}px`,
              backgroundColor: paperBg,
              transformStyle: 'preserve-3d',
            }}
          >
            {/* Base page revealed beneath */}
            <div className="absolute inset-0 overflow-hidden rounded-lg">
              {singleBase}
              {turn && (
                <div
                  ref={revealShadowRef}
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.08) 42%, transparent 80%)',
                    opacity: 0,
                  }}
                />
              )}
            </div>

            {/* Single turning leaf anchored to left binding edge */}
            {turn && (
              <div
                ref={leafRef}
                className="flip-leaf-3d pointer-events-none absolute inset-0 z-30"
                style={{
                  transformOrigin: 'left center',
                }}
              >
                <div
                  className="flip-face rounded-lg shadow-2xl"
                  style={{ backgroundColor: paperBg }}
                >
                  {isNext ? currentRight : prevRight}
                  <div ref={leafFrontShadeRef} className="pointer-events-none absolute inset-0" />
                </div>
                <div
                  className="flip-face flip-face-back rounded-lg"
                  style={{ backgroundColor: paperBg }}
                >
                  <div ref={leafBackShadeRef} className="pointer-events-none absolute inset-0" />
                </div>
              </div>
            )}

            {/* Subtle left binding crease */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 top-0 z-20 w-5 rounded-l-lg"
              style={{
                background:
                  'linear-gradient(90deg, rgba(0,0,0,0.16) 0%, rgba(0,0,0,0.04) 55%, transparent 100%)',
              }}
            />
          </div>
        </div>
      );
    }

    // Two-page open physical hardcover spread
    return (
      <div
        className="book-spread-stage flex h-full w-full items-center justify-center"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: dragDisabled ? 'none' : 'pan-y' }}
      >
        {/* Subtle hardcover leather/cloth outer rim */}
        <div
          className="book-spread-board relative p-[6px] sm:p-[8px]"
          style={{
            backgroundColor: coverTint,
            borderRadius: '11px',
          }}
        >
          <div
            className="book-spread-edges relative grid grid-cols-2 rounded-[5px]"
            style={{
              width: `${totalW}px`,
              height: `${pageHeight}px`,
              backgroundColor: paperBg,
              transformStyle: 'preserve-3d',
            }}
          >
            {/* Base LEFT page */}
            <div className="relative h-full w-full overflow-hidden rounded-l-[4px]">
              {baseLeftContent}
              {isPrev && (
                <div
                  ref={revealShadowRef}
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(270deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.08) 42%, transparent 78%)',
                    opacity: 0,
                  }}
                />
              )}
              {isNext && (
                <div
                  ref={oppositeShadowRef}
                  className="pointer-events-none absolute inset-0 bg-black"
                  style={{ opacity: 0 }}
                />
              )}
            </div>

            {/* Base RIGHT page */}
            <div className="relative h-full w-full overflow-hidden rounded-r-[4px]">
              {baseRightContent}
              {isNext && (
                <div
                  ref={revealShadowRef}
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.08) 42%, transparent 78%)',
                    opacity: 0,
                  }}
                />
              )}
              {isPrev && (
                <div
                  ref={oppositeShadowRef}
                  className="pointer-events-none absolute inset-0 bg-black"
                  style={{ opacity: 0 }}
                />
              )}
            </div>

            {/* Turning double-sided physical paper leaf anchored at center spine crease */}
            {turn && (
              <div
                ref={leafRef}
                className="flip-leaf-3d pointer-events-none absolute top-0 bottom-0 z-30"
                style={{
                  width: '50%',
                  left: isNext ? '50%' : '0%',
                  transformOrigin: isNext ? 'left center' : 'right center',
                }}
              >
                {/* Front face (side visible before crossing 90°) */}
                <div
                  className={`flip-face ${isNext ? 'rounded-r-[4px]' : 'rounded-l-[4px]'}`}
                  style={{
                    backgroundColor: paperBg,
                    boxShadow: isNext
                      ? '10px 0 30px -10px rgba(0,0,0,0.34)'
                      : '-10px 0 30px -10px rgba(0,0,0,0.34)',
                  }}
                >
                  {isNext ? currentRight : currentLeft}
                  <div ref={leafFrontShadeRef} className="pointer-events-none absolute inset-0" />
                </div>

                {/* Back face (side revealed past 90°, landing onto the opposite side) */}
                <div
                  className={`flip-face flip-face-back ${
                    isNext ? 'rounded-l-[4px]' : 'rounded-r-[4px]'
                  }`}
                  style={{
                    backgroundColor: paperBg,
                    boxShadow: isNext
                      ? '-10px 0 30px -10px rgba(0,0,0,0.34)'
                      : '10px 0 30px -10px rgba(0,0,0,0.34)',
                  }}
                >
                  {isNext ? nextLeft : prevRight}
                  <div ref={leafBackShadeRef} className="pointer-events-none absolute inset-0" />
                </div>
              </div>
            )}

            {/* Curved center spine crease shadow */}
            <div aria-hidden="true" className="book-spine-gutter" />
          </div>
        </div>
      </div>
    );
  },
);
