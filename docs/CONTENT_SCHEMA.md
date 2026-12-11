# TWO MINDS — Схема контента (версия 1)

**Версия:** 1.0 · **Дата:** 11.12.2026
**Связанные документы:** `PRD.md` § 7, § 9; `ARCHITECTURE.md` § 5; `SECURITY.md` § 4.2

---

## 1. Зачем этот документ

Сценарий — это **данные**, а не код. Формат должен одновременно:

1. описывать ветвящийся сюжет с личными ветками на 2 игрока;
2. быть проверяемым машиной до публикации (никаких «упало во время игры»);
3. позволять движку детерминированно вычислить переход;
4. не давать клиенту ни одного байта того, что игроку видеть рано.

Схема версионируется: `schema_version: "1"` в корне. Изменение несовместимого поля →
`schema_version: "2"` + миграция существующих сценариев скриптом. Версия схемы **не**
равна версии сценария (см. § 8).

---

## 2. Верхний уровень

```jsonc
{
  "schema_version": "1",
  "slug": "last-number",          // стабильный идентификатор, только [a-z0-9-]
  "version": "1.0.0",             // семвер; публикуется как новая версия
  "title": { "ru": "Последнее число" },
  "tagline": { "ru": "Один счёт. Два ответа." },
  "synopsis": { "ru": "…" },      // без спойлеров, ≤ 280 символов
  "genre": "thriller",
  "players": { "min": 2, "max": 2 },
  "duration_min": 25,
  "age_rating": "16+",
  "themes_supported": ["cinematic", "noir", "vn", "system"],
  "capabilities": { /* § 4: по настройкам + § 5: расширения */ },
  "requiredSettings": { /* § 4 */ },
  "cover": { "asset": "cover.avif", "alt": { "ru": "…" } },
  "start_node": "intro_01",
  "nodes": [ /* § 3 */ ],
  "endings": [ /* § 6 */ ],
  "items": [],                    // словарь предметов
  "clues": [],                    // словарь улик
  "objectives": []                // словарь личных целей
}
```

Обязательные поля: `schema_version`, `slug`, `version`, `title`, `genre`, `players`,
`duration_min`, `capabilities`, `start_node`, `nodes`, `endings`.
`slug` + `version` уникальны в БД; при публикации создаётся запись в `scenario_versions`.

---

## 3. Узлы (`nodes`)

Каждый узел — один «экран» истории. Тип определяется полем `type`.

### 3.1. Общие поля любого узла

```jsonc
{
  "id": "intro_01",                       // [a-z0-9_-], уникален в сценарии
  "type": "scene",                        // scene | dialogue | decision | personal | finale
  "location": { "ru": "Купе, вечер" },    // надзаголовок сцены
  "text": { "ru": "Повествование…" },     // может быть массивом абзацев
  "art": { "asset": "carriage.avif", "alt": { "ru": "…" } },
  "sound": "rain",                        // ключ из манифеста звуков (опционально)
  "requires": [],                         // условия входа (§ 7)
  "effects": [],                          // эффекты при входе в узел (§ 7)
  "next": "intro_02",                     // следующий узел, если тип не решает сам
  "notes": "внутренняя заметка автора"    // не показывается игроку, не попадает в клиент
}
```

`notes` вырезается при публикации и хранится только в исходниках — это гарантирует, что
заметки про секреты не утекут.

### 3.2. `scene`

Линейная сцена: показывает текст и уходит в `next`. Может нести эффекты (`effects`) и
условия (`requires`) — так делаются «вставки», видимые только при определённых флагах.

```jsonc
{ "id": "corridor_03", "type": "scene",
  "location": { "ru": "Коридор" },
  "text": { "ru": "Свет мигает. Дверь 9 заперта." },
  "effects": [{ "type": "setFlag", "flag": "saw_corridor", "value": true }],
  "next": "corridor_choice" }
```

### 3.3. `dialogue`

Реплики по порядку, с указанием говорящего. Личные реплики — через `audience`.

