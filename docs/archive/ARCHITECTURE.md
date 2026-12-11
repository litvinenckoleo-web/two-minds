# TWO MINDS — Архитектура приложения

**Версия:** 1.0 · **Дата:** 11.12.2026
**Дополняет:** `PRD.md`, `SECURITY.md`, `CONTENT_SCHEMA.md`

---

## 1. Принципы, из которых выведена вся архитектура

| # | Принцип | Следствие |
|---|---|---|
| P1 | **Сервер — единственный источник истины о ходе игры** | Переходы считает Edge Function, клиент отправляет только намерение (`action`) |
| P2 | **Клиент не видит того, что ему не положено** | Сервер пишет события с адресатом (`audience`) и отдаёт персональный снимок; RLS — второй барьер |
| P3 | **Контент — данные, движок — код** | Сценарии в JSON с версией схемы; новый сюжет = новые строки в БД, не релиз |
| P4 | **Детерминированность** | Один вход + одно состояние → одинаковый выход на сервере и в предпросмотре |
| P5 | **Идемпотентность** | Каждое действие несёт `action_id`; повтор не создаёт второго эффекта |
| P6 | **Восстановимость** | Полный снимок по запросу; события — ускорение, а не единственный носитель правды |
| P7 | **Локализация как данные** | Пользовательские строки с ключом локали; UI-строки — в типизированных словарях |
| P8 | **Никаких секретов во фронтенде** | В бандл попадают только `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY` |

P1 — главный принцип. Из него выводится защита от подмены решений, разделение личной
информации и вся модель синхронизации.

---

## 2. Стек: что берём, что отвергли и почему

### 2.1. Принятый стек

| Слой | Технология | Версия (план) | Обоснование |
|---|---|---|---|
| Сборка | Vite | 7.x | SPA без SSR, мгновенный HMR, статический билд |
| UI | React | 19.x | Требование заказчика, хорошая модель для «сцена + панели» |
| Язык | TypeScript | 5.9+, `strict` | Общий код движка между браузером и Edge Function |
| Стили | Tailwind CSS | 4.x (`@theme`, CSS-first) | Токены = CSS-переменные, прямое соответствие системе тем |
| Анимации | `motion` (Framer Motion v12) | 12.x | `motion/react`, layout-анимации, `AnimatePresence` для смены сцен |
| Роутинг | React Router | 7.x (data router) | Ленивые маршруты, префетч каталога |
| Серверные данные | TanStack Query | 5.x | Кэш, ретраи, инвалидация после действий |
| Backend | Supabase: PostgreSQL 15+, Realtime, Auth, Edge Functions, Storage | hosted | Транзакции + RLS + Realtime + присутствие |
| Валидация контента | Zod | 4.x | Только в пайплайне контента (Node), не в рантайме браузера |
| Тесты | Vitest + Testing Library, Playwright | — | Юнит-тесты движка; E2E на двух контекстах браузера |
| Пакеты | pnpm workspaces | pnpm 10.x | 4 пакета, Turborepo избыточен |
| Хостинг | Vercel (static) + Supabase | — | CDN-кэш статики, функции рядом с БД |

### 2.2. Рассмотренные альтернативы

| Вариант | Плюсы | Минусы | Решение |
|---|---|---|---|
| **Next.js + Vercel Functions** | SSR/SEO, API-роуты | Два источника правды (Vercel + Supabase), лишний рантайм, движок не переиспользуется в Edge Function | **Отвергнуто.** SEO каталога решается пререндером 4–6 страниц |
| **Firebase (Firestore + Functions)** | Реалтайм «из коробки» | Нет построчной модели доступа уровня RLS, нет SQL для графа сценария, сложнее персональные каналы | **Отвергнуто** |
| **Свой Node/Go сервер (WS + Postgres)** | Полный контроль | Auth, realtime, деплой, масштабирование — на нас; срок вырастает втрое | **Отвергнуто**, но путь миграции заложен (§ 11) |
| **Движок на PL/pgSQL** | Нет задержки, одна транзакция | Граф сценария на PL/pgSQL не поддерживается, отладка и тесты мучительны | **Отвергнуто** как основной путь; допустим для микро-проверок |
| **Клиентский движок, доверие клиенту** | Мгновенный отклик, офлайн | Игрок видит секреты партнёра и подменяет решения | **Запрещено** |

### 2.3. Ограничения окружения (проверенный факт)

В рабочей папке проверено: **Node.js, npm, pnpm отсутствуют**, есть Python 3.11.9 и
git 2.56.1. Следствие: этап 2 начинается с установки Node.js LTS 22 + pnpm 10
(`ROADMAP.md`, шаг S2.0). До этого сборка не запускается, и это не будет имитироваться.

---

## 3. Архитектура в целом

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ БРАУЗЕР (Windows / macOS / Android / iOS / планшеты)                          │
│                                                                              │
│  apps/web (React 19 + TS + Vite)                                             │
│  ┌────────────┐ ┌──────────────┐ ┌────────────────┐ ┌────────────────────┐   │
│  │ Маршруты   │ │ Экран комнаты│ │ Персональная   │ │ Каталог / история  │   │
│  │ (Router)   │ │ (Stage)      │ │ панель         │ │ (Query cache)      │   │
│  └─────┬──────┘ └──────┬───────┘ └───────┬────────┘ └─────────┬──────────┘   │
│        │               └────────┬────────┘                    │              │
│        ▼                        ▼                             ▼              │
│  ┌──────────────────────────────────────────────────────────────────┐        │
│  │ roomStore: snapshot(version) + журнал событий по seq             │        │
│  │ reducer из @two-minds/engine — только чтение (projection)        │        │
│  └──────┬────────────────────────────────────┬──────────────────────┘        │
│         │ RPC: bootstrap / snapshot          │ Realtime: broadcast + presence│
└─────────┼────────────────────────────────────┼───────────────────────────────┘
          │ HTTPS                              │ WSS
