/**
 * Темы оформления. Чистые функции без React и DOM — проверяются в Vitest.
 * Тема живёт в атрибуте data-theme на <html> и в localStorage (DESIGN_SYSTEM § 6).
 */
export const THEMES = ['cinematic', 'noir', 'vn', 'system'] as const;

export type ThemeId = (typeof THEMES)[number];

export const DEFAULT_THEME: ThemeId = 'cinematic';
export const THEME_STORAGE_KEY = 'tm.theme';
export const THEME_ATTRIBUTE = 'data-theme';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

/** Что поставить на страницу: сохранённая тема, если она известна, иначе тема по умолчанию. */
export function resolveTheme(stored: string | null | undefined): ThemeId {
  return isThemeId(stored) ? stored : DEFAULT_THEME;
}

/** Минимальный контракт корневого элемента — чтобы функцию можно было тестировать без DOM. */
export type ThemeRoot = {
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
};

export function applyTheme(theme: ThemeId, root: ThemeRoot): ThemeId {
  root.setAttribute(THEME_ATTRIBUTE, theme);
  return theme;
}

export type ThemeReadStorage = { getItem(key: string): string | null };
export type ThemeWriteStorage = { setItem(key: string, value: string): void };

/** Никогда не падает: в приватном режиме localStorage может бросать исключение. */
export function readStoredTheme(storage: ThemeReadStorage | null | undefined): ThemeId {
  if (!storage) return DEFAULT_THEME;
  try {
    return resolveTheme(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function persistTheme(
  theme: ThemeId,
  storage: ThemeWriteStorage | null | undefined,
): ThemeId {
  if (storage) {
    try {
      storage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      /* приватный режим: тема просто не запомнится */
    }
  }
  return theme;
}