```jsonc
{ "id": "talk_01", "type": "dialogue",
  "lines": [
    { "speaker": { "ru": "Попутчик" }, "text": { "ru": "Вы давно в пути?" } },
    { "speaker": { "ru": "Ты" }, "text": { "ru": "Достаточно." },
      "audience": "seat:1" }
  ],
  "next": "talk_02" }
```

Правило: `audience` сужает видимость, но **не** меняет ход истории. Если нужен разный ход —
это `decision` с `personal`-ветками или узел `personal`, а не «невидимая реплика».

### 3.4. `decision`

Сердце механики. Варианты, голосование, таймер.

```jsonc
{ "id": "choose_door", "type": "decision",
  "prompt": { "ru": "Что вы откроете?" },
  "vote": { "mode": "unanimous", "timeout_sec": 90,
            "default_option_id": "opt_wait" },
  "options": [
    { "id": "opt_left",  "label": { "ru": "Левую дверь" },
      "effects": [{ "type": "goto", "node": "left_room" }] },
    { "id": "opt_right", "label": { "ru": "Правую дверь" },
      "requires": [{ "kind": "flag", "flag": "has_key" }],
      "locked_label": { "ru": "Правую дверь (нужен ключ)" },
      "effects": [{ "type": "goto", "node": "right_room" }] },
    { "id": "opt_wait",  "label": { "ru": "Подождать" } }
  ] }
```

- `vote.mode`: `joint` (решает первый выбор; второй видит результат) | `unanimous`
  (нужны одинаковые голоса; при расхождении открывается раунд обсуждения повторно) |
  `separate` (у каждого своё решение, движок комбинирует через `combine`) | `host`
  (решает ведущий).
- `vote.combine` (только `separate`): `"and" | "or" | "matrix"`; при `matrix` — таблица
  `"combinations": [{ "1": "opt_a", "2": "opt_b", "goto": "node_x" }]`, обязано покрывать
  все пары вариантов (иначе ошибка валидации).
- `timeout_sec` **обязателен** для `unanimous`/`separate`, если
  `capabilities.decisionTimer.default > 0` (иначе нечем закрыть несостоявшееся голосование);
  для `joint`/`host` таймер опционален — действует один игрок. Сервер подставляет ближайшее
  поддерживаемое значение, если игрок выбрал несовместимое (`coerced`, `PRD.md` § 8.2).
- Вариант с невыполненным `requires`: показывается заблокированным (`show_locked: true`,
  по умолчанию) либо скрывается (`show_locked: false`) — скрывать, когда наличие варианта
  само по себе спойлер.
- Если у выбранного варианта нет `effects` с `goto`, движок берёт `next` узла.

**Согласование с настройкой `decisionStyle` (`PRD.md` § 8.1):**

| `decisionStyle` | Что видит игрок | Допустимые `vote.mode` в узле |
|---|---|---|
| `joint` | общий пул вариантов, второй подтверждает | `joint`, `host`, `unanimous` |
| `vote` | каждый голосует, сервер считает по правилу истории | `unanimous`, `separate` (в т.ч. `matrix`) |
| `solo` | действует только место, получившее ход | узел без `vote`, ход через `pauseTurn` |

`unanimous` допустим при обеих «совместных» настройках: единогласие строже подтверждения,
поэтому не конфликтует с `joint`. Конфликт возможен только при `solo` на узле с `vote` —
это ловит `caps_mismatch`, а не тихая подмена настройки.

### 3.5. `personal`

Узел, который видят по-разному — механика «два разума».

```jsonc
{ "id": "personal_letter", "type": "personal",
  "views": {
    "seat:1": { "text": { "ru": "В письме — твой почерк. Ты его не писал." },
                "art": { "asset": "letter_a.avif" },
                "effects": [{ "type": "addClue", "clue": "own_handwriting" }] },
    "seat:2": { "text": { "ru": "В письме — пустой лист." },
                "art": { "asset": "letter_b.avif" } }
  },
  "then": "discuss_letter" }
```

