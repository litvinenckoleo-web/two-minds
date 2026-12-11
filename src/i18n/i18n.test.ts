import { describe, expect, it } from 'vitest';
import { THEMES } from '../ui/theme';
import { dict } from './index';

function collectStrings(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => collectStrings(item, `${path}[${index}]`));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) =>
      collectStrings(item, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

describe('словарь интерфейса', () => {
  const strings = collectStrings(dict);

  it('не содержит пустых строк', () => {
    const empty = strings.filter(([, text]) => text.trim() === '').map(([path]) => path);
    expect(empty).toEqual([]);
  });

  it('названия всех четырёх тем заполнены', () => {
    for (const theme of THEMES) expect(dict.themes[theme].length).toBeGreaterThan(0);
    expect(dict.themes.label.length).toBeGreaterThan(0);
  });

  it('описывает три шага «как играть вдвоём»', () => {
    expect(dict.home.steps).toHaveLength(3);
    expect(dict.home.steps.map((step) => step.index)).toEqual(['01', '02', '03']);
  });

  it('заголовок главной разбит на две строки по смыслу', () => {
    expect(dict.home.title.split('\n')).toHaveLength(2);
  });

  it('держит шаблон варианта ответа с подстановкой номера', () => {
    expect(dict.game.choiceStub).toContain('{index}');
  });

  it('все экраны имеют заголовок и лид или пояснение', () => {
    for (const screen of ['library', 'setup', 'lobby', 'game', 'ending'] as const) {
      expect(dict[screen].title.trim()).not.toBe('');
      expect(dict[screen].lead.trim()).not.toBe('');
    }
  });
});
