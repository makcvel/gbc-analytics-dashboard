# GBC Analytics Dashboard — тестовое задание

Мини-дашборд заказов: **RetailCRM → Supabase → Next.js (Vercel) + Telegram-бот**.

## Стек
- **Backend-скрипты:** Python 3.11, `requests`, `supabase-py`
- **Frontend:** Next.js 14 (App Router) + Recharts, деплой на Vercel
- **БД:** Supabase (Postgres)
- **Уведомления:** Telegram Bot API через webhook RetailCRM → Vercel Route Handler
- **AI-инструмент:** Claude Code CLI

## Структура
```
.
├── app/                       # Next.js дашборд
│   ├── layout.tsx
│   ├── page.tsx               # графики + таблица
│   └── api/webhook/route.ts   # вебхук RetailCRM → Telegram
├── scripts/
│   ├── upload_to_retailcrm.py # шаг 2: загрузка mock_orders.json в CRM
│   ├── sync_to_supabase.py    # шаг 3: CRM → Supabase
│   └── requirements.txt
├── sql/schema.sql             # таблица orders + RLS
├── .env.example
├── package.json
└── README.md
```

## Запуск с нуля

### 1. Аккаунты
- RetailCRM (демо), Supabase (free), Vercel, Telegram Bot (через @BotFather)
- В RetailCRM: *Настройки → Интеграция → Ключи доступа к API* → создать ключ
- В Supabase: New Project → запомнить `Project URL`, `anon key`, `service_role key`
- В @BotFather: `/newbot` → токен; написать боту любое сообщение и получить `chat_id` через `https://api.telegram.org/bot<TOKEN>/getUpdates`

### 2. Подготовка
```bash
git clone <твой-репо> && cd gbc-analytics-dashboard
cp .env.example .env
# заполнить все переменные в .env
```

### 3. Supabase: создать таблицу
Открыть Supabase → SQL Editor → выполнить содержимое `sql/schema.sql`.

### 4. Загрузить mock_orders.json в RetailCRM
```bash
pip install -r scripts/requirements.txt
python scripts/upload_to_retailcrm.py mock_orders.json
```
Проверить в админке RetailCRM, что появились 50 заказов.

### 5. Синхронизировать CRM → Supabase
```bash
python scripts/sync_to_supabase.py
```
Проверить в Supabase Table Editor, что таблица `orders` заполнена.

### 6. Дашборд локально
```bash
npm install
# создать .env.local с NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev          # http://localhost:3000
```

### 7. Деплой на Vercel
- Запушить репо в GitHub
- vercel.com → Add New → Project → Import репо
- В Environment Variables добавить:
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `TG_TOKEN`, `TG_CHAT_ID`, `TG_THRESHOLD=50000`
- Deploy → получить публичный URL

### 8. Telegram-уведомления
В RetailCRM: *Настройки → Интеграция → Webhooks* → добавить:
- URL: `https://<your-app>.vercel.app/api/webhook`
- События: `order.create` (и при желании `order.update`)

Создать в RetailCRM тестовый заказ на сумму > 50 000 ₸ → в Telegram должно прилететь уведомление → сделать скриншот.

## Что отдать
- 🔗 Дашборд: `https://<your-app>.vercel.app`
- 🔗 GitHub: `https://github.com/<you>/gbc-analytics-dashboard`
- 🖼️ Скриншот Telegram-уведомления: `screenshots/telegram.png`

---

## Работа с Claude Code CLI