- `views` обязаны покрывать все места от `1` до `players.max`; частичное покрытие — ошибка.
- `then` может быть объектом, различающимся по месту (`{ "seat:1": "a", "seat:2": "b" }`),
  тогда оба игрока уходят в разные ветки до ближайшего общего узла. Если ветки не сходятся —
  ошибка `unreachable_merge` (валидатор, § 9).
- `personal` — единственный тип, где контент **обязан** различаться по местам.

### 3.6. `finale`

```jsonc
{ "id": "end_dawn", "type": "finale",
  "ending_id": "dawn",
  "common_text": { "ru": "Поезд прибывает." },
  "per_seat_text": {
    "seat:1": { "ru": "Ты выходишь первым и не оборачиваешься." },
    "seat:2": { "ru": "Ты остаёшься ещё на минуту." }
  } }
```

`finale` завершает комнату: `rooms.status = 'finished'`, пишется `playthroughs`.
Достижимость **всех** финалов проверяется валидатором (поиск в ширину по графу с учётом
условий; недостижимый финал — ошибка, а не предупреждение).

---

## 4. `capabilities` по настройкам и `requiredSettings`

Сценарий объявляет **возможности**, а не жёсткие значения. Формат повторяет `PRD.md` § 8.2
дословно — это единственный источник правды, дублирование здесь только для удобства чтения.

```jsonc
"capabilities": {
  "duration":          { "supported": [30, 60, 120], "default": 60 },
  "difficulty":        { "supported": ["easy", "normal", "hard"], "default": "normal" },
  "decisionTimer":     { "supported": [0, 120, 180], "default": 180, "forced": false },
  "decisionStyle":     { "supported": ["joint", "vote", "solo"], "default": "joint" },
  "freedom":           { "supported": ["linear", "branching"], "default": "branching" },
  "hiddenObjectives":  { "supported": true, "default": true },
  "pauseOnDisconnect": { "supported": true, "default": true }
},
"requiredSettings": { "decisionStyle": "joint" }
```

| Поле | Смысл |
|---|---|
| `supported` | допустимые значения для этой истории (для `bool` — `true`/`false`) |
| `default` | значение, если игрок не выбрал или настройка не объявлена |
| `forced` | `true` = значение менять нельзя (история требует) → `state: 'forced'` |
| `requiredSettings` | жёсткие требования поверх `supported`; перекрывают выбор игрока всегда |

Правила разрешения (`resolveSettings`, `PRD.md` § 8.2, реализация —
`packages/engine/settings.ts`):

1. `requiredSettings` → `forced`.
2. Значение входит в `supported` → `applied`.
3. Иначе — ближайшее поддерживаемое (`coerced`) с пояснением для игрока.
4. Настройка не объявлена → `default` истории, либо `unsupported`, если истории она
   безразлична и объявить её нельзя.

Результат — `EffectiveSettings` + `SettingResolution[]`
(`applied | coerced | forced | unsupported`); сервер **повторно** разрешает настройки при
создании комнаты и пишет результат в `rooms.effective_settings`. Клиентский расчёт нужен
только для превью в форме (`DESIGN_SYSTEM.md` § 11.3).

`theme` в `capabilities` не входит: тема — оформление, а не контент; каждая история обязана
корректно выглядеть во всех четырёх темах (`themes_supported` — рекомендации, не ограничение).

---

## 5. Расширения `capabilities`: платформенные декларации

К блоку из § 4 добавляются поля, не относящиеся к пользовательским настройкам. Они живут в
том же объекте `capabilities`, поэтому каталог и валидатор читают одно место.

```jsonc
"capabilities": {
  // … поля настроек из § 4 …
  "modes": ["hybrid", "secrets"],     // какие режимы (PRD § 7) история реально поддерживает
  "votes": ["joint", "unanimous"],    // какие механики голосования встречаются в графе
  "personalLayers": true,             // есть ли personal-узлы и личные улики
  "clueSharing": true,                // разрешено действие share_clue
  "maxPlayers": 2,                    // задел на 3–4 места
  "realtimeRequired": true            // на этапе 1 всегда true
}
```

