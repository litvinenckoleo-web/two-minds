import type { MouseEvent, ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { dict } from '../i18n';
import { Atmosphere } from './atmosphere';
import { ThemeSwitcher } from './theme-switcher';

const NAV_ITEMS = [
  { to: '/', label: dict.nav.home, end: true },
  { to: '/library', label: dict.nav.library, end: false },
  { to: '/setup', label: dict.nav.setup, end: false },
] as const;

function navClass({ isActive }: { isActive: boolean }): string {
  return [
    'inline-flex min-h-11 items-center border-b-2 px-1 text-caption transition-colors',
    isActive ? 'border-accent text-ink' : 'border-transparent text-ink-muted hover:text-ink',
  ].join(' ');
}

/** Переход к содержимому без изменения hash-маршрута (иначе HashRouter уедет на #main). */
function focusMain(event: MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  document.getElementById('main')?.focus();
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <Atmosphere />

      <a
        href="#main"
        onClick={focusMain}
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-sm focus:border focus:border-line focus:bg-surface-1 focus:px-4 focus:py-2 focus:text-caption focus:text-ink"
      >
        {dict.app.skipToContent}
      </a>

      <header className="sticky top-0 z-20 border-b border-line bg-base/85 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-end justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <NavLink to="/" className="font-display text-h2 tracking-[var(--tracking-display)]">
              {dict.app.name}
            </NavLink>
            <nav aria-label={dict.nav.label} className="flex flex-wrap items-center gap-3">
              {NAV_ITEMS.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <ThemeSwitcher />
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6"
      >
        {children}
      </main>

      <footer className="relative z-10 border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6">
          <p className="text-caption text-ink-muted">{dict.footer.note}</p>
          <p className="tm-micro">{dict.footer.milestone}</p>
        </div>
      </footer>
    </div>
  );
}