┌─────────▼────────────────────────────────────▼───────────────────────────────┐
│ SUPABASE                                                                     │
│                                                                              │
│  Edge Function `game-action` ── движок @two-minds/engine (Deno, чистый TS)   │
│   1. JWT → uid    2. членство и место    3. антидубль action_id              │
│   4. закреплённая версия сценария    5. apply(action) → новое состояние      │
│   6. раскладка видимости → события с audience    7. CAS-коммит              │
│                                                                              │
│  PostgreSQL 15+                                                              │
│   scenarios · scenario_versions (JSONB; версия закреплена за комнатой)       │
│   rooms · room_players · room_state · room_snapshots · room_events           │
│   decisions · votes · room_actions · player_clues · player_objectives        │
│   playthroughs · audit_log · rate_limits                                     │
│   RLS на всех игровых таблицах; SECURITY DEFINER RPC — только узкие операции │
│                                                                              │
│  Realtime: private broadcast `room:<id>` и `room:<id>:seat:<n>` + presence   │
│  Storage: обложки и иллюстрации (public-read, immutable cache)               │
│  Auth: анонимный вход + «закрепление» аккаунта                               │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 3.1. Распределение ответственности

| Ответственность | Где реализовано | Почему именно там |
|---|---|---|
| Переход игрового состояния | Edge Function `game-action` | Нужен полный контент и права; клиент не решает ничего |
| Атомарная запись (состояние + события + снимки) | RPC `commit_transition` (SECURITY DEFINER, только `service_role`) | Одно транзакционное изменение с CAS по `version` |
| Идентичность | Supabase Auth, анонимная сессия | JWT + совместимость с RLS, пароли не храним |
| Разделение личной информации | Движок (раскладка по `audience`) + RLS + персональный снимок | Двойной барьер |
| Доставка в реальном времени | Realtime broadcast + presence | Нет своего сокет-сервера |
| Долговременный прогресс | `room_state`, `room_snapshots` | Автосохранение — следствие записи каждого перехода |
| Каталог без спойлеров | Таблица `scenarios` + представление `scenario_catalog` | Публичные поля физически отделены от контента |

### 3.2. Почему движок в Edge Function, а не в браузере и не в PL/pgSQL

**Не в браузере.** Сценарий содержит то, что игрок не должен видеть до сцены: персональные
ветки, финалы, ответы на загадки. Если движок и контент у клиента, секреты партнёра утекают
через DevTools, а решения можно подделать.

**Не в PL/pgSQL.** Граф сценария — рекурсивный обход узлов, вычисление условий, эффектов,
приоритетов, таймеров и N-голосований. На PL/pgSQL это дублирование типов, отсутствие
юнит-тестов и неподдерживаемая отладка. Один TS-модуль должен работать в двух местах:
на сервере (истина) и в браузере (проекция видимого состояния).

**Почему Edge Function.** Чистый TS, `Deno.test`, общий пакет `@two-minds/engine` с
фронтендом, доступ к `service_role` для записи, проверка JWT платформой. Цена — холодный
старт 200–500 мс на первом запросе после простоя. Митигация: отдельная функция с
минимальными импортами (только движок), отсутствие тяжёлых зависимостей, план «горячего
пути» при росте нагрузки (§ 13, риск R3).

### 3.3. Единственный канал изменений: намерение, а не состояние

Клиент может отправить серверу **только намерение**:

```ts
// POST /functions/v1/game-action
interface GameActionRequest {
  actionId: string;         // uuid v4; ретрай — тот же id
  roomId: string;
  expectedVersion: number;  // версия, на которой клиент строил решение
  action:
    | { type: 'choose'; choiceId: string; nodeId: string }
    | { type: 'vote'; decisionId: string; optionId: string }
    | { type: 'ready' }
    | { type: 'start' }
    | { type: 'pause'; reason: 'manual' | 'disconnect' }
    | { type: 'resume' }
    | { type: 'share_clue'; clueId: string }
    | { type: 'surrender' };
}

interface GameActionResponse {
  ok: boolean;
  version: number;     // новая (или текущая при replay) версия
  replayed: boolean;   // action_id уже применялся
  error?: { code: ActionErrorCode; message: string; currentVersion?: number };
}
```

В ответе **нет** ни «нового состояния», ни «новых событий»: результат клиент получает из
broadcast и/или снимка. Так ответы двух устройств не могут разойтись с БД.

### 3.4. Порядок обработки одного действия (сервер)

```
1. Платформа проверяет JWT → uid (анонимный или постоянный).
2. EF загружает room, room_players(uid), room_state, scenario_version (закреплённую).
3. Проверки доступа: членство, статус комнаты, чей ход, не истёк ли таймер.
4. Антидубль: SELECT из room_actions по (room_id, actor_id, action_id) → если есть, вернуть
   прошлый результат с replayed = true (без побочных эффектов).
5. Оптимистичная блокировка: room_state.version !== expectedVersion →
   ошибка STALE_STATE с currentVersion (клиент пересинхронизируется).
6. engine.apply(action, state, content, mode, effectiveSettings) → Transition {
     nextState, events[], decisions[], consumedItems[], completedObjectives[], ending?
   }
7. Развёртка на адресатов: каждый event получает audience ('all' | 'seat:n' | 'player:uid').
8. Построение персональных снимков (по одному на место) из nextState (engine.project).
9. Один вызов RPC commit_transition(room, expected_version, transition, events, snapshots):
   транзакция → CAS UPDATE room_state SET version = version + 1 WHERE version = expected;
   INSERT room_events (seq = max + 1 …); UPSERT room_snapshots; INSERT player_clues/
   player_objectives; INSERT audit_log. Если 0 строк обновлено → откат, STALE_STATE.
10. Broadcast: события уходят в `room:<id>` (общие) и в `room:<id>:seat:<n>` (личные).
11. Ответ клиенту: { ok, version, replayed: false }.
```

