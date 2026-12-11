# PROGRESS — TWO MINDS (лёгкая версия)

Состояние работы по вехам из `docs/PROMPTS_LITE.md`.
Обновляется в конце каждой задачи.

## Текущая веха

**L0 — окружение и GitHub** (в работе).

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
  (глобального git-конфига на машине нет).
- Первый коммит L0.

## Что не сделано / блокеры

- **Node.js и npm не установлены** (`node -v`, `npm -v` → команда не найдена).
  Нужна установка: `winget install OpenJS.NodeJS.LTS` (требуется подтверждение человека).
  Без Node невозможны L1–L6: ни `npm create vite`, ни `npm run dev`, ни тесты.
- **Репозиторий на GitHub не создан.** Это действие человека (аккаунт GitHub):
  создать публичный репозиторий, затем `git remote add origin …` и `git push -u origin main`.
  Настройки → Pages → источник «GitHub Actions» — тоже руками.
- Ветка по умолчанию `main` задана явно при `git init -b main` (глобальный конфиг пуст).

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
| node | нет |
| npm | нет |
| winget | есть (нужен для установки Node) |
| Python 3.11.9 | есть (для проекта не нужен) |

## Журнал задач

| Дата | Веха | Итог |
|---|---|---|
| 11.12.2026 | L0 | Папка проекта, документы, `.gitignore`, `PROGRESS.md`, git init + первый коммит. Node не установлен — ждём подтверждения человека. |
