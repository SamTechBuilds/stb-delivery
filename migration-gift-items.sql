-- Migration: delivery_gift_items table
-- Run in the Supabase SQL Editor for project nlsmlaivhxsfjoxmhvqw.
-- Mirrors the existing public.delivery_assets table and its owner-only RLS
-- (see stb-core/supabase/migrations/20261120000003_deliveries.sql).
-- Safe to re-run: uses IF NOT EXISTS and DROP POLICY IF EXISTS.

create table if not exists public.delivery_gift_items (
  id           uuid primary key default gen_random_uuid(),
  delivery_id  uuid not null references public.deliveries (id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 160),
  description  text check (char_length(description) <= 500),
  storage_path text not null unique
               check (storage_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9][A-Za-z0-9._-]{0,199}$'),
  file_name    text not null check (char_length(file_name) between 1 and 200),
  mime_type    text not null check (char_length(mime_type) between 3 and 120),
  size_bytes   bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  sort_order   integer not null default 0,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = delivery_id::text)
);

create index if not exists delivery_gift_items_delivery_idx
  on public.delivery_gift_items (delivery_id, sort_order);

alter table public.delivery_gift_items enable row level security;

drop policy if exists delivery_gift_items_owner_all on public.delivery_gift_items;
create policy delivery_gift_items_owner_all on public.delivery_gift_items for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

revoke all on public.delivery_gift_items from anon, authenticated;
grant select, insert, update, delete on public.delivery_gift_items to authenticated;

-- Note: the client-facing Edge Functions (delivery-api, delivery-public) must also
-- return gift_items in their payload before clients can see them. That change lives
-- in stb-core and is not part of this file.