Ключевая гарантия: **шаги 2–9 идемпотентны и атомарны**, повторный запрос с тем же
`actionId` не изменит состояние, даже если клиент отправил его трижды из-за таймаута.

---

## 4. Структура проекта (pnpm workspaces)

```
two-minds/
├─ apps/
│  └─ web/                          # React 19 + Vite SPA
│     ├─ src/
│     │  ├─ app/                     # провайдеры, router, error boundaries
│     │  ├─ routes/                  # landing, catalog, scenario, create, room, history
│     │  ├─ features/
│     │  │  ├─ catalog/              # карточки, фильтры, страница истории
│     │  │  ├─ room-setup/           # режим, настройки, превью совместимости
│     │  │  ├─ lobby/                # код, ссылка, QR, готовность
│     │  │  ├─ game/                 # Stage, ChoiceList, PersonalPanel, Timer
│     │  │  ├─ journal/              # инвентарь, улики, личные задания
│     │  │  └─ history/              # прохождения, финалы
│     │  ├─ lib/                     # supabase client, query client, realtime, retry
│     │  ├─ i18n/                    # словари ru (типизированные)
│     │  └─ styles/                  # tokens.css, themes/*.css, base.css
│     ├─ public/                     # manifest, og-изображения
│     └─ vercel.json
├─ packages/
│  ├─ engine/                        # ЧИСТЫЙ TS, без зависимостей и DOM
│  │  ├─ src/
│  │  │  ├─ apply.ts                 # apply(action, state, content, mode, settings)
│  │  │  ├─ project.ts               # project(state, viewer) → VisibleState
│  │  │  ├─ settings.ts              # resolveSettings + SettingResolution
│  │  │  ├─ conditions.ts            # вычисление requires/if по флагам/уликам/vars
│  │  │  ├─ effects.ts               # применение эффектов
│  │  │  ├─ decisions.ts             # голосование, таймеры, дефолтные исходы
│  │  │  ├─ endings.ts               # выбор финала по требованиям
│  │  │  ├─ text.ts                  # выбор локали из мультиязычных блоков
│  │  │  └─ types.ts                 # RoomState, GameEvent, Transition, Audience
│  │  └─ tests/                      # Vitest: граф, условия, идемпотентность
│  ├─ content/                       # сценарии + пайплайн публикации
│  │  ├─ scenarios/last-number/      # scenario.json + assets/
│  │  ├─ schema/                     # Zod-схема версии контента
│  │  └─ scripts/                    # validate.ts, publish.ts, sync-edge-engine.ts
│  ├─ ui/                            # дизайн-система: примитивы и токены
│  │  ├─ src/components/             # Button, Card, Panel, Sheet, Dialog, Timer…
│  │  ├─ src/atmosphere/             # зерно, виньетка, скан-линии, letterbox
│  │  └─ src/themes/                 # 4 темы как наборы токенов
│  └─ i18n/                          # типы ключей, ru.json, en.json (позже)
├─ supabase/
│  ├─ migrations/                    # SQL: схема, RLS, RPC, триггеры
│  ├─ functions/
│  │  ├─ game-action/index.ts        # авторитетный движок
│  │  ├─ room-bootstrap/index.ts     # снимок + состав комнаты
│  │  ├─ content-publish/index.ts    # публикация версии сценария (admin)
│  │  ├─ timeouts/index.ts           # закрытие истёкших решений (cron)
│  │  └─ _shared/                    # engine (генерируется), supabase clients, auth
│  └─ seed.sql
├─ docs/                             # эти документы
├─ scripts/                          # dev-хелперы (без боковых зависимостей)
├─ .github/workflows/                # typecheck, lint, test, content-validate, e2e
├─ pnpm-workspace.yaml
├─ tsconfig.base.json
└─ .env.example                      # только имена переменных, без значений
```

### 4.1. Почему движок — отдельный пакет без зависимостей

`packages/engine` импортируется в двух средах: браузер (Vite) и Deno (Edge Function).
Поэтому в нём **запрещены**: импорты из `react`, `zod`, `node:*`, обращение к `window`,
`document`, `Date.now()` внутри `apply` (время передаётся параметром). Это правило
проверяется ESLint-правилом `no-restricted-imports` и тестом «engine purity».

Так как Deno требует явных расширений в относительных импортах (`./apply.ts`), в
`packages/engine` принят стиль `import ... from './apply.ts'` — Vite и Vitest это
поддерживают без настроек.

### 4.2. Синхронизация движка в Edge Functions

`packages/engine` — источник правды. Сборка Edge Function использует сгенерированную копию
`supabase/functions/_shared/engine/`, получаемую командой `pnpm engine:sync` (шаг в CI перед
`supabase functions deploy`). Копия детерминирована, помечена заголовком «сгенерировано, не
редактировать» и проверяется в CI на расхождение с `packages/engine` (`git diff --exit-code`).
Альтернатива — импорт по относительному пути наружу `functions/` — отвергнута: зависит от
того, что именно попадает в zip при деплое.

### 4.3. Разделение маршрутов и бюджет бандла

| Маршрут | Что грузится | Бюджет |
|---|---|---|
| `/` | лендинг, атмосфера, без Realtime | ≤ 250 КБ gzip |
| `/catalog`, `/s/:slug` | карточки, изображения lazy | +40 КБ |
| `/create/:slug` | формы настроек, движок (settings) | +30 КБ |
| `/room/:code` | Realtime, движок (apply/project), игровые компоненты | +80 КБ |
| `/history` | список прохождений | +20 КБ |

Realtime-клиент и игровой движок подключаются только на маршруте комнаты (dynamic import).

---

## 5. Модель данных (PostgreSQL)

### 5.1. Перечисления

```sql
create type room_mode      as enum ('coop', 'secrets', 'hybrid');
create type room_status    as enum ('lobby', 'active', 'paused', 'finished', 'abandoned');
create type decision_kind  as enum ('joint', 'vote', 'solo');
create type decision_state as enum ('open', 'resolved', 'expired', 'cancelled');
create type join_source    as enum ('host', 'link', 'code');
create type scenario_status as enum ('draft', 'published', 'archived');
create type objective_state as enum ('hidden', 'active', 'done', 'failed');
```

