import { useId } from 'react';
import { dict } from '../i18n';
import { useTheme } from './use-theme';

/**
 * Переключение темы без перезагрузки (FR-13). Радио-группа на нативных input:
 * клавиатура и скринридеры работают без дополнительного кода. Имя группы
 * уникально для каждого экземпляра, а состояние общее (см. use-theme.ts).
 */
export function ThemeSwitcher() {
  const { theme, themes, setTheme } = useTheme();
  const groupName = useId();

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="tm-micro mb-1 px-0">{dict.themes.label}</legend>
      <div className="flex flex-wrap gap-1">
        {themes.map((id) => (
          <label
            key={id}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-pill border border-line px-3 text-caption text-ink-muted transition-colors hover:border-line-strong hover:text-ink has-[:checked]:border-accent has-[:checked]:text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus"
          >
            <input
              type="radio"
              name={groupName}
              value={id}
              checked={theme === id}
              onChange={() => setTheme(id)}
              className="sr-only"
            />
            {dict.themes[id]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

