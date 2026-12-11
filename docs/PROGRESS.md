# PROGRESS — TWO MINDS (лёгкая версия)

Состояние работы по вехам из `docs/PROMPTS_LITE.md`.
Обновляется в конце каждой задачи.

## Текущая веха

**L1 — каркас, темы, публикация на Pages** — выполнено в коде и проверено: типы, тесты, сборка.
Осталось действие человека: включить Pages (см. блокеры).
Следующая веха: **L2 — движок и формат историй** (по команде человека).

## Что сделано

- Создана отдельная папка проекта `C:\Users\User\clineai\two-minds` (не «Сила и КБЖУ»).
- Документы разложены:
  - активные: `docs/PRD.md`, `docs/DESIGN_SYSTEM.md`, `docs/CONTENT_SCHEMA.md`,
    `docs/PROMPTS_LITE.md`;
  - архив (не используются): `docs/archive/ARCHITECTURE.md`, `docs/archive/ROADMAP.md`,
    `docs/archive/SECURITY.md`.
- Добавлен `.gitignore` (node_modules, dist, coverage, .env, логи).
- Создан этот файл состояния.
- Инициализирован git-репозиторий, ветка `main`, локальная подпись `User <user@localhost>`
  (глобального git-конфига на машине нет), `core.autocrlf=false`.
- Первый коммит L0: `290d403`.
- Установлен **Node.js LTS v26.15.0 + npm 11.21.3** (winget `OpenJS.NodeJS.LTS`,
  MSI потребовал подтверждения UAC). Путь `C:\Program Files\nodejs` уже есть в системном PATH,
  но в уже открытом терминале не виден — нужен новый терминал.
- Исправлена блокировка скриптов PowerShell: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`
  (было запрещено, из-за чего `npm` падал с `PSSecurityException` на `npm.ps1`).
  Проверено в новом процессе: `policy=RemoteSigned`, `node -v` → v26.15.0, `npm -v` → 11.21.3.
- Создан публичный репозиторий **https://github.com/litvinenckoleo-web/two-minds** (аккаунт
  `litvinenckoleo-web`, именно с `-web` и буквой `c` в середине — адрес проверен через API,
  `private: false`). `origin` → `https://github.com/litvinenckoleo-web/two-minds.git`.
- Выполнен `git push -u origin main`: ветка `main` отслеживает `origin/main`, удалённый
  HEAD = `adcd3c0` — проверено независимо, анонимным `git ls-remote`.
- Вход в GitHub сделан через Git Credential Manager (`git credential-manager github login`,
  версия 2.9.1): сохранён аккаунт `litvinenckoleo-web`, проверка — `git credential-manager github list`.
  Авторство коммитов при этом остаётся локальным: `User <user@localhost>`.
- Для L1 важно: имя репозитория `two-minds`, поэтому `base` в Vite — **`/two-minds/`**,
  адрес сайта — `https://litvinenckoleo-web.github.io/two-minds/`.

### L1 — каркас, темы, публикация (код готов)

- Стек: Vite 8.4.2 + React 19.3.1 + TypeScript 7.0.2 (`strict`, `noUnusedLocals`,
  `verbatimModuleSyntax`), Tailwind CSS 4.3.5 через `@tailwindcss/vite`, `motion` 15.0.2
  (в зависимостях, анимации начнутся в L4), `react-router-dom` 7.18.7 (HashRouter).
- `vite.config.ts`: `base: '/two-minds/'` совпадает с именем репозитория, сборка в `dist/`.
- Папки: `src/engine`, `src/net`, `src/ui`, `src/screens`, `src/i18n`, `src/styles`, `stories/`.
  `src/engine` и `src/net` пока содержат только контракт-комментарии (их наполняют L2 и L3).
- Токены дизайн-системы: `src/styles/tokens.css` — четыре уровня (константы → палитра →
  семантика → темы); `src/styles/index.css` — Tailwind `@theme` из CSS-переменных и
  атмосферные слои (зерно, виньетка, скан-линии).
- Четыре темы (`cinematic`, `noir`, `vn`, `system`) переключаются атрибутом `data-theme`
  на `<html>` без перезагрузки, выбор хранится в `localStorage['tm.theme']`, тема ставится
  инлайн-скриптом в `index.html` до первого кадра.
- Раскладка сцены берётся из токена `--stage-layout` (`full` / `split` / `vn` / `dashboard`):
  компонент `Stage` не проверяет имя темы, поэтому пятая тема не потребует правок компонентов.
- Экраны-заглушки: главная `/`, библиотека `/library`, настройка комнаты `/setup`,
  лобби `/lobby`, игра `/game`, финал `/ending`, плюс экран 404.
- Все тексты интерфейса — только в `src/i18n/ru.ts`, в JSX строк нет.
- Шрифты самохостятся (`@fontsource-variable/unbounded`, `manrope`, `literata`,
  `jetbrains-mono`, кириллица в каждом наборе), внешних запросов к Google Fonts нет.
