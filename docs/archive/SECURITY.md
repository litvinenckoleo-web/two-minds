# TWO MINDS — Безопасность и модель доступа

**Версия:** 1.0 · **Дата:** 11.12.2026
**Связанные документы:** `ARCHITECTURE.md` § 3, § 5, § 6; `PRD.md` § 10

---

## 1. Что именно защищаем

| Актив | Почему важен | Последствие утечки/подмены |
|---|---|---|
| **Секретный контент партнёра** | На нём построена вся механика режимов `secrets`/`hybrid` | Игра теряет смысл; один игрок знает всё |
| **Честность решений** | Решения определяют финал | Один игрок «прокручивает» нужный финал |
| **Прогресс комнаты** | Игрок возвращается через день | Потеря прохождения, недоверие |
| **Доступ к комнате** | Посторонний может испортить игру | Вандализм, утечка личных сообщений |
| **Учётные данные и ключи** | Компромисс = полный доступ к БД | Утечка всех комнат и контента |
| **Персональные данные** | Ник, время активности | Минимальны, но всё равно не публичны |

**Главная модель угроз:** любопытный технически грамотный игрок (DevTools, скрипты,
подмена запросов) и партнёр, который хочет подсмотреть. Не защищаемся от целенаправленной
DDoS-атаки и от компрометации самой платформы Supabase.

---

## 2. Модель идентичности

### 2.1. Анонимная сессия — базовая

- При первом входе клиент вызывает `supabase.auth.signInAnonymously()`.
- Выдаётся настоящий JWT с `auth.uid()`, `role = 'authenticated'`, `is_anonymous = true`.
- Токен автоматически обновляется SDK; хранится в `localStorage` браузера.
- Анонимный uid — единственный идентификатор игрока в БД (`room_players.player_id`).

**Почему так, а не «своя кука с токеном комнаты»:** любой самодельный токен пришлось бы
проверять в каждом RPC и Edge Function вручную; Supabase Auth даёт криптографически
подписанный JWT, интегрированный с RLS и Realtime-авторизацией. RLS-политика
`player_id = auth.uid()` работает без дополнительного кода.

### 2.2. «Закрепление» аккаунта (этап 3, заложено)

`supabase.auth.linkIdentity` / `updateUser({ email })` — анонимный пользователь становится
постоянным, сохраняя `auth.uid()` и всю историю. Миграция данных не требуется.

На этапе 2 этот сценарий **не реализуется** (решение Q7 в `ROADMAP.md` § 3): единственный
способ вернуть прогресс на другом устройстве — код восстановления из § 2.3.

### 2.3. Восстановление места

- При создании/вступлении сервер генерирует `recovery_secret` (32 байта, base32), хранит
  **только** `sha256` в `room_players.recovery_hash`, отдаёт открытый секрет один раз.
- Клиент показывает его в лобби («код восстановления») и хранит локально.
- На новом устройстве: `POST /room-recover` с `{ roomCode, recoverySecret }` → сервер
  проверяет хеш (сравнение постоянного времени), переписывает `player_id` места на новый
  `auth.uid()`, логирует событие в `audit_log`, инвалидирует старый секрет.
- Ограничение: 5 попыток в час на комнату; после 5 — блокировка до ручного разбора.

**Важно:** секрет восстановления — не «пароль от комнаты». Он даёт доступ только к своему
месту, не к комнате в целом, и не позволяет занять чужое место.

---

## 3. Модель доступа (кто что может)

| Таблица / операция | anonymous JWT | Игрок комнаты | Ведущий | service_role |
|---|---|---|---|---|
| `scenario_catalog` (select) | ✅ все опубликованные | ✅ | ✅ | ✅ |
| `scenarios`, `scenario_versions` (select) | ❌ | ❌ | ❌ | ✅ |
| `rooms` (select) | только свои (членство) | ✅ своя | ✅ своя | ✅ |
| `rooms` (insert/update) | ❌ | ❌ | частично через RPC | ✅ |
| `room_players` (select) | только своя строка + состав комнаты без секретов | ✅ | ✅ | ✅ |
| `room_players` (update) | только `connected/last_seen` своей строки | ✅ | ✅ | ✅ |
| `room_snapshots` (select) | только `player_id = auth.uid()` | ✅ | ✅ | ✅ |
| `room_events` (select) | только `audience = 'all'` или своё место | ✅ | ✅ | ✅ |
| `decisions` (select) | только своей комнаты, только видимые опции | ✅ | ✅ | ✅ |
| `votes` (select) | **только своих голосов** до разрешения | частично | ✅ | ✅ |
| `player_clues` / `player_objectives` | только свои | ✅ | ✅ | ✅ |
| `playthroughs` (select) | только свои (`player_ids @> array[uid]`) | ✅ | ✅ | ✅ |
| `audit_log` | ❌ | ❌ | ❌ | ✅ |
| `genres`, `visual_themes` | ✅ read | ✅ | ✅ | ✅ |

