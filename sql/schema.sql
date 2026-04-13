-- Run this in Supabase → SQL Editor

create table if not exists orders (
  id            bigint primary key,
  number        text,
  created_at    timestamptz,
  status        text,
  total_summ    numeric,
  customer_name text,
  raw           jsonb
);

create index if not exists orders_created_at_idx on orders (created_at desc);

-- Allow the dashboard (anon key in browser) to read orders
alter table orders enable row level security;

drop policy if exists "orders are readable by anon" on orders;
create policy "orders are readable by anon"
  on orders for select
  to anon
  using (true);
