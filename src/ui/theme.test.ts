import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME,
  THEMES,
  THEME_ATTRIBUTE,
  THEME_STORAGE_KEY,
  applyTheme,
  isThemeId,
  persistTheme,
  readStoredTheme,
  resolveTheme,
} from './theme';

function fakeRoot() {
  const attributes = new Map<string, string>();
  return {
    attributes,
    setAttribute(name: string, value: string) {
      attributes.set(name, value);
    },
    getAttribute(name: string) {
      return attributes.get(name) ?? null;
    },
  };
}

describe('список тем', () => {
  it('содержит ровно четыре темы из дизайн-системы', () => {
    expect(THEMES).toEqual(['cinematic', 'noir', 'vn', 'system']);
  });

  it('по умолчанию кинематографичная тема', () => {
    expect(DEFAULT_THEME).toBe('cinematic');
  });
});

describe('isThemeId', () => {
  it('принимает известные темы', () => {
    for (const theme of THEMES) expect(isThemeId(theme)).toBe(true);
  });

  it('отклоняет мусор', () => {
    for (const value of ['', 'light', 'CINEMATIC', 'cinematic ', null, undefined, 42, {}]) {
      expect(isThemeId(value)).toBe(false);
    }
  });
});

describe('resolveTheme', () => {
  it('возвращает сохранённую известную тему', () => {
    expect(resolveTheme('noir')).toBe('noir');
    expect(resolveTheme('system')).toBe('system');
  });

  it('падает на тему по умолчанию при пустом или неизвестном значении', () => {
    expect(resolveTheme(null)).toBe(DEFAULT_THEME);
    expect(resolveTheme(undefined)).toBe(DEFAULT_THEME);
    expect(resolveTheme('')).toBe(DEFAULT_THEME);
    expect(resolveTheme('sepia')).toBe(DEFAULT_THEME);
  });
});

describe('applyTheme', () => {
  it('ставит атрибут data-theme на корневой элемент', () => {
    const root = fakeRoot();
    applyTheme('vn', root);
    expect(root.attributes.get(THEME_ATTRIBUTE)).toBe('vn');
  });

  it('перезаписывает предыдущую тему без остатка старых классов', () => {
    const root = fakeRoot();
    applyTheme('noir', root);
    applyTheme('system', root);
    expect(root.attributes.get(THEME_ATTRIBUTE)).toBe('system');
    expect([...root.attributes.keys()]).toEqual([THEME_ATTRIBUTE]);
  });
});

describe('readStoredTheme', () => {
  it('читает сохранённую тему по ключу', () => {
    const storage = { getItem: (key: string) => (key === THEME_STORAGE_KEY ? 'vn' : null) };
    expect(readStoredTheme(storage)).toBe('vn');
  });

  it('не падает, если хранилище недоступно или бросает исключение', () => {
    expect(readStoredTheme(null)).toBe(DEFAULT_THEME);
    expect(
      readStoredTheme({
        getItem() {
          throw new Error('SecurityError');
        },
      }),
    ).toBe(DEFAULT_THEME);
  });

  it('игнорирует неизвестную тему из хранилища', () => {
    expect(readStoredTheme({ getItem: () => 'neon' })).toBe(DEFAULT_THEME);
  });
});

describe('persistTheme', () => {
  it('пишет тему под ключом tm.theme', () => {
    const written: Array<[string, string]> = [];
    persistTheme('noir', { setItem: (key, value) => written.push([key, value]) });
    expect(written).toEqual([[THEME_STORAGE_KEY, 'noir']]);
  });

  it('молча пропускает запись, если хранилище бросает исключение', () => {
    expect(() =>
      persistTheme('vn', {
        setItem() {
          throw new Error('QuotaExceededError');
        },
      }),
    ).not.toThrow();
  });

  it('возвращает применённую тему для цепочки вызовов', () => {
    expect(persistTheme('system', null)).toBe('system');
  });
});
