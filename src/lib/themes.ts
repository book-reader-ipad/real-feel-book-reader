import { HighlightColor, ThemeId, ThemePalette } from '../types';

export const THEME_PRESETS: Record<Exclude<ThemeId, 'custom'>, ThemePalette> = {
  light: {
    id: 'light',
    name: 'Light',
    bg: '#FFFFFF',
    text: '#222222',
    chromeBg: 'rgba(247, 245, 240, 0.84)',
    chromeText: '#1A1C1E',
    muted: '#66635C',
    border: 'rgba(28, 25, 23, 0.09)',
    surface: '#F7F5F0',
    surfaceElevated: '#FFFFFF',
    accent: '#155B51',
    accentSoft: 'rgba(21, 91, 81, 0.10)',
    isDark: false,
  },
  dark: {
    id: 'dark',
    name: 'Dark',
    bg: '#121212',
    text: '#E0E0E0',
    chromeBg: 'rgba(26, 26, 28, 0.84)',
    chromeText: '#EAEAE6',
    muted: '#9A9A95',
    border: 'rgba(255, 255, 255, 0.10)',
    surface: '#161618',
    surfaceElevated: '#1F1F22',
    accent: '#4FB3A5',
    accentSoft: 'rgba(79, 179, 165, 0.16)',
    isDark: true,
  },
  'pure-black': {
    id: 'pure-black',
    name: 'Pure black',
    bg: '#000000',
    text: '#CCCCCC',
    chromeBg: 'rgba(14, 14, 15, 0.88)',
    chromeText: '#DEDEDA',
    muted: '#8A8A86',
    border: 'rgba(255, 255, 255, 0.11)',
    surface: '#080809',
    surfaceElevated: '#141416',
    accent: '#63BEB1',
    accentSoft: 'rgba(99, 190, 177, 0.15)',
    isDark: true,
  },
  sepia: {
    id: 'sepia',
    name: 'Sepia',
    bg: '#F4ECD8',
    text: '#5B4636',
    chromeBg: 'rgba(236, 226, 203, 0.86)',
    chromeText: '#403024',
    muted: '#7E6753',
    border: 'rgba(91, 70, 54, 0.14)',
    surface: '#EDE3CC',
    surfaceElevated: '#FBF6EA',
    accent: '#7A4329',
    accentSoft: 'rgba(122, 67, 41, 0.11)',
    isDark: false,
  },
  'warm-night': {
    id: 'warm-night',
    name: 'Warm night',
    bg: '#191714',
    text: '#D6C5A8',
    chromeBg: 'rgba(30, 27, 23, 0.86)',
    chromeText: '#E2D4BA',
    muted: '#9D8E75',
    border: 'rgba(214, 197, 168, 0.12)',
    surface: '#1D1A16',
    surfaceElevated: '#28241F',
    accent: '#C99A5F',
    accentSoft: 'rgba(201, 154, 95, 0.16)',
    isDark: true,
  },
};

export const HIGHLIGHT_COLORS: Record<
  HighlightColor,
  { name: string; swatch: string; bgLight: string; bgDark: string; border: string }
> = {
  amber: {
    name: 'Amber',
    swatch: '#EAB308',
    bgLight: 'rgba(250, 204, 21, 0.34)',
    bgDark: 'rgba(234, 179, 8, 0.28)',
    border: '#CA8A04',
  },
  sage: {
    name: 'Sage',
    swatch: '#34A874',
    bgLight: 'rgba(52, 168, 116, 0.26)',
    bgDark: 'rgba(52, 168, 116, 0.28)',
    border: '#248258',
  },
  sky: {
    name: 'Sky',
    swatch: '#3B82F6',
    bgLight: 'rgba(59, 130, 246, 0.23)',
    bgDark: 'rgba(96, 165, 250, 0.26)',
    border: '#2563EB',
  },
  rose: {
    name: 'Rose',
    swatch: '#E11D48',
    bgLight: 'rgba(244, 63, 94, 0.21)',
    bgDark: 'rgba(251, 113, 133, 0.25)',
    border: '#BE123C',
  },
  lavender: {
    name: 'Lavender',
    swatch: '#8B5CF6',
    bgLight: 'rgba(139, 92, 246, 0.22)',
    bgDark: 'rgba(167, 139, 250, 0.26)',
    border: '#7C3AED',
  },
};

