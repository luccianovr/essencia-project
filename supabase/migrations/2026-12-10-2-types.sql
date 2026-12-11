-- Migración 2 (destructiva) del refactor catálogo/admin.
-- Ejecutar a mano en el SQL editor de Supabase DESPUÉS de scripts/migrate-images.ts y ANTES del deploy.
-- Re-ejecutable: cada conversión sólo corre si la columna todavía es text; los constraints se recrean.
--
-- Control previo (correrlo aparte): debe devolver 0 filas.
-- select id, price, volume from products where price !~ '^\$?(\d{1,3}(\.\d{3})+|\d+)$' or volume !~ '^\d+$';

begin;

do $$
begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'products' and column_name = 'price') = 'text' then
    execute 'alter table public.products alter column price drop default';
    execute $q$alter table public.products alter column price type integer
      using nullif(regexp_replace(price, '\D', '', 'g'), '')::integer$q$;
  end if;
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'products' and column_name = 'volume') = 'text' then
    execute 'alter table public.products alter column volume drop default';
    execute $q$alter table public.products alter column volume type integer
      using nullif(regexp_replace(volume, '\D', '', 'g'), '')::integer$q$;
  end if;
end
$$;

alter table products alter column price set not null;
alter table products alter column volume set not null;

alter table products drop column if exists stock_status, drop column if exists badge;

alter table products drop constraint if exists products_price_check;
alter table products drop constraint if exists products_volume_check;
alter table products drop constraint if exists products_stock_count_check;
alter table products drop constraint if exists products_concentration_check;
alter table products drop constraint if exists products_categories_check;

alter table products add constraint products_price_check check (price >= 0);
alter table products add constraint products_volume_check check (volume > 0);
alter table products add constraint products_stock_count_check check (stock_count >= 0);
alter table products add constraint products_concentration_check check (concentration in ('EDP','EDT'));
alter table products add constraint products_categories_check
  check (cardinality(categories) > 0 and categories <@ array['hombre','mujer','unisex']::text[]);

commit;
