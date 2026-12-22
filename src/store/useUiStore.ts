import { create } from 'zustand';
import type {
  ActiveAppView,
  AiRequestPayload,
  BookRecord,
  DrawerTab,
  HighlightRecord,
  ToastItem,
} from '../types';
import { uid } from '../lib/hash';

const toastTimers = new Map<string, number>();

interface UiState {
  activeView: ActiveAppView;
  readerOpen: boolean;
  chromeVisible: boolean;
  appearanceOpen: boolean;
  drawerOpen: boolean;
  drawerTab: DrawerTab;
  settingsOpen: boolean;
  settingsTab: 'privacy' | 'backup' | 'ai' | 'checklist';
  inkMode: boolean;
  aiModalPayload: AiRequestPayload | null;
  missingBook: BookRecord | null;
  editingHighlight: HighlightRecord | null;
  editingBook: BookRecord | null;
  dragActive: boolean;
  toasts: ToastItem[];
  installPromptEvent: BeforeInstallPromptEvent | null;

  setActiveView: (view: ActiveAppView) => void;
  setReaderOpen: (open: boolean) => void;
  setChromeVisible: (visible: boolean) => void;
  toggleChrome: () => void;
  setAppearanceOpen: (open: boolean) => void;
  openDrawer: (tab?: DrawerTab) => void;
  closeDrawer: () => void;
  setDrawerTab: (tab: DrawerTab) => void;
  openSettings: (tab?: 'privacy' | 'backup' | 'ai' | 'checklist') => void;
  closeSettings: () => void;
  setInkMode: (on: boolean) => void;
  openAiModal: (payload: AiRequestPayload) => void;
  closeAiModal: () => void;
  setMissingBook: (book: BookRecord | null) => void;
  setEditingHighlight: (hl: HighlightRecord | null) => void;
  setEditingBook: (book: BookRecord | null) => void;
  setDragActive: (active: boolean) => void;
  pushToast: (
    message: string,
    options?: { description?: string; tone?: ToastItem['tone']; durationMs?: number },
  ) => void;
  dismissToast: (id: string) => void;
  setInstallPromptEvent: (ev: BeforeInstallPromptEvent | null) => void;
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const useUiStore = create<UiState>((set, get) => ({
  activeView: 'library',
  readerOpen: false,
  chromeVisible: true,
  appearanceOpen: false,
  drawerOpen: false,
  drawerTab: 'contents',
  settingsOpen: false,
  settingsTab: 'privacy',
  inkMode: false,
  aiModalPayload: null,
  missingBook: null,
  editingHighlight: null,
  editingBook: null,
  dragActive: false,
  toasts: [],
  installPromptEvent: null,

  setActiveView: (activeView) => set({ activeView }),
  setReaderOpen: (readerOpen) =>
    set({
      readerOpen,
      chromeVisible: true,
      appearanceOpen: false,
      drawerOpen: false,
      inkMode: false,
    }),
  setChromeVisible: (chromeVisible) =>
    set((s) => ({
      chromeVisible,
      appearanceOpen: chromeVisible ? s.appearanceOpen : false,
    })),
  toggleChrome: () =>
    set((s) => ({
      chromeVisible: !s.chromeVisible,
      appearanceOpen: false,
    })),
  setAppearanceOpen: (appearanceOpen) => set({ appearanceOpen }),
  openDrawer: (tab) =>
    set((s) => ({
      drawerOpen: true,
      drawerTab: tab ?? s.drawerTab,
      appearanceOpen: false,
    })),
  closeDrawer: () => set({ drawerOpen: false }),
  setDrawerTab: (drawerTab) => set({ drawerTab }),
  openSettings: (tab) =>
    set((s) => ({
      settingsOpen: true,
      settingsTab: tab ?? s.settingsTab,
      appearanceOpen: false,
    })),
  closeSettings: () => set({ settingsOpen: false }),
  setInkMode: (inkMode) => set({ inkMode, appearanceOpen: false }),
  openAiModal: (aiModalPayload) => set({ aiModalPayload, appearanceOpen: false }),
  closeAiModal: () => set({ aiModalPayload: null }),
  setMissingBook: (missingBook) => set({ missingBook }),
  setEditingHighlight: (editingHighlight) => set({ editingHighlight }),
  setEditingBook: (editingBook) => set({ editingBook }),
  setDragActive: (dragActive) => set({ dragActive }),
  pushToast: (message, options) => {
    const id = uid('toast');
    const item: ToastItem = {
      id,
      message,
      description: options?.description,
      tone: options?.tone ?? 'info',
      createdAt: Date.now(),
    };
    set((s) => {
      const overflow = s.toasts.slice(0, Math.max(0, s.toasts.length - 3));
      for (const old of overflow) {
        const timer = toastTimers.get(old.id);
        if (timer !== undefined) {
          window.clearTimeout(timer);
          toastTimers.delete(old.id);
        }
      }
      return { toasts: [...s.toasts.slice(-3), item] };
    });
    const timeout = options?.durationMs ?? 4200;
    const handle = window.setTimeout(() => {
      toastTimers.delete(id);
      get().dismissToast(id);
    }, timeout);
    toastTimers.set(id, handle);
  },
  dismissToast: (id) => {
    const handle = toastTimers.get(id);
    if (handle !== undefined) {
      window.clearTimeout(handle);
      toastTimers.delete(id);
    }
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
  setInstallPromptEvent: (installPromptEvent) => set({ installPromptEvent }),
}));
