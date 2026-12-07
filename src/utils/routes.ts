import type { AppSection } from '@/types/saas';

export const APP_ROUTES = {
  LOGIN: '/dang-nhap',
  REGISTER: '/dang-ky',
  STUDIO: '/xuong-noi-dung',
  PRODUCTS: '/kho-san-pham',
  CALENDAR: '/lich-dang',
  ANALYTICS: '/hieu-qua',
  CHANNELS: '/ket-noi-kenh',
  LOGS: '/nhat-ky',
  BILLING: '/doi-ngu-va-goi-cuoc',
} as const;

export type AppRoutePath = (typeof APP_ROUTES)[keyof typeof APP_ROUTES];

export const SECTION_TO_ROUTE: Record<AppSection, AppRoutePath> = {
  studio: APP_ROUTES.STUDIO,
  products: APP_ROUTES.PRODUCTS,
  calendar: APP_ROUTES.CALENDAR,
  analytics: APP_ROUTES.ANALYTICS,
  channels: APP_ROUTES.CHANNELS,
  logs: APP_ROUTES.LOGS,
  billing: APP_ROUTES.BILLING,
};

export const ROUTE_TO_SECTION: Record<string, AppSection> = {
  [APP_ROUTES.STUDIO]: 'studio',
  [APP_ROUTES.PRODUCTS]: 'products',
  [APP_ROUTES.CALENDAR]: 'calendar',
  [APP_ROUTES.ANALYTICS]: 'analytics',
  [APP_ROUTES.CHANNELS]: 'channels',
  [APP_ROUTES.LOGS]: 'logs',
  [APP_ROUTES.BILLING]: 'billing',
};

export function navigateToRoute(path: string, replace = false): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname === path) return;
  if (replace) {
    window.history.replaceState({}, '', path);
  } else {
    window.history.pushState({}, '', path);
  }
}

export function getInitialAuthModeFromPath(): 'login' | 'register' {
  if (typeof window === 'undefined') return 'login';
  return window.location.pathname === APP_ROUTES.REGISTER ? 'register' : 'login';
}

export function getInitialSectionFromPath(): AppSection {
  if (typeof window === 'undefined') return 'studio';
  return ROUTE_TO_SECTION[window.location.pathname] ?? 'studio';
}