### 5.2. Контент

```sql
create table genres (
  slug        text primary key,                 -- 'thriller', 'detective', ...
  labels      jsonb not null,                   -- { "ru": "Психологический триллер" }
  sort_order  int   not null default 100
);

create table visual_themes (
  slug   text primary key,                      -- 'cinematic' | 'noir' | 'vn' | 'system'
  labels jsonb not null,
  tokens jsonb not null default '{}'::jsonb     -- переопределения токенов (см. DESIGN_SYSTEM)
);

create table scenarios (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique,
  status             scenario_status not null default 'draft',
  -- публичные поля карточки (без спойлеров)
  title              jsonb not null,            -- { "ru": "Последний номер" }
  tagline            jsonb not null,
  synopsis           jsonb not null,            -- 2–4 абзаца без спойлеров
  genres             text[] not null default '{}',
  default_theme      text  not null references visual_themes(slug),
  cover_path         text,
  card_meta          jsonb not null default '{}'::jsonb,  -- длительность, темп, игроки
  content_warnings   jsonb not null default '[]'::jsonb,
  age_rating         text  not null default '16+',
  locales            text[] not null default '{ru}',
  published_version_id uuid,
  created_at         timestamptz not null default now()
);

create table scenario_versions (
  id              uuid primary key default gen_random_uuid(),
  scenario_id     uuid not null references scenarios(id) on delete restrict,
  version         int  not null check (version > 0),
  schema_version  int  not null,                -- версия контентной схемы
  content         jsonb not null,               -- полный документ CONTENT_SCHEMA.md
  checksum        text  not null,               -- sha256 канонического JSON
  status          scenario_status not null default 'draft',
  created_at      timestamptz not null default now(),
  unique (scenario_id, version)
);

-- Каталог: единственное, что видит неавторизованный клиент
create view scenario_catalog as
select s.id, s.slug, s.title, s.tagline, s.synopsis, s.genres, s.default_theme,
       s.cover_path, s.card_meta, s.content_warnings, s.age_rating, s.locales,
       v.content -> 'capabilities' as capabilities,   -- без узлов и финалов
       v.version as catalog_version
from scenarios s
join scenario_versions v on v.id = s.published_version_id
where s.status = 'published' and v.status = 'published';
```

### 5.3. Комнаты и места

```sql
create table rooms (
  id                  uuid primary key default gen_random_uuid(),
  scenario_id         uuid not null references scenarios(id),
  scenario_version_id uuid not null references scenario_versions(id),  -- закреплён навсегда
  mode                room_mode not null,
  status              room_status not null default 'lobby',
  host_player_id      uuid not null,                  -- auth.uid() создателя
  settings            jsonb not null default '{}'::jsonb,  -- запрошенные игроком
  effective_settings  jsonb not null,                       -- разрешённые сервером
  join_code           text  not null,                       -- 6 символов, Crockford Base32
  join_code_expires_at timestamptz not null default now() + interval '24 hours',
  invite_token_hash   bytea not null,                       -- sha256(случайный 32 байта)
  invite_expires_at   timestamptz not null default now() + interval '7 days',
  seat_capacity       smallint not null default 2,
  created_at          timestamptz not null default now(),
  started_at          timestamptz,
  last_activity_at    timestamptz not null default now(),
  ended_at            timestamptz,
  ending_key          text
);

create unique index rooms_join_code_active_idx on rooms (join_code)
  where status in ('lobby', 'active', 'paused');          -- код переиспользуется после финала

create table room_players (
  room_id             uuid not null references rooms(id) on delete cascade,
  player_id           uuid not null,                      -- auth.uid()
  seat                smallint not null check (seat between 1 and 4),
  display_name        text not null check (char_length(display_name) between 2 and 24),
  join_source         join_source not null default 'host',
  recovery_hash       bytea,                              -- для восстановления места
  is_ready            boolean not null default false,
  connected           boolean not null default false,
  last_seen_at        timestamptz,
  finished            boolean not null default false,
  personal_ending_key text,
  created_at          timestamptz not null default now(),
  primary key (room_id, player_id),
  unique (room_id, seat),
  unique (room_id, display_name)
);
```

### 5.4. Состояние, события, идемпотентность

```sql
create table room_state (
  room_id        uuid primary key references rooms(id) on delete cascade,
  version        int  not null default 1,
  node_id        text not null,                      -- текущий узел
  act_id         text,
  flags          jsonb not null default '{}'::jsonb, -- общие флаги сюжета
  vars           jsonb not null default '{}'::jsonb, -- числовые/строковые переменные
  turn_seat      smallint,                           -- чей ход (null — свободный режим)
  open_decision  uuid,                               -- активное решение
  updated_at     timestamptz not null default now()
);

create table room_snapshots (
  room_id    uuid not null references room_state(room_id) on delete cascade,
  player_id  uuid not null,
  version    int  not null,
  state      jsonb not null,                          -- VisibleState конкретного игрока
  primary key (room_id, player_id)
);

create table room_events (
  id         bigint generated always as identity primary key,
  room_id    uuid not null references rooms(id) on delete cascade,
  seq        int  not null,
  version    int  not null,
  audience   text not null
             check (audience = 'all' or audience like 'seat:%' or audience like 'player:%'),
  type       text not null,                           -- 'scene_changed','clue_found',...
  payload    jsonb not null,
  created_at timestamptz not null default now(),
  unique (room_id, seq)
);

create index room_events_room_seq_idx on room_events (room_id, seq);

create table room_actions (
  room_id     uuid not null references rooms(id) on delete cascade,
  actor_id    uuid not null,
  action_id   uuid not null,                         -- идемпотентность клиента
  action      jsonb not null,
  result_version int  not null,
  created_at  timestamptz not null default now(),
  primary key (room_id, actor_id, action_id)         -- повтор отклонится уникальностью
);
```

