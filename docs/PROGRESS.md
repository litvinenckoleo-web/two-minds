# PROGRESS — TWO MINDS (лёгкая версия)

Состояние работы по вехам из `docs/PROMPTS_LITE.md`.
Обновляется в конце каждой задачи.

## Текущая веха

**L0 — окружение и GitHub** — выполнено полностью: репозиторий создан, ветка `main` опубликована.
Следующая веха: **L1 — каркас, темы, публикация на Pages** (стартует по команде человека).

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

## Что не сделано / блокеры

- **GitHub Pages ещё не включён.** Действие человека в конце L1: в репозитории
  `litvinenckoleo-web/two-minds` → Settings → Pages → Source = «GitHub Actions».
- Если push когда-нибудь снова попросит вход: браузерное окно Git Credential Manager нужно
  подтвердить руками, из неинтерактивного терминала оно не дождётся. Повторный вход:
  `git credential-manager github login`.
- Не проверено: `node -v` / `npm -v` в терминале, открытом **до** установки Node — там PATH ещё
  старый. В новом процессе PowerShell проверено: `node` → v26.15.0, `npm` → 11.21.3.

## Долги (идеи «на потом», не делать сейчас)

- Пока пусто.

## Как запустить

Пока запускать нечего: кода нет. После L1 появятся команды:

```
npm install
npm run dev      # локальная разработка
npm run check    # типы + тесты
npm run build    # сборка в dist/
```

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