`capabilities` попадает в публичное представление каталога — по нему UI прячет несовместимые
опции **до** создания комнаты. Валидатор сверяет декларации с фактическим графом:

- `modes` содержит `secrets`, но в графе нет ни одного `personal`-узла и ни одной личной
  улики → ошибка `caps_mismatch` (игрок заплатил бы за пустую механику);
- `votes` не содержит `unanimous`, но в графе есть `vote.mode: "unanimous"` → ошибка;
- `clueSharing: false`, но улики помечены `shareable: true` → предупреждение.

---

## 6. Словари: финалы, предметы, улики, цели

### 6.1. `endings`

```jsonc
{ "id": "dawn", "title": { "ru": "Рассвет" },
  "kind": "good",                      // good | neutral | bad | secret
  "requirements": [{ "kind": "flag", "flag": "trust_partner" }],
  "epilogue": { "ru": "…" },           // общий эпилог
  "per_seat_epilogue": { "seat:1": { "ru": "…" } } }
```

Финалы разрешаются по `requirements` (первый подходящий в порядке объявления); последний
обязан иметь пустые `requirements` — «финал по умолчанию». Валидатор это проверяет.

### 6.2. `items`

```jsonc
{ "id": "key_9", "name": { "ru": "Ключ от девятой" },
  "desc": { "ru": "Тёплый, будто только что из рук." },
  "icon": "key", "consumable": true, "shareable": true }
```

### 6.3. `clues`

```jsonc
{ "id": "own_handwriting", "name": { "ru": "Твой почерк" },
  "desc": { "ru": "Письмо написано твоей рукой. Но ты его не писал." },
  "owner": "seat:1",                   // кому принадлежит улика
  "shareable": true,
  "reveals": { "ru": "…" }             // что открывается при показе партнёру
}
```

Улика принадлежит месту, а не «игроку вообще». При смене игрока на месте (восстановление)
улика остаётся у места — это осознанное решение: прогресс привязан к месту в комнате.

### 6.4. `objectives`

```jsonc
{ "id": "obj_learn_name", "title": { "ru": "Узнай его имя" },
  "owner": "seat:2", "hidden": true,
  "complete_on": [{ "kind": "flag", "flag": "knows_name" }],
  "hint": { "ru": "Спроси о билете." } }
```

`hidden: true` — цель не видна партнёру вообще (не «серая», а отсутствует в его снапшоте).

---

## 7. Условия и эффекты

### 7.1. Условия (`requires`, `complete_on`, `requirements`)

Список объектов, объединённых по «И» (внутри списка) и по «ИЛИ» (`any`).

| `kind` | Поля | Проверяет |
|---|---|---|
| `flag` | `flag`, опц. `value`/`seat` | значение флага (по умолчанию `true`) |
| `item` | `item`, опц. `seat` | наличие предмета у места/у партии |
| `clue` | `clue`, опц. `seat` | наличие улики |
| `var` | `name`, `op` (`=`,`!=`,`>`,`>=`,`<`,`<=`), `value` | числовая переменная сценария |
| `visited` | `node` | узел уже посещён |
| `objective` | `objective`, `state` (`done`/`open`) | статус личной цели |
| `setting` | `key`, `value` | эффективная настройка комнаты; `key` ∈ `duration`/`difficulty`/`decisionTimer`/`decisionStyle`/`freedom`/`hiddenObjectives`/`pauseOnDisconnect` (`PRD.md` § 8.1), `value` — из `capabilities.<key>.supported` |
| `mode` | `value` | режим комнаты (`coop`/`secrets`/`hybrid`) |
| `ending` | `ending` | (только в эпилогах/метаданных) был получен финал |
| `any` | `of: Condition[]` | дизъюнкция вложенных условий |

```jsonc
{ "any": [ { "kind": "clue", "clue": "receipt", "seat": "seat:1" },
           { "kind": "flag", "flag": "bribed_conductor" } ] }
```

