// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HashRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { dict } from './i18n';
import { THEME_STORAGE_KEY } from './ui/theme';
import { setTheme } from './ui/use-theme';

function renderAt(hash: string) {
  window.location.hash = hash;
  return render(
    <HashRouter>
      <App />
    </HashRouter>,
  );
}

beforeEach(() => {
  setTheme('cinematic');
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('каркас приложения', () => {
  it('главная показывает заголовок, лид и три шага', () => {
    renderAt('#/');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Два разума');
    for (const step of dict.home.steps) {
      expect(screen.getByText(step.title)).toBeTruthy();
      expect(screen.getByText(step.index)).toBeTruthy();
    }
  });

  it('библиотека показывает пустое состояние вместо пустого экрана', () => {
    renderAt('#/library');
    expect(screen.getByRole('heading', { level: 1, name: dict.library.title })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: dict.library.emptyTitle })).toBeTruthy();
    expect(screen.getByRole('link', { name: dict.library.emptyCta })).toBeTruthy();
  });

  it('экран настройки содержит два переключателя темы', () => {
    renderAt('#/setup');
    expect(screen.getByRole('heading', { level: 1, name: dict.setup.title })).toBeTruthy();
    expect(screen.getAllByRole('radio', { name: dict.themes.cinematic })).toHaveLength(2);
  });

  it('лобби не даёт начать игру и объясняет почему', () => {
    renderAt('#/lobby');
    const start = screen.getByRole('button', { name: dict.lobby.startDisabled }) as HTMLButtonElement;
    expect(start.disabled).toBe(true);
    expect(start.getAttribute('aria-describedby')).toBe('lobby-start-hint');
  });

  it('игровой экран показывает сцену и личную панель', () => {
    renderAt('#/game');
    expect(screen.getByRole('heading', { level: 1, name: dict.game.title })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Сцена' })).toBeTruthy();
    expect(screen.getByText(dict.game.personalTitle)).toBeTruthy();
    expect(screen.getByText(dict.game.narration)).toBeTruthy();
  });

  it('финал разделяет общий и личный итог', () => {
    renderAt('#/ending');
    expect(screen.getByRole('heading', { level: 1, name: dict.ending.title })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: dict.ending.commonTitle })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: dict.ending.personalTitle })).toBeTruthy();
  });

  it('неизвестный адрес даёт экран «страница не найдена»', () => {
    renderAt('#/nope');
    expect(screen.getByRole('heading', { level: 1, name: dict.notFound.title })).toBeTruthy();
  });
});

describe('переключение темы', () => {
  it('меняет data-theme, запоминает выбор и синхронизирует оба переключателя', () => {
    renderAt('#/setup');
    const before = document.documentElement.getAttribute('data-theme');
    expect(before).toBe('cinematic');

    const [first] = screen.getAllByRole('radio', { name: dict.themes.noir });
    fireEvent.click(first as HTMLElement);

    expect(document.documentElement.getAttribute('data-theme')).toBe('noir');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('noir');

    const noirs = screen.getAllByRole('radio', { name: dict.themes.noir }) as HTMLInputElement[];
    expect(noirs).toHaveLength(2);
    expect(noirs.every((radio) => radio.checked)).toBe(true);
  });
});