### 5.5. Решения, голоса, таймеры

```sql
create table decisions (
  id           uuid primary key default gen_random_uuid(),
  room_id      uuid not null references rooms(id) on delete cascade,
  node_id      text not null,
  kind         decision_kind not null,
  options      jsonb not null,          -- [{ id, label, audience, requires }] — видимые только
  rule         text  not null default 'unanimous',  -- 'unanimous'|'majority'|'host'|'first'
  default_option_id text,               -- исход по истечении таймера
  state        decision_state not null default 'open',
  deadline_at  timestamptz,             -- null — таймера нет
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  resolution   jsonb                    -- { chosen_option_id, tally, reason }
);

create table votes (
  decision_id uuid not null references decisions(id) on delete cascade,
  player_id   uuid not null,
  option_id   text not null,
  created_at  timestamptz not null default now(),
  primary key (decision_id, player_id)               -- один голос на игрока
);
```

### 5.6. Журнал игрока, история, аудит, лимиты

```sql
create table player_clues (
  room_id      uuid not null references rooms(id) on delete cascade,
  player_id    uuid not null,
  clue_id      text not null,
  node_id      text not null,
  visibility   text not null default 'personal' check (visibility in ('personal','shared')),
  discovered_at timestamptz not null default now(),
  primary key (room_id, player_id, clue_id)
);

create table player_objectives (
  room_id      uuid not null references rooms(id) on delete cascade,
  player_id    uuid not null,
  objective_id text not null,
  state        objective_state not null default 'active',
  updated_at   timestamptz not null default now(),
  primary key (room_id, player_id, objective_id)
);

create table playthroughs (
  id                  uuid primary key default gen_random_uuid(),
  room_id             uuid not null unique references rooms(id) on delete cascade,
  scenario_id         uuid not null references scenarios(id),
  mode                room_mode not null,
  effective_settings  jsonb not null,
  started_at          timestamptz not null,
  finished_at         timestamptz,
  duration_seconds    int,
  common_ending_key   text,
  outcome             jsonb not null default '{}'::jsonb,
  player_ids          uuid[] not null default '{}'
);

create table audit_log (
  id         bigint generated always as identity primary key,
  room_id    uuid,
  actor_id   uuid,
  event      text not null,      -- 'action_rejected','stale_state','invite_failed',...
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table rate_limits (
  bucket       text not null,    -- 'create_room:uid:<uuid>', 'join_code:uid:<uuid>', 'action:uid:<uuid>'
  window_start timestamptz not null,
  hits         int not null default 0,
  primary key (bucket, window_start)
);
```

Счётчики по IP в таблицу **не пишутся**: они живут в памяти Edge Function на короткое окно
(`SECURITY.md` § 7), чтобы не хранить IP в БД (`ARCHITECTURE.md` § 9).

### 5.7. Обоснования решений в модели данных

1. **`scenario_version_id` в комнате, а не ссылка на «текущую» версию.** Публикация новой
   версии истории не ломает активные прохождения.
2. **`room_snapshots` на каждого игрока, а не общий снимок.** Снимок отдаётся одним SELECT
   без вычислений, а чужой снимок физически недостижим (RLS по `player_id = auth.uid()`).
3. **`room_events.audience` — текст с CHECK, а не таблица на игрока.** Один поток, один
   `seq`, один порядок; фильтрация — политикой доступа. Расширение до 4 мест не меняет схему.
4. **`room_actions` с PK `(room, actor, action_id)`.** Самая надёжная защита от двойной
   отправки: сработает даже при гонке двух одновременных запросов.
5. **`votes` с PK `(decision_id, player_id)`.** Голос нельзя переписать; «переголосовать»
   можно только в новом голосовании.
6. **`effective_settings` в `rooms`.** Фиксируются на момент создания и не пересчитываются
   при обновлении истории — аудит и воспроизведение возможны.
7. **`playthroughs` отдельно от `room_state`.** История прохождений переживает архивацию
   активных комнат.

---

## 6. Синхронизация игроков

### 6.1. Каналы

| Канал | Тип | Кто подписан | Что идёт |
|---|---|---|---|
| `room:<roomId>` | broadcast (private) | оба места | общие события, смена сцены, старт, пауза, итог голосования |
| `room:<roomId>:seat:1` | broadcast (private) | только место 1 | персональные события места 1 |
| `room:<roomId>:seat:2` | broadcast (private) | только место 2 | персональные события места 2 |
| `presence:room:<roomId>` | presence | оба места | `online`, `last_seen`, `viewing` (без содержимого) |

Адресация по **месту**, а не по `player_id`: место стабильно, а сессия игрока может
пересоздаваться. Право на подписку проверяется RLS-политикой на `realtime.messages`
(`SECURITY.md` § 5).

### 6.2. Формат сообщения

```ts
type BroadcastEnvelope =
  | { kind: 'events'; version: number; events: GameEventEnvelope[] }
  | { kind: 'state';  version: number }                  // «есть новая версия, обнови снимок»
  | { kind: 'presence'; playerId: string; connected: boolean; lastSeenAt: string };

interface GameEventEnvelope {
  seq: number;      // монотонный номер события в комнате
  version: number;  // версия состояния после применения
  type: string;     // 'scene_changed' | 'clue_found' | 'vote_required' | ...
  payload: unknown; // уже отфильтрован по адресату
}
```

### 6.3. Алгоритм клиента