Правило: **никогда не выдавать `select` на таблицу, где лежит чужое личное, рассчитывая на
фильтр в приложении.** Фильтр — в политике.

---

## 4. Row Level Security: конкретные политики

Все таблицы создаются с `alter table … enable row level security;` и **без политик по
умолчанию** (то есть запрещено всё). Политики добавляются явно.

### 4.1. Вспомогательные функции

```sql
-- Определяет, является ли текущий пользователь членом комнаты
create or replace function public.is_room_member(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from room_players rp
    where rp.room_id = p_room and rp.player_id = auth.uid()
  );
$$;

-- Возвращает место текущего пользователя в комнате (1/2/…, null)
create or replace function public.current_seat(p_room uuid)
returns smallint language sql stable security definer set search_path = public as $$
  select rp.seat from room_players rp
  where rp.room_id = p_room and rp.player_id = auth.uid();
$$;

-- Является ли пользователь ведущим комнаты
create or replace function public.is_room_host(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from rooms r
                 where r.id = p_room and r.host_player_id = auth.uid());
$$;
```

Важно: `security definer` + фиксированный `search_path` — иначе возможна подмена объектов.

### 4.2. Каталог и контент

```sql
alter table genres          enable row level security;
alter table visual_themes   enable row level security;
alter table scenarios       enable row level security;
alter table scenario_versions enable row level security;

create policy genres_read  on genres        for select using (true);
create policy themes_read  on visual_themes for select using (true);

-- Публичной роли НЕ выдаём доступ к самим сценариям: только через view
revoke all on scenarios from anon, authenticated;
revoke all on scenario_versions from anon, authenticated;
grant select on scenario_catalog to anon, authenticated;
```

`scenario_catalog` — представление без `security_invoker`, выполняющееся от владельца;
оно отдаёт **только** карточные поля и `capabilities`, но не `nodes`, `endings`, `clues`.
Доступ к полному контенту — исключительно через `service_role` внутри Edge Function.

### 4.3. Комнаты

```sql
alter table rooms enable row level security;

create policy rooms_select_member on rooms
  for select to authenticated
  using (is_room_member(id) or host_player_id = auth.uid());

-- Прямых insert/update от клиента нет: только через RPC с SECURITY DEFINER.
revoke insert, update, delete on rooms from anon, authenticated;
```

### 4.4. Игроки

```sql
alter table room_players enable row level security;

-- Видеть состав своей комнаты (ник, место, готовность, онлайн) — можно.
create policy players_select_room on room_players
  for select to authenticated
  using (is_room_member(room_id));

-- Менять можно только свои поля подключения, и только у себя.
create policy players_update_self on room_players
  for update to authenticated
  using (player_id = auth.uid())
  with check (player_id = auth.uid());

-- Скрытые поля (recovery_hash) не должны попадать в клиент:
revoke select (recovery_hash) on room_players from anon, authenticated;
```

`room_players` содержит только «социальные» данные. Никаких личных улик и целей здесь нет —
они в отдельных таблицах с `player_id`.

### 4.5. Состояние и события

```sql
alter table room_state     enable row level security;
alter table room_snapshots enable row level security;
alter table room_events    enable row level security;

create policy state_select_member on room_state
  for select to authenticated using (is_room_member(room_id));

create policy snapshots_select_own on room_snapshots
  for select to authenticated using (player_id = auth.uid());

create policy events_select_by_audience on room_events
  for select to authenticated
  using (
    is_room_member(room_id)
    and (
      audience = 'all'
      or audience = 'seat:' || coalesce(current_seat(room_id)::text, '0')
      or audience = 'player:' || auth.uid()::text
    )
  );

-- Клиент не пишет состояние и события напрямую.
revoke insert, update, delete on room_state, room_snapshots, room_events
  from anon, authenticated;
```