Ограничения: глубина вложенности `any` ≤ 3; условия не могут ссылаться на будущие узлы
(валидатор проверяет только существующие `id`).

### 7.2. Эффекты (`effects`)

| `type` | Поля | Что делает |
|---|---|---|
| `goto` | `node` | переход в узел (внутри варианта решения) |
| `setFlag` | `flag`, `value`, опц. `seat` | ставит флаг (общий или личный для места) |
| `incVar` | `name`, `by` | меняет числовую переменную |
| `addItem` | `item`, `count`, опц. `seat` | выдаёт предмет |
| `removeItem` | `item` | забирает предмет (не ошибка, если нет — идемпотентно) |
| `addClue` | `clue`, опц. `seat` | выдаёт улику (владелец — из словаря) |
| `revealClue` | `clue` | делает личную улику общей (публичное событие `clue_revealed`) |
| `openObjective` | `objective` | открывает личную цель |
| `closeObjective` | `objective` | закрывает цель (событие `objective_completed`) |
| `pauseTurn` | `seat`, `prompt` | передаёт ход конкретному месту (механика «только он знает») |
| `showPanel` | `panel` (`inventory`/`clues`/`objectives`) | подсвечивает панель |
| `sound` | `key` | запрашивает звук (не критично для логики) |

Эффекты применяются **строго по порядку объявления** и идемпотентны в пределах одного
перехода: `addClue`/`addItem` при повторном применении не дублируют запись (проверка по
`(scenario, node, seat, id)`).

### 7.3. Что эффекты не умеют (сознательно)

- Не могут обращаться к сети, времени или случайности — `apply` чист и детерминирован.
- Не могут удалить улику партнёра или посмотреть его личные данные: движок о них знает,
  но выдать их в события может только по адресату.
- Случайность (`roll`) запрещена на этапе 1: любой исход должен быть воспроизводим, иначе
  «повторить прохождение» невозможно.

---

## 8. Версия схемы, версия сценария и публикация

| Что | Где хранится | Меняется когда |
|---|---|---|
| `schema_version` | в корне файла и в `scenario_versions.schema_version` | при несовместимом изменении формата |
| `version` (семвер) | `scenario_versions.version` | при любом изменении контента |
| `scenarios.current_version_id` | указатель на опубликованную версию | при публикации |
| `rooms.scenario_version_id` | закреплённая версия комнаты | при создании комнаты, **никогда** после |

Пайплайн публикации:

1. Автор правит `packages/content/scenarios/<slug>/scenario.json` и ассеты.
2. `pnpm content:validate` — схема, семантика, ссылки, достижимость (см. § 9).
3. `pnpm content:publish --slug <slug>` вызывает EF `content-publish` с `CONTENT_ADMIN_TOKEN`;
   EF повторно валидирует (не доверяет клиентскому скрипту), пишет `scenario_versions`,
   обновляет `scenarios.current_version_id`, пишет `audit_log` (`content_published`).
4. Активные комнаты остаются на своей версии — публикация никогда не ломает идущую игру.
5. Откат: `content-publish --version <old>` переключает указатель; старые версии не удаляются.

Миграция схемы: `pnpm content:migrate --from 1 --to 2` переписывает файлы и создаёт новую
версию сценария; в БД старые версии остаются валидными для своих комнат.

---

## 9. Правила валидации (Zod + семантический линтер)

### 9.1. Структурные (Zod)

- Все `id` соответствуют `^[a-z0-9][a-z0-9_-]{1,63}$` и уникальны в своей области.
- Каждый текстовый блок — объект локалей с обязательным `ru`.
- `players.min ≥ 2`, `players.max ≤ 4`, `min ≤ max`.
- `duration_min` от 10 до 120.
- `capabilities` содержит все ключи настроек из `PRD.md` § 8.1 (`duration`, `difficulty`,
  `decisionTimer`, `decisionStyle`, `freedom`, `hiddenObjectives`, `pauseOnDisconnect`);
  `default` входит в `supported`; `duration` содержит `duration_min` истории.
