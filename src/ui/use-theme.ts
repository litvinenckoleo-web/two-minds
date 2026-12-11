import { useSyncExternalStore } from 'react';
import { THEMES, applyTheme, persistTheme, resolveTheme } from './theme';
import type { ThemeId } from './theme';

/**
 * Тема — общий внешний store, а не локальное состояние хука: переключатель
 * есть и в шапке, и на экране настройки, оба экземпляра должны показывать
 * одно и то же и менять тему одновременно.
 */
type Listener = () => void;

const listeners = new Set<Listener>();

function initialTheme(): ThemeId {
  if (typeof document === 'undefined') return resolveTheme(null);
  return resolveTheme(document.documentElement.getAttribute('data-theme'));
}

let current: ThemeId = initialTheme();

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ThemeId {
  return current;
}

function getStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function getTheme(): ThemeId {
  return current;
}

export function setTheme(theme: ThemeId): ThemeId {
  current = theme;
  if (typeof document !== 'undefined') {
    applyTheme(theme, document.documentElement);
    persistTheme(theme, getStorage());
  }
  for (const listener of listeners) listener();
  return theme;
}

/**
 * Начальное значение читается из data-theme, который выставил инлайн-скрипт
 * в index.html, поэтому первого кадра «неправильной» темы нет.
 */
export function useTheme(): {
  theme: ThemeId;
  themes: readonly ThemeId[];
  setTheme: (theme: ThemeId) => void;
} {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return { theme, themes: THEMES, setTheme };
}

