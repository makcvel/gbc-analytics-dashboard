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
1. *«Прочитай `mock_orders.json`, выведи структуру одного заказа и сравни с форматом RetailCRM API v5 `/orders/create` — где не совпадают поля?»*
2. *«Напиши `scripts/upload_to_retailcrm.py`: читает json, маппит поля под v5, шлёт по одному с задержкой 150 мс, логирует success/fail.»*
3. *«Создай таблицу `orders` в Supabase с колонкой `raw jsonb`, включи RLS, разреши select для роли anon.»*
4. *«Напиши `sync_to_supabase.py`: пагинация по `/api/v5/orders` (limit=100), upsert в таблицу `orders`.»*
5. *«Сделай Next.js 14 страницу с тремя карточками (всего, сумма, средний чек) и `BarChart` recharts с группировкой по дням.»*
6. *«Route handler `/api/webhook`: парсит payload RetailCRM, если `totalSumm > TG_THRESHOLD` — шлёт sendMessage в Telegram.»*

### Где застрял и как решил
- **Маппинг полей.** `mock_orders.json` использует snake_case в одних местах и camelCase в других — первый прогон upload-скрипта дал 400 на половине заказов. Решение: функция `normalize()` с `o.get(...) or o.get(...)` для альтернативных ключей + дефолты.
- **RLS в Supabase.** Забыл включить policy для anon — дашборд на Vercel получал пустой массив, в Network был 200 и `[]`. Решение: `sql/schema.sql` с явной policy `for select to anon`.
- **Формат вебхука RetailCRM.** Прилетает не чистый JSON, а form-encoded поле `data` со вложенным `order`. Решение: в route.ts читаем `body.order || body.data?.order || body.data`.
- **Vercel env vars.** `NEXT_PUBLIC_*` нужно перезадеплоить после добавления — иначе они не попадают в клиентский бандл.

### Что бы улучшил при наличии времени
- Realtime-подписку Supabase вместо одноразового fetch на странице
- Фильтр по диапазону дат и статусам
- Отдельный cron для регулярного `sync_to_supabase` (Vercel Cron)
- Тесты на `normalize()` и хэндлер вебхука
