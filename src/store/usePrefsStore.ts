import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AiSettings,
  BackupPayload,
  FontFamilyId,
  PageLayout,
  PdfFitMode,
  ReadingMode,
  ThemeId,
} from '../types';
import { applyThemeToDocument, resolveTheme } from '../lib/themes';

interface PrefsState {
  themeId: ThemeId;
  customBg: string;
  customText: string;
  // Recommended PDF plan default: Georgia 20px, line height 1.8
  fontFamily: FontFamilyId;
  fontSize: number;
  lineHeight: number;
  marginX: number; // px max padding / measure control
  readingMode: ReadingMode;
  pageLayout: PageLayout;
  // PDF controls
  pdfFitMode: PdfFitMode;
  pdfZoom: number; // 0.5..3.0
  pdfNightMode: boolean;
  pdfOriginalColors: boolean;
  // UI prefs
  shelfView: 'covers' | 'list';
  samplesSeeded: boolean;
  showSamples: boolean;
  // Optional Phase 3 AI settings (off by default, local only)
  ai: AiSettings;

  setThemeId: (themeId: ThemeId) => void;
  setCustomColors: (bg: string, text: string) => void;
  setFontFamily: (font: FontFamilyId) => void;
  setFontSize: (size: number) => void;
  setLineHeight: (lh: number) => void;
  setMarginX: (margin: number) => void;
  setReadingMode: (mode: ReadingMode) => void;
  setPageLayout: (layout: PageLayout) => void;
  setPdfFitMode: (mode: PdfFitMode) => void;
  setPdfZoom: (zoom: number) => void;
  setPdfNightMode: (on: boolean) => void;
  setPdfOriginalColors: (original: boolean) => void;
  setShelfView: (view: 'covers' | 'list') => void;
  setSamplesSeeded: (seeded: boolean) => void;
  setShowSamples: (show: boolean) => void;
  updateAiSettings: (patch: Partial<AiSettings>) => void;
  resetTypography: () => void;
  applyBackupPreferences: (prefs: NonNullable<BackupPayload['preferences']>) => void;
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set, get) => ({
      themeId: 'light',
      customBg: '#F6F3EC',
      customText: '#23201B',
      fontFamily: 'georgia',
      fontSize: 20,
      lineHeight: 1.8,
      marginX: 36,
      readingMode: 'scroll',
      pageLayout: 'single',
      pdfFitMode: 'width',
      pdfZoom: 1,
      pdfNightMode: false,
      pdfOriginalColors: false,
      shelfView: 'covers',
      samplesSeeded: false,
      showSamples: true,
      ai: {
        enabled: false,
        endpoint: 'http://ubuntu-laptop.local:11434/v1/chat/completions',
        model: 'qwen2.5:7b',
        apiKey: '',
      },

      setThemeId: (themeId) => {
        const s = get();
        const isDarkTheme =
          themeId === 'dark' || themeId === 'pure-black' || themeId === 'warm-night';
        set({
          themeId,
          // Gently align PDF night mode when switching directly to a dark theme
          pdfNightMode: isDarkTheme ? true : themeId === 'custom' ? s.pdfNightMode : false,
        });
        applyThemeToDocument(resolveTheme(themeId, s.customBg, s.customText));
      },

      setCustomColors: (customBg, customText) => {
        set({ customBg, customText, themeId: 'custom' });
        applyThemeToDocument(resolveTheme('custom', customBg, customText));
      },

      setFontFamily: (fontFamily) => set({ fontFamily }),
      setFontSize: (fontSize) => set({ fontSize: Math.min(34, Math.max(14, fontSize)) }),
      setLineHeight: (lineHeight) =>
        set({ lineHeight: Math.min(2.4, Math.max(1.2, Math.round(lineHeight * 10) / 10)) }),
      setMarginX: (marginX) => set({ marginX: Math.min(120, Math.max(16, marginX)) }),
      setReadingMode: (readingMode) => set({ readingMode }),
      setPageLayout: (pageLayout) => set({ pageLayout }),
      setPdfFitMode: (pdfFitMode) => set({ pdfFitMode }),
      setPdfZoom: (pdfZoom) =>
        set({
          pdfFitMode: 'custom',
          pdfZoom: Math.min(3, Math.max(0.5, Math.round(pdfZoom * 100) / 100)),
        }),
      setPdfNightMode: (pdfNightMode) => set({ pdfNightMode }),
      setPdfOriginalColors: (pdfOriginalColors) => set({ pdfOriginalColors }),
      setShelfView: (shelfView) => set({ shelfView }),
      setSamplesSeeded: (samplesSeeded) => set({ samplesSeeded }),
      setShowSamples: (showSamples) => set({ showSamples }),
      updateAiSettings: (patch) => set((s) => ({ ai: { ...s.ai, ...patch } })),
      resetTypography: () => set({ fontFamily: 'georgia', fontSize: 20, lineHeight: 1.8, marginX: 36 }),
      applyBackupPreferences: (p) => {
        set({
          themeId: p.themeId,
          customBg: p.customBg,
          customText: p.customText,
          fontFamily: p.fontFamily,
          fontSize: p.fontSize,
          lineHeight: p.lineHeight,
          marginX: p.marginX,
          readingMode: p.readingMode,
          pageLayout: p.pageLayout ?? 'single',
          pdfFitMode: p.pdfFitMode,
          pdfZoom: p.pdfZoom,
          pdfNightMode: p.pdfNightMode,
          pdfOriginalColors: p.pdfOriginalColors,
        });
        applyThemeToDocument(resolveTheme(p.themeId, p.customBg, p.customText));
      },
    }),
    {
      name: 'folio-reader-prefs-v1',
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyThemeToDocument(resolveTheme(state.themeId, state.customBg, state.customText));
        }
      },
    },
  ),
);