- `.github/workflows/deploy.yml`: `npm ci` → `npm run check` → `npm run build` →
  `actions/configure-pages` → `upload-pages-artifact` → `actions/deploy-pages`.
- Тесты Vitest 5.1.2: `src/ui/theme.test.ts` (14), `src/i18n/i18n.test.ts` (6),
  `src/app.test.tsx` (8, jsdom + `@testing-library/react`) — 28 тестов, все зелёные.
  Покрыто: список и валидация тем, чтение/запись темы в хранилище, отсутствие пустых
  строк в словаре, рендер всех шести экранов и синхронная смена темы двумя переключателями.

## Что не сделано / блокеры

- **GitHub Pages ещё не включён** — действие человека: репозиторий
  `litvinenckoleo-web/two-minds` → Settings → Pages → Source = «GitHub Actions».
  После этого любой push в `main` соберёт и опубликует сайт.
- **Не проверено глазами в браузере**: темы, шрифты и адаптивность подтверждены тестами,
  сборкой и отдачей `dist`, но не визуальным просмотром. Человеку нужно открыть сайт
  (или `npm run dev`) и переключить все четыре темы.
- Не проверено: реальный прогон workflow на GitHub Actions — локально его не запустить,
  первый запуск случится на push после включения Pages.
- Если push когда-нибудь снова попросит вход: браузерное окно Git Credential Manager нужно
  подтвердить руками, из неинтерактивного терминала оно не дождётся. Повторный вход:
  `git credential-manager github login`.
- Напоминание: в терминале, открытом **до** установки Node, `node`/`npm` не видны
  (старый PATH). В этой сессии Node подключался явно: `C:\Program Files\nodejs`.

## Долги (идеи «на потом», не делать сейчас)

- Правило дизайн-системы «компонент не обращается к примитивам палитры напрямую»
  (`--ember-500`) пока соблюдается вручную — нужен stylelint или тест на префиксы
  (кандидат на L4/L6).
- `motion` установлен, но ещё не используется: анимации сцены появятся в L4.
- Следить за бюджетом бандла: сейчас JS 276 КБ (87 КБ gzip). Требование PRD —
  ≤ 250 КБ gzip на маршрут входа, запас есть, но не бесконечный.
- Персистентность темы между вкладками (событие `storage`) не сделана: тема применяется
  при загрузке страницы, этого достаточно.

## Как запустить

```
npm install       # один раз
npm run dev       # разработка: http://localhost:5173/two-minds/
npm run check     # типы + тесты (обязательная проверка вехи)
npm run build     # сборка в dist/
npm run preview   # посмотреть собранное: http://localhost:4173/two-minds/
```

Фактический результат проверок L1:

- `npm run check` → `check_exit=0`, 3 файла тестов, 28 тестов пройдено;
- `npm run build` → `build_exit=0`; `dist/index.html` 1.52 КБ, JS 276.12 КБ (gzip 87.35 КБ),
  CSS 40.10 КБ (gzip 14.35 КБ), 20 файлов шрифтов (включая кириллицу);
- `vite preview` → `http://localhost:4180/two-minds/` отвечает 200, ассет
  `/two-minds/assets/index-*.js` — 200, тип `text/javascript`;
- в собранном `index.html` пути ассетов идут с префиксом `/two-minds/` — `base` учтён.

Окружение (проверено фактически):

| Инструмент | Статус |
|---|---|
| git | 2.56.1 (windows) — есть |
| node | v26.15.0 — установлен, виден в новом терминале |
| npm | 11.21.3 — установлен вместе с node |
| winget | есть (через него ставился Node) |
| Python 3.11.9 | есть (для проекта не нужен) |

## Журнал задач

| Дата | Веха | Итог |
|---|---|---|
| 11.12.2026 | L0 | Папка проекта, документы, `.gitignore`, `PROGRESS.md`, git init + коммиты `290d403` → `605f210` → `76619a9`, Node LTS v26.15.0 / npm 11.21.3, execution policy RemoteSigned. |
| 11.12.2026 | L0 | Публикация: репозиторий `litvinenckoleo-web/two-minds` (public), вход через GCM, `git push -u origin main` → `main` на `origin/main`, удалённый HEAD `adcd3c0`, коммит `PROGRESS.md`. L0 закрыта. |
| 11.12.2026 | L1 | Каркас Vite 8 + React 19 + TS 7 (strict) + Tailwind 4 + HashRouter, `base: '/two-minds/'`, 4 темы на CSS-переменных, 6 экранов-заглушек + 404, самохостинг шрифтов с кириллицей, 28 тестов Vitest зелёные, `npm run build` успешен, `dist` проверен под `base`, добавлен `.github/workflows/deploy.yml`. Pages не включён — действие за человеком. |