```
boot():
  snapshot = POST /room-bootstrap        // { room, players, snapshot, version, openDecision }
  store.applySnapshot(snapshot)          // version = V0, expectedSeq = snapshot.lastSeq
  subscribe(publicTopic, seatTopic, presence)
  onSubscribed → POST /room-bootstrap    // закрыть окно гонки между boot и подпиской

onEvents(env):
  if env.version <= store.version: ignore                   // уже применено
  if env.events[0].seq > store.expectedSeq: resync()        // дырка в потоке
  else:
    for e of env.events where e.seq >= store.expectedSeq: store.applyEvent(e)
    store.version = env.version

submit(action):
  actionId = uuid()                       // один на попытку
  markSending()
  POST /game-action
    → ok:            ждём broadcast (обычно приходит раньше HTTP-ответа)
    → STALE_STATE:   resync(), вернуть выбор игроку с пояснением
    → NETWORK:       ретрай с тем же actionId (300 / 900 / 2700 мс)

onVisibilityChange / onOnline → resync()   // возврат на вкладку или в сеть
onPresenceChange → статус партнёра (подсказка, без блокировки действий)
```

**Клиент никогда не досчитывает состояние сам** — он применяет присланные события или берёт
снимок. Это исключает расхождение между устройствами, даже если одно пропустило сообщения.

### 6.4. Конфликты и гонки

| Ситуация | Поведение |
|---|---|
| Оба нажали «выбрать» одновременно в `joint` | Первый коммит выигрывает CAS; второй получает `STALE_STATE`, видит новый снимок и выбирает уже в новой сцене |
| Двойной тап по варианту | Второй запрос с тем же `actionId` → `replayed: true`, без эффекта |
| Голос после истечения таймера | `DECISION_EXPIRED`; решение уже применено по `default_option_id` |
| Вторая вкладка того же места | `SEAT_BUSY`; вкладка помечается «только чтение» (одна активная сессия на место) |
| Разрыв во время ответа сервера | Ретрай с тем же `actionId`; эффект ровно один |
| Партнёр отключился | Presence → плашка; при `pauseOnDisconnect` таймер замирает (по серверной команде, не по клиентскому таймеру) |

### 6.5. Отключение, повторное подключение, «зависшая» комната

1. Realtime-присутствие фиксирует уход сокета; EF `presence-sync`/клиент обновляет
   `room_players.connected` (запись только своего места) и пишет событие `player_disconnected`
   в общий канал.
2. Если `pauseOnDisconnect = on` и открыто решение с таймером — EF сдвигает
   `decisions.deadline_at` на длительность отсутствия (не более 5 минут суммарно).
3. Возврат: снимок + при необходимости обновление `last_seen_at`.
4. Комната без активности 15 минут и без подключённых игроков → `paused` (обновляется
   `pg_cron`); 30 дней → `abandoned`, активные данные сохраняются в `playthroughs`
   как незавершённое прохождение.

### 6.6. Серверные таймеры

Таймер решения — **не клиентский**. `decisions.deadline_at` хранится в БД; EF проверяет
`now()` при каждом действии. Дополнительно `pg_cron` каждые 60 секунд вызывает
`supabase/functions/timeouts` (через `pg_net`), которая закрывает истёкшие решения
детерминированно (`default_option_id`, `reason: 'timeout'`) и публикует события. Это
гарантирует, что комната не «зависнет», если оба игрока закрыли вкладки.

### 6.7. Жизненный цикл комнаты

```
          create            start              finish
   ┌───────────┐      ┌───────────┐      ┌───────────┐
   │  lobby    │─────▶│  active   │─────▶│ finished  │
   └───────────┘      └─────┬─────┘      └───────────┘
        │   │               │  ▲
        │   │      pause    │  │ resume
        │   │         ┌─────▼──┴─────┐
        │   │         │   paused     │
        │   │         └──────────────┘
        │   └────────────▶ abandoned   (30 дней / ручной роспуск)
        └────────────────▶ closed      (ведущий распустил лобби)
```

| Статус | Что разрешено | Что запрещено |
|---|---|---|
| `lobby` | вход по ссылке/коду, смена ника, готовность, старт (ведущий), роспуск | действия игры, голосования |
| `active` | действия, голосования, персональные панели, пауза | вход третьего игрока, смена сценария |
| `paused` | возобновление, снимок, выход | действия (кроме `resume`) |
| `finished` | просмотр итога, «сыграть ещё» (создаёт новую комнату) | любые действия |
| `abandoned` | только чтение истории (если сохранилась) | всё остальное |
| `closed` | — | удаляется cron-задачей через 7 дней |

Правила переходов:

1. `lobby → active` — только ведущий, только когда все места заняты и `is_ready = true`.
2. `active → paused` — вручную (ведущий) или автоматически: `pg_cron` ставит паузу при
   15 минутах без подключённых игроков.
3. `paused → active` — любым участником; сервер сдвигает `deadline_at` на время паузы.
4. `active → finished` — движок дошёл до узла типа `finale`; одновременно пишется
   `playthroughs`.
5. `→ abandoned` — 30 дней без активности либо действие ведущего «распустить».
6. Любой переход пишет `room_events` с `audience: 'all'` и версией — клиенты узнают о смене
   статуса тем же путём, что и об остальном.

Валидация статуса — в EF (шаг 3 из § 3.4) **и** в RPC `commit_transition` (повторная
проверка `status = 'active'` внутри транзакции), чтобы гонка «старт/действие» не проскочила.

---

## 7. Развёртывание и окружения

| Окружение | Frontend | Backend | Данные |
|---|---|---|---|
| Local | `vite dev` (:5173) | Supabase CLI (Docker, :54321) | локальный Postgres, seed-контент |
| Staging | Vercel preview deployment | Supabase проект `two-minds-staging` | обезличенные тестовые комнаты |
| Production | Vercel production (`two-minds.ru` / временный домен) | Supabase проект `two-minds-prod` | реальные данные, бэкапы |

Переменные фронтенда (все публичные, попадают в бандл):

```
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>
VITE_APP_ENV=production
```

Переменные Edge Functions (секреты Supabase, **никогда** не во `VITE_*`):

```
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY       # только внутри функций
SUPABASE_ANON_KEY
CONTENT_ADMIN_TOKEN             # публикация сценариев (отдельный секрет)
```