- `decision.options` минимум 2, `id` уникальны, `vote.default_option_id` существует.

### 9.2. Семантические (линтер, уровень ошибки)

| Код | Проверка |
|---|---|
| `dangling_ref` | любой `next`/`then`/`goto`/`node` существует |
| `unreachable_node` | каждый узел достижим из `start_node` |
| `unreachable_ending` | каждый финал достижим с учётом условий |
| `no_default_ending` | у последнего финала пустые `requirements` |
| `personal_incomplete` | `views` покрывает места `1..players.max` |
| `unreachable_merge` | ветки `personal.then` сходятся или заканчиваются `finale` |
| `dead_choice` | нет варианта, все `requires` которого заведомо ложны |
| `combine_incomplete` | `matrix` покрывает все пары вариантов |
| `secret_leak` | личный узел не отдаётся в общий `audience` |
| `timeout_missing` | `vote.mode` из `unanimous`/`separate` без `timeout_sec` при `capabilities.decisionTimer.default > 0` |
| `caps_mismatch` | объявленные `capabilities` не подтверждаются графом |
| `missing_asset` | файл в `assets/` существует и указан в манифесте |
| `lang_gap` | нет пустых строк локали, нет `TODO` в текстах |

### 9.3. Предупреждения (не блокируют)

- Узел с более чем 4 вариантами; ветка длиннее 15 узлов без решения; отсутствие `sound`
  у сцены с `art`; повторяющийся текст между узлами (риск «воды»).

---

## 10. Полный пример (сокращённый по текстам, но валидный по структуре)

