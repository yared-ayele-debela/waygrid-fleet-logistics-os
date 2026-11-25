import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  durationMs?: number;
}

export interface HeaderNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  severity: 'info' | 'warning' | 'critical';
  read: boolean;
  link?: string;
}

interface UIState {
  theme: 'light' | 'dark';
  mobileNavOpen: boolean;
  globalSearch: string;
  toasts: ToastItem[];
  notifications: HeaderNotification[];
  readAlertIds: string[];
  simulateApiError: boolean;
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setMobileNavOpen: (open: boolean) => void;
  setGlobalSearch: (query: string) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (extraIds?: string[]) => void;
  setSimulateApiError: (value: boolean) => void;
}

const initialTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('haulora-theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return 'light';
};

const applyThemeClass = (theme: 'light' | 'dark') => {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  window.localStorage.setItem('haulora-theme', theme);
};

const DEFAULT_NOTIFICATIONS: HeaderNotification[] = [
  {
    id: 'notif-1',
    title: 'Shipment #HL-8942 Delayed',
    message: 'Border customs hold near Rotterdam — ETA shifted by +2h 15m.',
    time: '8m ago',
    severity: 'critical',
    read: false,
    link: '/transportations',
  },
  {
    id: 'notif-2',
    title: 'Bay Overload Warning',
    message: 'Truck DE-409-HL rear axle bay exceeds 95% threshold.',
    time: '24m ago',
    severity: 'warning',
    read: false,
    link: '/load-planning',
  },
  {
    id: 'notif-3',
    title: 'CDL License Expiring Soon',
    message: 'Marcus Vance (US-TX-9941) license expires in 14 days.',
    time: '1h ago',
    severity: 'warning',
    read: false,
    link: '/drivers',
  },
  {
    id: 'notif-4',
    title: 'Maintenance Completed',
    message: 'Preventive brake inspection finished for NL-882-TR.',
    time: '3h ago',
    severity: 'info',
    read: true,
    link: '/maintenance',
  },
];

export const useUIStore = create<UIState>((set, get) => {
  const startTheme = initialTheme();
  applyThemeClass(startTheme);

  return {
    theme: startTheme,
    mobileNavOpen: false,
    globalSearch: '',
    toasts: [],
    notifications: DEFAULT_NOTIFICATIONS,
    readAlertIds: [],
    simulateApiError: false,

    toggleTheme: () => {
      const next = get().theme === 'light' ? 'dark' : 'light';
      applyThemeClass(next);
      set({ theme: next });
    },

    setTheme: (theme) => {
      applyThemeClass(theme);
      set({ theme });
    },

    setMobileNavOpen: (open) => set({ mobileNavOpen: open }),

    setGlobalSearch: (query) => set({ globalSearch: query }),

    addToast: (toast) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const durationMs = toast.durationMs ?? 4200;
      set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
      if (durationMs > 0) {
        window.setTimeout(() => {
          get().dismissToast(id);
        }, durationMs);
      }
    },

    dismissToast: (id) =>
      set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })),

    markNotificationRead: (id) =>
      set((state) => ({
        notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        readAlertIds: state.readAlertIds.includes(id)
          ? state.readAlertIds
          : [...state.readAlertIds, id],
      })),

    markAllNotificationsRead: (extraIds = []) =>
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
        readAlertIds: Array.from(
          new Set([
            ...state.readAlertIds,
            ...state.notifications.map((n) => n.id),
            ...extraIds,
          ]),
        ),
      })),

    setSimulateApiError: (value) => set({ simulateApiError: value }),
  };
});