**Почему `audience` сравним в политике.** Событие адресуется месту, а место берётся из
`room_players` по `auth.uid()`. Даже если клиент вручную запросит `GET /rest/v1/room_events`,
RLS отсечёт чужие строки — PostgREST применит политику к запросу.

### 4.6. Решения, голоса, журнал

```sql
alter table decisions enable row level security;
alter table votes     enable row level security;

create policy decisions_select_member on decisions
  for select to authenticated using (is_room_member(room_id));

-- Голос игрока виден только ему до разрешения решения.
create policy votes_select_own_or_resolved on votes
  for select to authenticated
  using (
    player_id = auth.uid()
    or exists (select 1 from decisions d
               where d.id = votes.decision_id and d.state in ('resolved','expired'))
  );

alter table player_clues      enable row level security;
alter table player_objectives enable row level security;

create policy clues_select_own on player_clues
  for select to authenticated using (player_id = auth.uid());

create policy objectives_select_own on player_objectives
  for select to authenticated using (player_id = auth.uid());

alter table playthroughs enable row level security;
create policy playthroughs_select_own on playthroughs
  for select to authenticated
  using (playthroughs.player_ids @> array[auth.uid()] or true
         and exists (select 1 from room_players rp
                     where rp.room_id = playthroughs.room_id
                       and rp.player_id = auth.uid()));
```

Запись во все перечисленные таблицы — только `service_role` (внутри `commit_transition`).

---

## 5. Realtime: авторизация каналов

Supabase Realtime использует **Realtime Authorization** для приватных каналов: подписка
разрешается политикой RLS на таблице `realtime.messages`, где доступны `extension`, `topic`
и `auth.uid()`.

```sql
-- Разрешаем чтение (receive) только тем, кто вправе слушать топик
create policy "room read own public topic"
on realtime.messages for select to authenticated
using (
  realtime.messages.extension in ('broadcast', 'presence')
  and (
    -- общий канал комнаты
    (split_part(realtime.messages.topic, ':', 1) = 'room'
     and is_room_member((split_part(realtime.messages.topic, ':', 2))::uuid))
    or
    -- личный канал места: room:<roomId>:seat:<n>
    (split_part(realtime.messages.topic, ':', 1) = 'room'
     and split_part(realtime.messages.topic, ':', 3) = 'seat'
     and split_part(realtime.messages.topic, ':', 4) = current_seat(
           (split_part(realtime.messages.topic, ':', 2))::uuid)::text)
    or
    -- presence комнаты
    (split_part(realtime.messages.topic, ':', 1) = 'presence'
     and is_room_member((split_part(realtime.messages.topic, ':', 3))::uuid))
  )
);

-- broadcast в каналы комнаты инициирует только сервер (service_role);
-- клиенту разрешаем лишь presence-трекинг собственного состояния.
create policy "presence write self"
on realtime.messages for insert to authenticated
with check (
  realtime.messages.extension = 'presence'
  and is_room_member((split_part(realtime.messages.topic, ':', 3))::uuid)
);
```

Правила, которые из этого следуют:

1. Клиент **не может** отправить broadcast в канал комнаты — только сервер.
2. Клиент **не может** подписаться на `seat:<чужое место>` — политика сравнивает номер места
   с `current_seat(room)`, который берётся из БД по `auth.uid()`.
3. Даже при ошибке в приложении (например, UI подписался на «не тот» канал) платформа
   откажет в подписке и вернёт ошибку авторизации канала.

**Дополнительная страховка:** тело личных событий формируется на сервере и уже не содержит
чужих данных. То есть утечка возможна только при ошибке в движке — и это отдельно покрыто
тестом E2E «чужой снимок не читается».

---

## 6. Проверки на сервере и защита от подмены

### 6.1. Каждая Edge Function проверяет (по порядку)

| # | Проверка | Отказ |
|---|---|---|
| 1 | Наличие и валидность JWT (платформа) | 401 `UNAUTHENTICATED` |
| 2 | Схема тела запроса (ручные guard-функции движка, без внешних зависимостей) | 400 `BAD_REQUEST` |
| 3 | Членство: `auth.uid()` есть в `room_players` этой комнаты | 403 `NOT_A_MEMBER` |
| 4 | Статус комнаты: `active` (кроме `start/pause/resume`) | 409 `ROOM_STATE_INVALID` |
| 5 | Ход: если `turn_seat` задан — действовать может только это место | 409 `NOT_YOUR_TURN` |
| 6 | Версия: `expectedVersion = room_state.version` | 409 `STALE_STATE` |
| 7 | Антидубль по `(room_id, actor_id, action_id)` | 200 `replayed: true` |
| 8 | Существование цели действия: `node_id` = текущий узел, `choice_id` есть в узле | 422 `INVALID_ACTION` |
| 9 | Доступность выбора: `requires` (флаги/улики/настройки) выполнены | 422 `CHOICE_UNAVAILABLE` |
| 10 | Таймер: решение не истекло | 409 `DECISION_EXPIRED` |
| 11 | Уникальность голоса: нет голоса этого игрока в этом решении | 409 `ALREADY_VOTED` |
| 12 | Лимит частоты действий | 429 `RATE_LIMITED` |