Правила:
- `.env` в `.gitignore`; в репозитории только `.env.example` с именами переменных.
- Секреты задаются через `supabase secrets set` и панель Vercel; в код, в CI-логи и в чат
  они не попадают.
- `service_role` **никогда** не используется в браузере: ESLint-правило запрещает
  `VITE_SUPABASE_SERVICE_ROLE_KEY`, а CI падает при наличии строки `service_role` в `apps/web`.

### 7.1. Заголовки безопасности (Vercel + `vercel.json`)

```
Content-Security-Policy:
  default-src 'self';
  connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co;
  img-src 'self' data: https://<project>.supabase.co;
  font-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline';
  frame-ancestors 'none';
  base-uri 'none';
  form-action 'self'
Strict-Transport-Security: max-age=63072000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

`style-src 'unsafe-inline'` допускается только потому, что тема ставится инлайн-скриптом
до рендера; при переходе на nonce политика ужесточается.

### 7.2. Проверки в CI (обязательные)

1. `tsc --noEmit` (строгий режим) для всех пакетов.
2. ESLint (в т.ч. запрет `service_role`, запрет импортов Node в `packages/engine`).
3. Vitest: движок, `resolveSettings`, идемпотентность.
4. `pnpm content:validate` для всех сценариев.
5. `git diff --exit-code` после `pnpm engine:sync` (движок в Edge Functions синхронен).
6. Playwright E2E: два контекста браузера проходят сквозной сценарий; попытка второго
   игрока открыть чужой снимок возвращает 0 строк.
7. Сканирование зависимостей (`pnpm audit --prod`), сборка не падает на high/critical.

---

## 8. Мониторинг и наблюдаемость

| Что | Как |
|---|---|
| Ошибки клиента | `window.onerror` + Error Boundary → собственная таблица `client_errors` (без PII), либо Sentry с отключённым сбором PII (решение этапа 3) |
| Ошибки Edge Functions | структурированные логи Supabase (`console.log` в JSON), поиск по `actionId` |
| Отклонённые действия | `audit_log` (`action_rejected`, `stale_state`, `seed_attempt`) |
| Расхождение состояния | метрика клиента `resync_count`; рост = баг синхронизации |
| Realtime | Supabase Dashboard: подключения, сообщения/сек, ошибки авторизации каналов |

Алерты (ручные на старте): рост `stale_state` > 5 % действий, `resync_count` > 1 на сессию,
ошибки авторизации каналов > 0.

---

## 9. Приватность

- Собираем минимум: `auth.uid()`, отображаемое имя в комнате, время активности комнат.
- IP-адреса не храним в БД (используются только для rate limit в памяти EF на время окна;
  долговременное хранение не предусмотрено).
- Сторонняя аналитика не подключается; собственные события обезличены и агрегируются.
- Удаление данных и хранение (единая политика, дублируется в `ROADMAP.md` § 3 Q6):
  - по запросу игрока — `delete from rooms where …` каскадно удаляет события, снимки и голоса;
  - `room_events` (полный журнал ходов) удаляются через **90 дней** после финала; сам финал
    (`playthroughs`) остаётся бессрочно как итог;
  - комнаты в статусе `abandoned` (30 дней без активности, § 6.7) удаляются целиком через
    **180 дней** с момента последней активности;
  - каталог и версии сценариев не затрагиваются.
- Локализация: интерфейс на русском, данные (ник) — как ввёл пользователь.

---

## 10. Реакция на инциденты

| Инцидент | Немедленные действия |
|---|---|
| Утечка `service_role` | ротация ключа в Supabase, проверка `audit_log` за период, принудительный выход всех сессий игровых функций |
| Найдена утечка секретов в контенте | снять версию с публикации (`scenarios.status = 'archived'`), активные комнаты остаются на закреплённой версии, но новые не создаются |
| Подозрение на подделку решений | сверка `room_actions` + `room_events` + `audit_log` по комнате; при подтверждении — комната помечается `abandoned`, прохождение не засчитывается |
| Массовая ошибка Realtime | переключение клиента на polling-режим (снимок каждые 3 с) — предусмотрено как аварийный флаг в конфигурации |

Журнал инцидентов ведётся в `docs/INCIDENTS.md` (создаётся при первом инциденте).

---

## 11. Локализация (архитектурная подготовка)

### 11.1. Уровни

| Уровень | Где хранится | Формат |
|---|---|---|
| UI-строки | `packages/i18n/ru.json` | плоские ключи `room.waiting.partner` |
| Контент истории | `scenario_versions.content` | мультиязычные объекты `{ "ru": "…", "en": "…" }` |
| Метаданные каталога | `scenarios.title/tagline/synopsis` (jsonb) | те же мультиязычные объекты |
| Служебные | коды ошибок (`STALE_STATE`) | не переводятся, переводятся их сообщения |

### 11.2. Правила

1. Ни одна строка интерфейса не пишется прямо в JSX — только через `t('key')` с типом
   `MessageKey`, полученным из словаря (`as const satisfies Record<string, string>`).
2. Язык по умолчанию — `ru`; выбор локали хранится в `profiles.locale` и `localStorage`.
3. Форматирование чисел/дат/длительностей — `Intl.*`, без ручных склейок.
4. Плюрализация — `Intl.PluralRules` (для русского: one/few/many), не «if (n===1)».
5. Контент без перевода на выбранную локаль → фолбэк на `ru` + метка «машинно не переведено»
   не используется; вместо этого показывается русский оригинал.
6. Тест: `pnpm i18n:check` сверяет наборы ключей всех локалей на полноту.

Библиотека i18next/intl-messageformat **не подключается на этапе 1**: собственный слой на
`Map`/объектах дешевле, а формат ICU не нужен до появления второй локали. Точка расширения
оставлена: `t()` принимает аргументы, готовые к ICU.

---

## 12. Тестирование

| Уровень | Инструмент | Что проверяем | Обязательность |
|---|---|---|---|
| Движок (unit) | Vitest | переходы, условия, эффекты, финалы, таймеры, `resolveSettings`, детерминизм, «нулевая зависимость от DOM» | 100 % ветвей `apply/project` |
| Контент (contract) | Vitest + Zod | каждый сценарий: схема, ссылочная целостность, достижимость всех финалов, отсутствие висячих `next` | блокирует merge |
| БД (integration) | Vitest + локальный Supabase | RLS: чужой снимок/событие не читается; RPC CAS; идемпотентность действия | блокирует merge |
| E2E | Playwright, два `browserContext` | полный сценарий вдвоём, голосование, таймер, отключение/возврат, финал | блокирует релиз |
| A11y | axe-core в Playwright | AA на 4 ключевых экранах | блокирует релиз |
| Визуальная регрессия | Playwright screenshots | 4 темы × 3 экрана | предупреждение |
| Производительность | Lighthouse CI | LCP/CLS/INP, размер бандла | блокирует релиз при провале бюджета |

### 12.1. Ключевые тест-кейсы движка

1. `apply` не мутирует входное состояние (deep-freeze в тестах).
2. Одинаковый вход → одинаковый выход (500 случайных прогонов, seed фиксирован).
3. Голосование `unanimous`: без второго голоса решение не разрешается.
4. Таймер: при `now >= deadline` применяется `default_option_id`, `reason = 'timeout'`.
5. Скрытый узел не попадает в `project` для чужого места (снапшот-тест).
6. `resolveSettings` возвращает `coerced` там, где значение не поддерживается, и никогда
   не «молчит».
7. Эффекты `addItem`/`addClue` идемпотентны при повторном применении в рамках одного перехода.

---

## 13. Риски и путь миграции

| # | Риск | Вероятность | Влияние | Митигация |
|---|---|---|---|---|
| R1 | Холодный старт Edge Function воспринимается как «лагает» | Средняя | Среднее | Минимальные импорты, пинг при входе в лобби, оптимистичный UI, бюджет p95 ≤ 400 мс |
| R2 | Лимиты Realtime (сообщений/соединений) на бесплатном/малом плане | Средняя | Высокое | События батчатся (1 сообщение на переход), присутствие отдельным каналом, снимок при каждом resync |
| R3 | Необходимость горячего пути при росте | Низкая | Среднее | Движок изолирован; при необходимости состояние кэшируется в EF-инстансе или переносится в «тонкий» Postgres-слой (CAS-функция уже есть) |
| R4 | RLS-производительность на больших объёмах событий | Низкая | Среднее | Индексы `(room_id, seq)`, TTL событий (архив после финала), партиционирование по `room_id` при необходимости |
| R5 | Сложность авторинга контента без редактора | Высокая | Высокое | Строгая схема + линтер графа + эталонный сценарий как шаблон; редактор — отдельный этап |
| R6 | Расхождение локальной и прод-версии Edge Function | Средняя | Среднее | `engine:sync` + `git diff --exit-code` в CI, деплой функций только из CI |
| R7 | Deno-специфика (расширения импортов, отсутствие Node API) | Средняя | Низкое | Движок без зависимостей, ESLint-запреты, ранний smoke-тест EF в CI |
| R8 | Потеря анонимной сессии при очистке браузера | Средняя | Среднее | Код восстановления места (FR-23), «закрепление» аккаунта — этап 3 |
| R9 | Тяжёлые иллюстрации ломают мобильный бюджет | Средняя | Среднее | AVIF/WebP, `srcset`, лимит 250 КБ на кадр, проверка в CI |
| R10 | Сценарии «расползаются» по структуре | Высокая | Среднее | `schema_version` в каждой версии, миграции контента скриптом, валидатор в CI |

### 13.1. Путь миграции на собственный backend (если понадобится)

1. Движок уже изолирован: `packages/engine` переносится в Node/Go-обёртку без изменений
   (кроме способа чтения контента).
2. Транспорт: заменить Realtime на собственный WebSocket-слой, сохранив формат
   `BroadcastEnvelope` и семантику `seq/version`.
3. БД: та же схема Postgres, RLS остаётся дополнительным барьером.
4. Клиент: меняется только модуль `lib/realtime` и `lib/api` — UI и движок не трогаются.

Условие, при котором миграция оправдана: стоимость Realtime/Edge Functions превышает
стоимость эксплуатации собственного сервиса, либо требуется латентность < 100 мс стабильно.

---

## 14. Что должно быть готово к началу этапа 2

Чек-лист входа в реализацию (каждый пункт — проверяемый):

1. **Окружение:** установлены Node.js LTS 22, pnpm 10; `pnpm -v` и `node -v` отвечают.
2. **Репозиторий:** создан отдельный репозиторий `two-minds/` (или явно подтверждено, что
   код платформы живёт в текущем); структура — из § 4.1.
3. **Решения по открытым вопросам:** Q1–Q7 из `PRD.md` § 11 закрыты значениями по умолчанию
   (зафиксированы в `ROADMAP.md`), иначе соответствующие FR уходят в бэклог.
4. **Контент:** один сценарий-эталон («Попутчик») валидируется схемой и проходится до финала
   в ручном прогоне движка.
5. **Supabase:** созданы local-проект и staging; применены миграции; RLS-тесты зелёные.
6. **Согласованность документов:** PRD ↔ ARCHITECTURE ↔ SECURITY ↔ CONTENT_SCHEMA ↔ ROADMAP
   не противоречат друг другу (перекрёстные ссылки проверены).
7. **Бюджеты:** зафиксированы размеры бандла (≤ 180 КБ gzip на маршрут комнаты) и p95
   времени действия (≤ 400 мс) — по ним будут приниматься решения в реализации.

Если пункт 2 не подтверждён — реализация не начинается: смешивать платформу с существующим
проектом «Сила и КБЖУ» нельзя ни по смыслу, ни по зависимостям.