export const INK_SWATCHES = [
  { label: 'Obsidian', value: '#1B2026' },
  { label: 'Teal Ink', value: '#155B51' },
  { label: 'Oxblood', value: '#9B2C2C' },
  { label: 'Cobalt', value: '#1D4ED8' },
  { label: 'Amber', value: '#D97706' },
];

export const HIGHLIGHTER_SWATCHES = [
  { label: 'Sun', value: '#FACC15' },
  { label: 'Mint', value: '#34D399' },
  { label: 'Sky', value: '#60A5FA' },
  { label: 'Coral', value: '#FB7185' },
];

export const FONT_STACKS: Record<string, { label: string; css: string; sample: string }> = {
  georgia: {
    label: 'Georgia',
    css: 'Georgia, "Times New Roman", serif',
    sample: 'Classic reading serif',
  },
  literata: {
    label: 'Literata',
    css: '"Literata", Georgia, serif',
    sample: 'Warm book typography',
  },
  newsreader: {
    label: 'Newsreader',
    css: '"Newsreader", Georgia, serif',
    sample: 'Crisp editorial serif',
  },
  'serif-system': {
    label: 'New York / Iowan',
    css: 'ui-serif, "New York", "Iowan Old Style", "Charter", Georgia, serif',
    sample: 'Apple system serif',
  },
  inter: {
    label: 'Inter',
    css: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
    sample: 'Clean humanist sans',
  },
  mono: {
    label: 'Monospace',
    css: 'ui-monospace, "SF Mono", Menlo, Monaco, monospace',
    sample: 'Fixed-width notes',
  },
};

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [255, 255, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isDarkColor(hex: string): boolean {
  return relativeLuminance(hex) < 0.28;
}

function mixHex(hexA: string, hexB: string, weightA: number): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const w = Math.max(0, Math.min(1, weightA));
  const r = Math.round(r1 * w + r2 * (1 - w));
  const g = Math.round(g1 * w + g2 * (1 - w));
  const b = Math.round(b1 * w + b2 * (1 - w));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveTheme(themeId: ThemeId, customBg: string, customText: string): ThemePalette {
  if (themeId !== 'custom') {
    return THEME_PRESETS[themeId];
  }
  const dark = isDarkColor(customBg);
  const surface = dark ? mixHex(customBg, '#FFFFFF', 0.94) : mixHex(customBg, '#000000', 0.965);
  const elevated = dark ? mixHex(customBg, '#FFFFFF', 0.89) : mixHex(customBg, '#FFFFFF', 0.45);
  const accent = dark ? '#58B9AB' : '#155B51';
  return {
    id: 'custom',
    name: 'Custom',
    bg: customBg,
    text: customText,
    chromeBg: hexToRgba(surface, 0.86),
    chromeText: customText,
    muted: hexToRgba(customText, 0.64),
    border: hexToRgba(customText, dark ? 0.14 : 0.11),
    surface,
    surfaceElevated: elevated,
    accent,
    accentSoft: hexToRgba(accent, dark ? 0.18 : 0.12),
    isDark: dark,
  };
}

export function applyThemeToDocument(theme: ThemePalette): void {
  const root = document.documentElement;
  root.style.setProperty('--reader-bg', theme.bg);
  root.style.setProperty('--reader-text', theme.text);
  root.style.setProperty('--app-bg', theme.surface);
  root.style.setProperty('--app-surface', theme.surfaceElevated);
  root.style.setProperty('--chrome-bg', theme.chromeBg);
  root.style.setProperty('--chrome-text', theme.chromeText);
  root.style.setProperty('--app-muted', theme.muted);
  root.style.setProperty('--app-border', theme.border);
  root.style.setProperty('--app-accent', theme.accent);
  root.style.setProperty('--app-accent-soft', theme.accentSoft);
  root.dataset.theme = theme.id;
  root.dataset.dark = theme.isDark ? 'true' : 'false';

  const metas = document.querySelectorAll('meta[name="theme-color"]');
  metas.forEach((m) => {
    m.setAttribute('content', theme.surface);
  });
}

export const CLOTH_COVER_PALETTES = [
  '#1B433B', // Deep Forest
  '#233548', // Archival Navy
  '#5A3229', // Oxblood Leather
  '#4B3F33', // Espresso Linen
  '#354656', // Slate Blue
  '#594426', // Aged Ochre
  '#3D2F45', // Plum Cloth
  '#2E473E', // Pine Buckram
];

export function pickCoverAccent(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return CLOTH_COVER_PALETTES[Math.abs(hash) % CLOTH_COVER_PALETTES.length];
}