### Какие промпты давал
1. *«Прочитай README, скачай `mock_orders.json`, покажи сколько заказов, структуру первого и сравни с тем что ожидает `normalize()` — подходит маппинг или нужно поправить?»*
2. *«Поправь `normalize()`: `externalId` с fallback на `mock-{index}`, название товара из `productName` вместо `name`.»*
3. *«Добавь в `normalize()` поля `orderType`, `orderMethod`, `delivery`. `customFields` пока не трогай — `utm_source` требует предварительно созданного кастомного поля в AdminRetailCRM`.»*
4. *«Создай `.env`, сделай dry-run — запусти скрипт только для первого заказа через `--limit 1`.»*
5. *«Убери из payload `orderType`, `orderMethod`, `status` — RetailCRM вернул 400: "OrderType with code=eshop-individual does not exist", пусть CRM сам подставит дефолты.»*
6. *«Переключись с `POST /orders/create` на upsert через `POST /orders/{externalId}/edit?createIfNotFound=true` — RetailCRM API v5 не поддерживает DELETE (405), нужна идемпотентная заливка.»*
7. *«Раскидай `createdAt` случайно по последним 14 дням (`random.seed(42)`) — RetailCRM проставлял today, и на графике была одна палка вместо временного ряда.»*
8. *«Создай `.env.local` с `NEXT_PUBLIC_*` и запусти `npm run dev`.»*
9. *«Инициализируй git, убедись что `.env` не попал в коммит, запушь в GitHub.»*
10. *«Добавь диагностическое логирование в `/api/webhook` — разобраться почему Telegram не получает уведомления.»*

### Где застрял и как решил
- **Python на Windows.** Команды `python` и `python3` не работали в bash-шелле — нашёл интерпретатор по полному пути `C:\Users\...\Python312\python.exe` и использовал его напрямую для всех запусков.
- **Плоская структура мока.** `mock_orders.json` хранит поля покупателя (`firstName`, `lastName`, `phone`, `email`) на верхнем уровне, без вложенного объекта `customer`. Пришлось строить fallback-цепочки в `normalize()`: `(o.get("customer") or {}).get("firstName") or o.get("firstName")`.
- **Нет идентификатора заказа.** В моке нет ни `id`, ни `externalId`, ни `number` — без уникального `externalId` RetailCRM создаёт дубли. Решение: генерируем `mock-{index}` через `enumerate(orders, start=1)`.
- **График — одна палка.** RetailCRM проставлял `createdAt = today` для всех заказов (поля даты в моке нет). Дашборд выглядел пусто. Решение: генерируем случайную дату в диапазоне последних 14 дней с `random.seed(42)` для воспроизводимости.
- **RetailCRM не даёт DELETE.** После dry-run нужно было удалить тестовый заказ перед полной заливкой — API вернул 405. Решение: перешли на `POST /orders/{externalId}/edit` с параметром `createIfNotFound=true` — upsert, который работает идемпотентно без предварительной очистки.
- **Справочники в демо-аккаунте пустые.** Коды `eshop-individual` и `shopping-cart` не существуют в свежем RetailCRM-аккаунте — скрипт давал 400 на каждом заказе. Решение: убрали `orderType`, `orderMethod`, `status` из payload, CRM подставил дефолтные значения из аккаунта.
- **Раздел Webhooks исчез в новом UI.** Webhooks в актуальном интерфейсе RetailCRM настраиваются не через отдельный раздел, а через *Автоматизация → Триггеры → Действие «Выполнить HTTP-запрос»*.
- **Синтаксис шаблона триггера.** Переменные в body триггера RetailCRM используют синтаксис `{{ order.field }}`, а не `{{ trigger.order.field }}`. С неправильным синтаксисом переменные не подставлялись, body был невалидным JSON, Vercel парсил пустой объект и Telegram ничего не получал.
- **Двойное срабатывание триггера.** Событие «Изменение заказа» срабатывает дважды: при создании и при автоматическом переходе статуса. Known limitation — фиксится добавлением условия фильтрации в настройках триггера.

### Что бы улучшил при наличии времени
- Realtime-подписку Supabase вместо одноразового fetch на странице
- Фильтр по диапазону дат и статусам
- Отдельный cron для регулярного `sync_to_supabase` (Vercel Cron)
- Тесты на `normalize()` и хэндлер вебхука
