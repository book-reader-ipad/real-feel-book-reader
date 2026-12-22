import { useEffect, useRef } from 'react';
import {
  Minus,
  Plus,
  RotateCcw,
  Moon,
  Eye,
  EyeOff,
  Maximize2,
  MoveHorizontal,
  BookOpen,
  FileText,
  ArrowDown,
  BookMarked,
} from 'lucide-react';
import type { BookFormat, FontFamilyId, ThemeId } from '../../types';
import { FONT_STACKS, THEME_PRESETS } from '../../lib/themes';
import { usePrefsStore } from '../../store/usePrefsStore';
import { ContrastBadge } from '../ui/ContrastBadge';

interface AppearancePopoverProps {
  format: BookFormat;
  isFixedLayout?: boolean;
  onClose: () => void;
}

const PRESET_LIST: Array<Exclude<ThemeId, 'custom'>> = [
  'light',
  'sepia',
  'warm-night',
  'dark',
  'pure-black',
];

const MARGIN_PRESETS = [
  { label: 'Narrow', value: 20 },
  { label: 'Balanced', value: 36 },
  { label: 'Wide', value: 64 },
  { label: 'Book', value: 92 },
];

export function AppearancePopover({ format, isFixedLayout, onClose }: AppearancePopoverProps) {
  const ref = useRef<HTMLDivElement>(null);

  const themeId = usePrefsStore((s) => s.themeId);
  const customBg = usePrefsStore((s) => s.customBg);
  const customText = usePrefsStore((s) => s.customText);
  const fontFamily = usePrefsStore((s) => s.fontFamily);
  const fontSize = usePrefsStore((s) => s.fontSize);
  const lineHeight = usePrefsStore((s) => s.lineHeight);
  const marginX = usePrefsStore((s) => s.marginX);
  const readingMode = usePrefsStore((s) => s.readingMode);
  const pageLayout = usePrefsStore((s) => s.pageLayout);
  const pdfFitMode = usePrefsStore((s) => s.pdfFitMode);
  const pdfZoom = usePrefsStore((s) => s.pdfZoom);
  const pdfNightMode = usePrefsStore((s) => s.pdfNightMode);
  const pdfOriginalColors = usePrefsStore((s) => s.pdfOriginalColors);

  const setThemeId = usePrefsStore((s) => s.setThemeId);
  const setCustomColors = usePrefsStore((s) => s.setCustomColors);
  const setFontFamily = usePrefsStore((s) => s.setFontFamily);
  const setFontSize = usePrefsStore((s) => s.setFontSize);
  const setLineHeight = usePrefsStore((s) => s.setLineHeight);
  const setMarginX = usePrefsStore((s) => s.setMarginX);
  const setReadingMode = usePrefsStore((s) => s.setReadingMode);
  const setPageLayout = usePrefsStore((s) => s.setPageLayout);
  const setPdfFitMode = usePrefsStore((s) => s.setPdfFitMode);
  const setPdfZoom = usePrefsStore((s) => s.setPdfZoom);
  const setPdfNightMode = usePrefsStore((s) => s.setPdfNightMode);
  const setPdfOriginalColors = usePrefsStore((s) => s.setPdfOriginalColors);
  const resetTypography = usePrefsStore((s) => s.resetTypography);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        // Ignore click directly on the Aa button toggle
        const target = e.target as HTMLElement;
        if (target.closest('[aria-label="Appearance and reading settings"]')) return;
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const isPdf = format === 'pdf';
  const showReflowControls = format === 'txt' || (format === 'epub' && !isFixedLayout);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Appearance controls"
      className="glass-chrome popover-enter scroll-contain absolute right-0 top-12 z-50 max-h-[78dvh] w-[min(340px,calc(100vw-24px))] origin-top-right rounded-[24px] p-4 text-xs"
      style={{ color: 'var(--chrome-text)' }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Page Layout: Vertical Single vs Open Two-Page Book Spread */}
      <div className="mb-3.5">
        <p
          className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em]"
          style={{ color: 'var(--app-muted)' }}
        >
          Page Layout
        </p>
        <div
          className="grid grid-cols-2 gap-1 rounded-xl p-1"
          style={{ backgroundColor: 'rgba(127, 127, 127, 0.12)' }}
        >
          {(
            [
              { id: 'single', label: 'Single page', Icon: FileText },
              { id: 'spread', label: '2-page book', Icon: BookOpen },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = pageLayout === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPageLayout(id)}
                className="press-scale flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: active ? 'var(--app-surface)' : 'transparent',
                  color: active ? 'var(--chrome-text)' : 'var(--app-muted)',
                  boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Navigation Style: Continuous Scroll vs Realistic 3D Page Turn */}
      <div className="mb-4">
        <p
          className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em]"
          style={{ color: 'var(--app-muted)' }}
        >
          {pageLayout === 'spread' ? 'Spread Turning' : 'Reading Mode'}
        </p>
        <div
          className="grid grid-cols-2 gap-1 rounded-xl p-1"
          style={{ backgroundColor: 'rgba(127, 127, 127, 0.12)' }}
        >
          {(
            [
              { id: 'scroll', label: pageLayout === 'spread' ? 'Scroll spreads' : 'Vertical scroll', Icon: ArrowDown },
              { id: 'paginated', label: 'Page turn (3D)', Icon: BookMarked },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = readingMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setReadingMode(id)}
                className="press-scale flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: active ? 'var(--app-surface)' : 'transparent',
                  color: active ? 'var(--chrome-text)' : 'var(--app-muted)',
                  boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Theme Presets (Exact PDF Palette Specs) */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <p
            className="text-[10px] font-semibold uppercase tracking-[0.12em]"
            style={{ color: 'var(--app-muted)' }}
          >
            Theme
          </p>
          <span className="text-[11px] font-medium" style={{ color: 'var(--chrome-text)' }}>
            {themeId === 'custom' ? 'Custom' : THEME_PRESETS[themeId].name}
          </span>
        </div>

        <div className="grid grid-cols-6 gap-2">
          {PRESET_LIST.map((id) => {
            const p = THEME_PRESETS[id];
            const active = themeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setThemeId(id)}
                title={`${p.name} (${p.bg} / ${p.text})`}
                className="press-scale flex flex-col items-center gap-1"
              >
                <span
                  className="font-display flex h-10 w-full items-center justify-center rounded-xl text-[13px] font-semibold shadow-sm"
                  style={{
                    backgroundColor: p.bg,
                    color: p.text,
                    border: active
                      ? '2px solid var(--app-accent)'
                      : '1px solid rgba(127,127,127,0.28)',
                  }}
                >
                  Aa
                </span>
              </button>
            );
          })}
          {/* Custom swatch */}
          <button
            type="button"
            onClick={() => setThemeId('custom')}
            title="Custom colors with contrast check"
            className="press-scale flex flex-col items-center gap-1"
          >
            <span
              className="font-display flex h-10 w-full items-center justify-center rounded-xl text-[11px] font-semibold shadow-sm"
              style={{
                backgroundColor: customBg,
                color: customText,
                border:
                  themeId === 'custom'
                    ? '2px solid var(--app-accent)'
                    : '1px dashed rgba(127,127,127,0.45)',
              }}
            >
              +
            </span>
          </button>
        </div>

        {/* Custom Theme Color Pickers & WCAG Contrast Preview */}
        {themeId === 'custom' && (
          <div
            className="mt-3 rounded-2xl p-3"
            style={{
              backgroundColor: 'rgba(127, 127, 127, 0.08)',
              border: '1px solid var(--app-border)',
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold">Custom Palette</span>
              <ContrastBadge bg={customBg} text={customText} />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between rounded-xl px-2.5 py-1.5" style={{ backgroundColor: 'var(--app-surface)' }}>
                <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                  Paper
                </span>
                <input
                  type="color"
                  value={customBg}
                  onChange={(e) => setCustomColors(e.target.value, customText)}
                  className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
              <label className="flex items-center justify-between rounded-xl px-2.5 py-1.5" style={{ backgroundColor: 'var(--app-surface)' }}>
                <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                  Ink
                </span>
                <input
                  type="color"
                  value={customText}
                  onChange={(e) => setCustomColors(customBg, e.target.value)}
                  className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
            </div>
            <div
              className="mt-2.5 rounded-xl px-3 py-2 text-[13px] leading-relaxed"
              style={{
                backgroundColor: customBg,
                color: customText,
                fontFamily: FONT_STACKS[fontFamily]?.css,
                border: '1px solid rgba(127,127,127,0.18)',
              }}
            >
              Good typography disappears, leaving only the thought on the page.
            </div>
          </div>
        )}
      </div>

      {/* PDF-Specific Controls */}
      {isPdf && (
        <div
          className="space-y-3 border-t pt-3.5"
          style={{ borderColor: 'var(--app-border)' }}
        >
          {/* PDF Night Mode + One-tap Original Colours */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Moon className="h-3.5 w-3.5" style={{ color: 'var(--app-muted)' }} />
              <div>
                <p className="text-xs font-semibold">PDF night mode</p>
                <p className="text-[10.5px]" style={{ color: 'var(--app-muted)' }}>
                  Inverts page only, keeps UI crisp
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={pdfNightMode}
              onClick={() => setPdfNightMode(!pdfNightMode)}
              className="press-scale relative h-6 w-11 rounded-full transition-colors"
              style={{
                backgroundColor: pdfNightMode
                  ? 'var(--app-accent)'
                  : 'rgba(127,127,127,0.28)',
              }}
            >
              <span
                className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform"
                style={{
                  left: '2px',
                  transform: pdfNightMode ? 'translateX(20px)' : 'translateX(0)',
                }}
              />
            </button>
          </div>

          {pdfNightMode && (
            <button
              type="button"
              onClick={() => setPdfOriginalColors(!pdfOriginalColors)}
              className="press-scale flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: pdfOriginalColors
                  ? 'var(--app-accent)'
                  : 'var(--app-accent-soft)',
                color: pdfOriginalColors ? '#FFFFFF' : 'var(--app-accent)',
              }}
            >
              <span className="flex items-center gap-2">
                {pdfOriginalColors ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>Original colours</span>
              </span>
              <span className="text-[10.5px] opacity-85">
                {pdfOriginalColors ? 'Showing true hues' : 'Inversion active'}
              </span>
            </button>
          )}

          {/* Fit & Zoom */}
          <div>
            <p
              className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em]"
              style={{ color: 'var(--app-muted)' }}
            >
              Page Fit & Zoom
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setPdfFitMode('width')}
                className="press-scale flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
                style={{
                  backgroundColor:
                    pdfFitMode === 'width' ? 'var(--app-accent-soft)' : 'rgba(127,127,127,0.09)',
                  color: pdfFitMode === 'width' ? 'var(--app-accent)' : 'var(--chrome-text)',
                }}
              >
                <MoveHorizontal className="h-3.5 w-3.5" />
                <span>Fit width</span>
              </button>
              <button
                type="button"
                onClick={() => setPdfFitMode('page')}
                className="press-scale flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
                style={{
                  backgroundColor:
                    pdfFitMode === 'page' ? 'var(--app-accent-soft)' : 'rgba(127,127,127,0.09)',
                  color: pdfFitMode === 'page' ? 'var(--app-accent)' : 'var(--chrome-text)',
                }}
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Fit page</span>
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between rounded-xl px-2 py-1.5" style={{ backgroundColor: 'rgba(127,127,127,0.08)' }}>
              <button
                type="button"
                onClick={() => setPdfZoom(pdfZoom - 0.15)}
                className="press-scale hover-subtle flex h-7 w-9 items-center justify-center rounded-lg"
                aria-label="Zoom out"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="tabular-nums text-xs font-semibold">
                {pdfFitMode === 'custom'
                  ? `${Math.round(pdfZoom * 100)}%`
                  : pdfFitMode === 'width'
                    ? 'Auto width'
                    : 'Auto page'}
              </span>
              <button
                type="button"
                onClick={() => setPdfZoom(pdfZoom + 0.15)}
                className="press-scale hover-subtle flex h-7 w-9 items-center justify-center rounded-lg"
                aria-label="Zoom in"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reflowable EPUB & TXT Typography Controls */}
      {showReflowControls && (
        <div
          className="space-y-3.5 border-t pt-3.5"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p
                className="text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: 'var(--app-muted)' }}
              >
                Typeface
              </p>
              <button
                type="button"
                onClick={resetTypography}
                className="press-scale inline-flex items-center gap-1 text-[10.5px] font-medium"
                style={{ color: 'var(--app-accent)' }}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Georgia 20 / 1.8</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(FONT_STACKS) as FontFamilyId[]).map((id) => {
                const active = fontFamily === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFontFamily(id)}
                    className="press-scale truncate rounded-xl px-2.5 py-2 text-left text-xs font-medium"
                    style={{
                      fontFamily: FONT_STACKS[id].css,
                      backgroundColor: active
                        ? 'var(--app-accent-soft)'
                        : 'rgba(127,127,127,0.08)',
                      color: active ? 'var(--app-accent)' : 'var(--chrome-text)',
                      border: active
                        ? '1px solid var(--app-accent)'
                        : '1px solid transparent',
                    }}
                  >
                    {FONT_STACKS[id].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Size & Line Height Steppers */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p
                className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: 'var(--app-muted)' }}
              >
                Size
              </p>
              <div
                className="flex items-center justify-between rounded-xl p-1"
                style={{ backgroundColor: 'rgba(127,127,127,0.09)' }}
              >
                <button
                  type="button"
                  onClick={() => setFontSize(fontSize - 1)}
                  className="press-scale hover-subtle flex h-7 w-7 items-center justify-center rounded-lg"
                  aria-label="Decrease font size"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="tabular-nums text-xs font-semibold">{fontSize}px</span>
                <button
                  type="button"
                  onClick={() => setFontSize(fontSize + 1)}
                  className="press-scale hover-subtle flex h-7 w-7 items-center justify-center rounded-lg"
                  aria-label="Increase font size"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div>
              <p
                className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: 'var(--app-muted)' }}
              >
                Line height
              </p>
              <div
                className="flex items-center justify-between rounded-xl p-1"
                style={{ backgroundColor: 'rgba(127,127,127,0.09)' }}
              >
                <button
                  type="button"
                  onClick={() => setLineHeight(lineHeight - 0.1)}
                  className="press-scale hover-subtle flex h-7 w-7 items-center justify-center rounded-lg"
                  aria-label="Decrease line height"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="tabular-nums text-xs font-semibold">
                  {lineHeight.toFixed(1)}
                </span>
                <button
                  type="button"
                  onClick={() => setLineHeight(lineHeight + 0.1)}
                  className="press-scale hover-subtle flex h-7 w-7 items-center justify-center rounded-lg"
                  aria-label="Increase line height"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Margins */}
          <div>
            <p
              className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]"
              style={{ color: 'var(--app-muted)' }}
            >
              Margins
            </p>
            <div
              className="grid grid-cols-4 gap-1 rounded-xl p-1"
              style={{ backgroundColor: 'rgba(127,127,127,0.09)' }}
            >
              {MARGIN_PRESETS.map((m) => {
                const active = Math.abs(marginX - m.value) <= 8;
                return (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => setMarginX(m.value)}
                    className="press-scale rounded-lg py-1.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: active ? 'var(--app-surface)' : 'transparent',
                      color: active ? 'var(--chrome-text)' : 'var(--app-muted)',
                      boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {format === 'epub' && isFixedLayout && (
        <p
          className="border-t pt-3 text-[11px] leading-relaxed"
          style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
        >
          This EPUB uses a fixed layout (pre-paginated). Its original page typography and spreads
          are preserved.
        </p>
      )}
    </div>
  );
}