```jsonc
{
  "schema_version": "1",
  "slug": "last-number",
  "version": "1.0.0",
  "title": { "ru": "Последнее число" },
  "tagline": { "ru": "Один счёт. Два ответа." },
  "synopsis": { "ru": "Ночной поезд, попутчик и счёт, который нельзя назвать дважды." },
  "genre": "thriller",
  "players": { "min": 2, "max": 2 },
  "duration_min": 25,
  "age_rating": "16+",
  "themes_supported": ["cinematic", "noir", "vn", "system"],
  "capabilities": {
    "duration": { "supported": [25, 50], "default": 25 },
    "difficulty": { "supported": ["easy", "normal", "hard"], "default": "normal" },
    "decisionTimer": { "supported": [0, 120, 180], "default": 120 },
    "decisionStyle": { "supported": ["joint", "vote"], "default": "joint" },
    "freedom": { "supported": ["linear", "branching"], "default": "branching" },
    "hiddenObjectives": { "supported": true, "default": true },
    "pauseOnDisconnect": { "supported": true, "default": true },
    "modes": ["hybrid", "coop", "secrets"], "votes": ["joint", "unanimous"],
    "personalLayers": true, "clueSharing": true, "maxPlayers": 2,
    "realtimeRequired": true
  },
  "requiredSettings": { "decisionStyle": "joint" },
  "cover": { "asset": "cover.avif", "alt": { "ru": "Ночное купе, свет лампы" } },
  "start_node": "intro",
  "items": [
    { "id": "ticket", "name": { "ru": "Билет" }, "desc": { "ru": "Мятый." },
      "icon": "ticket", "consumable": false, "shareable": true }
  ],
  "clues": [
    { "id": "wrong_number", "name": { "ru": "Чужое число" },
      "desc": { "ru": "В билете число, которого ты не называл." },
      "owner": "seat:1", "shareable": true,
      "reveals": { "ru": "Число совпадает с датой." } }
  ],
  "objectives": [
    { "id": "obj_name", "title": { "ru": "Узнай его имя" }, "owner": "seat:2", "hidden": true,
      "complete_on": [{ "kind": "flag", "flag": "knows_name" }],
      "hint": { "ru": "Спроси о билете." } }
  ],
  "nodes": [
    { "id": "intro", "type": "scene", "location": { "ru": "Купе, вечер" },
      "text": { "ru": "Поезд идёт третьи сутки. Напротив — человек, который не спит." },
      "art": { "asset": "carriage.avif", "alt": { "ru": "Купе в полутьме" } },
      "next": "first_words" },

    { "id": "first_words", "type": "decision",
      "prompt": { "ru": "Начать разговор?" },
      "vote": { "mode": "joint" },
      "options": [
        { "id": "talk", "label": { "ru": "Спросить о билете" },
          "effects": [{ "type": "goto", "node": "letter" }] },
        { "id": "silence", "label": { "ru": "Молчать" },
          "effects": [{ "type": "setFlag", "flag": "silent_start" },
                      { "type": "goto", "node": "intro" }] }
      ] },

    { "id": "letter", "type": "personal",
      "views": {
        "seat:1": { "text": { "ru": "В билете — твой почерк. Ты его не заполнял." },
                    "effects": [{ "type": "addClue", "clue": "wrong_number" }] },
        "seat:2": { "text": { "ru": "Билет чистый. Совсем." },
                    "effects": [{ "type": "addItem", "item": "ticket" }] }
      },
      "then": "final_pick" },

    { "id": "final_pick", "type": "decision",
      "prompt": { "ru": "Назвать число?" },
      "vote": { "mode": "unanimous", "timeout_sec": 90, "default_option_id": "no" },
      "options": [
        { "id": "yes", "label": { "ru": "Назвать" },
          "requires": [{ "kind": "clue", "clue": "wrong_number" }],
          "locked_label": { "ru": "Назвать (нужна улика)" },
          "effects": [{ "type": "goto", "node": "end_dawn" }] },
        { "id": "no", "label": { "ru": "Промолчать" },
          "effects": [{ "type": "goto", "node": "end_night" }] }
      ] },

    { "id": "end_dawn", "type": "finale", "ending_id": "dawn",
      "common_text": { "ru": "Поезд прибывает." },
      "per_seat_text": { "seat:1": { "ru": "Ты выходишь первым." },
                         "seat:2": { "ru": "Ты остаёшься ещё на минуту." } } },

    { "id": "end_night", "type": "finale", "ending_id": "night",
      "common_text": { "ru": "Поезд едет дальше." } }
  ],
  "endings": [
    { "id": "dawn", "title": { "ru": "Рассвет" }, "kind": "good",
      "requirements": [{ "kind": "clue", "clue": "wrong_number" }],
      "epilogue": { "ru": "Вы узнали, чей это почерк." } },
    { "id": "night", "title": { "ru": "Ночь" }, "kind": "neutral",
      "requirements": [], "epilogue": { "ru": "Никто ничего не назвал." } }
  ]
}
```

Что показывает пример:
- личная ветка (`letter`) даёт **разные** улики местам, и общий переход (`final_pick`) их
  снова сводит — типовая механика «узнали разное, решайте вместе»;
- `requires` на улику делает выбор недоступным, но не скрытым: игрок видит, что можно,
  если партнёр поделится (`share_clue`);
- `unanimous` + `default_option_id` — комната не зависнет, если один отвлёкся.

---

## 11. Чек-лист автора перед публикацией

1. `pnpm content:validate` без ошибок (предупреждения просмотрены).
2. Прогон в локальном Supabase на двух вкладках до каждого финала.
3. Проверено: личные улики не видны партнёру (вторая вкладка, панель «Только для тебя»).
4. Проверено: при `decisionTimer: 0` ни один `decision` не требует `timeout_sec`.
5. Проверено: в режиме `coop` нет узлов, дающих разный текст без причины.
6. Все иллюстрации ≤ 250 КБ, AVIF/WebP, есть `alt`.
7. Тексты вычитаны: нет `TODO`, нет спойлеров в `synopsis` и на обложке.
8. Версия увеличена по семверу; `notes` не содержат секретов (они всё равно вырезаются).
9. Ветки сходятся; недостижимых узлов и финалов нет.
10. Публикация выполнена через EF, запись `content_published` есть в `audit_log`.