Всё, что не прошло — пишется в `audit_log` с `event = 'action_rejected'` и причиной. Клиент
получает код ошибки и понятный текст, но **не** внутренние детали.

### 6.2. Чего клиент не может

| Вектор | Почему не работает |
|---|---|
| «Прислать новое состояние» | Тело действия типизировано; состояние вычисляет сервер |
| «Прислать события» | Клиент не имеет прав записи в `room_events` (`revoke insert`) |
| «Играть за партнёра» | Все действия подписаны `auth.uid()`; `actor_id` берётся из JWT, а не из тела |
| «Подсмотреть снимок партнёра» | RLS `player_id = auth.uid()` |
| «Подписаться на чужой канал» | RLS на `realtime.messages` |
| «Переиграть решение» | `expectedVersion` + CAS + `decision.state` |
| «Отправить решение дважды» | PK `room_actions` + уникальность `votes` |
| «Ускорить таймер» | Время проверяет сервер (`now()`), у клиента только отображение |
| «Создать комнату с любыми настройками» | `resolveSettings` выполняется сервером заново |
| «Читать закрытый сценарий» | Нет SELECT-прав на `scenarios`/`scenario_versions` |

### 6.3. Почему не подписываем решения криптографией

Рассматривался вариант с HMAC-подписью действий на клиенте. Отвергнут: ключ подписи пришлось
бы держать на клиенте (или выдавать динамически), а серверная авторитетность уже решает
задачу полностью. Подпись добавила бы сложность без выигрыша — единственный реальный эффект
даёт проверка на сервере.

---

## 7. Лимиты частоты и антифлуд

| Действие | Лимит | Где реализовано | Ответ |
|---|---|---|---|
| Создание комнаты | 10 / час на `uid`, 30 / час на IP | EF `room-create` + `rate_limits` | 429 `RATE_LIMITED` |
| Вступление по коду | 20 / час на `uid`, 60 / час на IP | EF `room-join` | 429 |
| Подбор кода комнаты (6 символов) | 10 неверных попыток / 10 мин на IP, затем 1 / мин | EF `room-join` | 429 + `audit_log` |
| Восстановление места | 5 / час на комнату | EF `room-recover` | 429 |
| Игровое действие | 30 / мин на игрока (реально нужно ≤ 6) | EF `game-action`, `rate_limits` | 429 `RATE_LIMITED` |
| Присутствие | 1 обновление / 15 с | клиент + `room_players.last_seen_at` | молча игнорируется |

Принципы:
- Счётчики по `uid` — скользящее окно в таблице `rate_limits(key, window_start, count)`
  (ключ `uid:<uuid>`), переживают перезапуск функции.
- Счётчики по IP живут **только в памяти Edge Function** в пределах короткого окна (≤ 10 мин)
  и в БД не пишутся: долговременного хранения IP нет (`ARCHITECTURE.md` § 9). При нескольких
  инстансах функции это осознанно «мягкий» лимит — второй барьер даёт лимит по `uid`.
- Лимиты не должны мешать игре: нормальный игрок никогда не увидит 429 на действиях.
- Сработавший лимит всегда пишется в `audit_log` (иначе невозможно отличить атаку от бага).

---

## 8. Секреты и инфраструктурные правила

Полный список переменных и окружений — `ARCHITECTURE.md` § 7. Здесь только правила
обращения:

1. В репозитории нет ни одного значения секрета — только `.env.example` с именами.
2. `service_role` существует только в окружении Edge Functions; в браузерном коде это
   нарушение сборки (ESLint + проверка в CI).
3. Ротация: смена `service_role`/`anon` — при любом подозрении на утечку, а также планово
   раз в 12 месяцев. `anon`-ключ считается публичным по определению и защищён RLS.
