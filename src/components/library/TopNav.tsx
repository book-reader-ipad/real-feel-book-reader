import {
  BookOpen,
  BarChart3,
  Network,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Moon,
  Sun,
} from 'lucide-react';
import { FolioLogo } from '../brand/FolioLogo';
import { useUiStore } from '../../store/useUiStore';
import { usePrefsStore } from '../../store/usePrefsStore';
import { resolveTheme } from '../../lib/themes';
import type { ActiveAppView } from '../../types';

interface TopNavProps {
  onOpenFilePicker: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveAppView; label: string; icon: typeof BookOpen }> = [
  { id: 'library', label: 'Library', icon: BookOpen },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
  { id: 'ideas', label: 'Ideas', icon: Network },
];

export function TopNav({ onOpenFilePicker }: TopNavProps) {
  const activeView = useUiStore((s) => s.activeView);
  const setActiveView = useUiStore((s) => s.setActiveView);
  const openSettings = useUiStore((s) => s.openSettings);
  const themeId = usePrefsStore((s) => s.themeId);
  const customBg = usePrefsStore((s) => s.customBg);
  const customText = usePrefsStore((s) => s.customText);
  const setThemeId = usePrefsStore((s) => s.setThemeId);

  const currentTheme = resolveTheme(themeId, customBg, customText);

  const cycleLightDark = () => {
    setThemeId(currentTheme.isDark ? 'light' : 'warm-night');
  };

  return (
    <header className="glass-bar sticky top-0 z-40 safe-top safe-px">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => setActiveView('library')}
          className="press-scale flex items-center gap-2.5 rounded-xl pr-2 text-left"
        >
          <FolioLogo size={30} />
          <div className="leading-none">
            <div className="font-display text-[19px] font-semibold tracking-[-0.02em]">
              Folio
            </div>
            <div
              className="mt-0.5 hidden text-[10px] font-medium tracking-[0.04em] sm:block"
              style={{ color: 'var(--app-muted)' }}
            >
              PRIVATE READER
            </div>
          </div>
        </button>

        {/* Center Segmented Nav */}
        <nav
          aria-label="Primary"
          className="flex items-center gap-0.5 rounded-full p-1"
          style={{
            backgroundColor: 'rgba(127, 127, 127, 0.09)',
            border: '1px solid var(--app-border)',
          }}
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveView(id)}
                className="press-scale flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium sm:px-3.5"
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
        </nav>

        {/* Right Utilities */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => openSettings('privacy')}
            className="press-scale hover-surface hidden items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium lg:inline-flex"
            style={{
              color: 'var(--app-accent)',
              backgroundColor: 'var(--app-accent-soft)',
            }}
            title="Zero uploads — everything stays on this device"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>On-device</span>
          </button>

          <button
            type="button"
            onClick={cycleLightDark}
            className="press-scale hover-subtle flex h-9 w-9 items-center justify-center rounded-full"
            style={{ color: 'var(--chrome-text)' }}
            aria-label={currentTheme.isDark ? 'Switch to light theme' : 'Switch to warm night theme'}
            title={currentTheme.isDark ? 'Light theme' : 'Warm night theme'}
          >
            {currentTheme.isDark ? <Sun className="h-[17px] w-[17px]" /> : <Moon className="h-[17px] w-[17px]" />}
          </button>

          <button
            type="button"
            onClick={() => openSettings('privacy')}
            className="press-scale hover-subtle flex h-9 w-9 items-center justify-center rounded-full"
            style={{ color: 'var(--chrome-text)' }}
            aria-label="Storage, backup, and settings"
            title="Settings & Backup"
          >
            <SlidersHorizontal className="h-[17px] w-[17px]" />
          </button>

          <button
            type="button"
            onClick={onOpenFilePicker}
            className="press-scale inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-white shadow-sm sm:px-4"
            style={{ backgroundColor: 'var(--app-accent)' }}
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            <span className="hidden sm:inline">Open Book</span>
            <span className="sm:hidden">Open</span>
          </button>
        </div>
      </div>
    </header>
  );
}
