-- Migración 1 (aditiva) del refactor catálogo/admin.
-- Ejecutar a mano en el SQL editor de Supabase. Es idempotente: se puede correr más de una vez.
--
-- Qué hace:
--   1. Agrega products.is_new (boolean) y lo completa desde badge = 'new'.
--   2. Activa RLS en products y crea lectura pública (anon/authenticated).
--   3. Crea el bucket público 'product-images'.
--
-- Escrituras: no se crea ninguna policy de INSERT/UPDATE/DELETE (ni en products ni en
-- storage.objects), así que sólo el service role (que ignora RLS) puede escribir.
-- Los buckets públicos se leen por URL pública sin policy, por eso no se agrega ninguna
-- policy sobre storage.objects.

begin;

alter table products add column if not exists is_new boolean not null default false;

-- Sólo si badge todavía existe (la migración 2 la elimina; esto permite re-correr este archivo).
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'badge'
  ) then
    update public.products set is_new = coalesce(badge = 'new', false);
  end if;
end
$$;

alter table products enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'products' and policyname = 'public read products'
  ) then
    create policy "public read products" on public.products
      for select to anon, authenticated using (true);
  end if;
end
$$;

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

commit;