4. Публикация контента защищена отдельным `CONTENT_ADMIN_TOKEN` (header
   `x-admin-token`, сравнение постоянного времени). Токен не совпадает с `service_role`.
5. Локальная разработка использует только локальный Supabase (Docker); прод-ключи на машину
   разработчика не копируются.
6. Логи EF не содержат тел запросов с персональными данными: логируются `actionId`,
   `roomId`, `uid`, код ошибки.
7. Экспорт данных/бэкапы (Supabase) хранятся с шифрованием провайдера; доступ — только
   владельцу проекта.

---

## 9. Модель угроз: сводка «угроза → защита → проверка»

| Угроза | Защита | Как проверяем |
|---|---|---|
| Партнёр читает чужие улики | `audience` в событиях + `room_snapshots.player_id = auth.uid()` + RLS | интеграционный тест: второй игрок запрашивает снимок партнёра → 0 строк |
| Клиент подделывает выбор | `apply` только на сервере, тело — типизированное намерение | тест: запрос с чужим `choiceId` → 422 |
| Двойная отправка создаёт двойной эффект | PK `room_actions` + `actionId` | тест: три одинаковых запроса → одна версия состояния |
| Посторонний входит в комнату по коду | 6-символьный код + лимит попыток + истечение кода | тест: 11 неверных попыток → 429 |
| Посторонний читает комнату по ссылке | ссылка содержит код, но чтение требует членства (RLS) | тест: чужой JWT → 403/0 строк |
| Второй игрок занимает то же место | `seat` уникален в комнате, `SEAT_BUSY` | тест: два разных `uid` на место 1 |
| Игрок видит будущий узел в DevTools | контент не покидает сервер; в клиенте только проекция | ревизия сети: в ответах нет `nodes` |
| Инъекция SQL через действие | параметризованные запросы / RPC с типизированными аргументами | код-ревью + тест с `'; drop table` |
| XSS через ник/текст | React экранирует; `dangerouslySetInnerHTML` запрещён ESLint; CSP без `unsafe-eval` | линт + axe/Playwright |
| CSS-инъекция через локализованный текст | только `textContent`/JSX-дети, никаких `style={{...content}}` | код-ревью |
| Кража `anon`-ключа и массовые анонимные сессии | RLS ограничивает данные; лимиты создания комнат | нагрузочный тест лимитов |
| Спуфинг присутствия | `presence` только для своего места и своей сессии | тест: трекинг чужого ключа отклоняется |
| Утечка секрета восстановления | хранится только `sha256`, показывается один раз | ревизия: в БД нет открытого секрета |
| Случайная публикация недоделанного сценария | `status` + подтверждение публикации + `audit_log` | процесс публикации (§ 4.1 CONTENT_SCHEMA) |

---

## 10. Чек-лист безопасности перед релизом

1. В `apps/web` нет `service_role` и нет переменных, начинающихся не с `VITE_`.
2. Все таблицы с данными игроков имеют `ENABLE ROW LEVEL SECURITY` и хотя бы одну политику.
3. Тест «чужой снимок/событие/улика → 0 строк» зелёный в CI.
4. Тест «подписка на чужой seat-канал → отказ» зелёный.
5. Идемпотентность: повтор действия не меняет `version`.
6. Все Edge Functions проверяют членство и статус комнаты до любой записи.
7. Все ошибки возвращают коды, не внутренние тексты/стеки.
8. CSP/HSTS/nosniff/Referrer-Policy включены на проде (проверка `curl -I`).
9. Секреты заданы в Supabase/Vercel, отсутствуют в git-истории (`git log -S`).
10. Лимиты частоты включены и покрыты тестом.
11. Логи не содержат ников/секретов восстановления.
12. Инструкция реакции на инциденты (`ARCHITECTURE.md` § 10) актуальна и доступна.

---

## 11. Что сознательно не делаем на этапе 1

| Не делаем | Почему | Когда вернуться |
|---|---|---|
| Двухфакторная аутентификация | Нет аккаунтов с паролями | После «закрепления» аккаунта |
| E2E-шифрование приватных заметок | Сервер обязан уметь проекцию и скрытие; шифрование сломало бы логику | Не планируется |
| Капча на входе | Анонимный вход не имеет form-based точки входа | При массовом абьюзе |
| Отдельный антифрод-сервис | Объём данных не оправдывает | При партнёрском росте |
| WAF перед Supabase | Supabase уже ограничивает; CSP + лимиты покрывают | При публичном запуске с рекламой |
