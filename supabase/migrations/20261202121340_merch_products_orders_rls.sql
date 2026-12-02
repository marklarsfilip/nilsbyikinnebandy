-- Merch catalog and order records for Nilsby IK.
-- Run this migration in the Supabase SQL editor or with the Supabase CLI.

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null default '',
  price_sek integer not null check (price_sek >= 0),
  stock integer not null default 0 check (stock >= 0),
  sizes text[] not null default '{}',
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  total_sek integer not null check (total_sek >= 0),
  payment_method text not null default 'swish' check (payment_method = 'swish'),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'approved', 'rejected')),
  order_status text not null default 'new'
    check (order_status in ('new', 'processing', 'fulfilled', 'cancelled')),
  swish_payment_reference text,
  payment_approved_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

drop policy if exists "Admins can read roles" on public.user_roles;
drop policy if exists "Users can read their own role" on public.user_roles;
create policy "Users can read their own role" on public.user_roles
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Public can view active products" on public.products;
create policy "Public can view active products" on public.products
  for select to anon, authenticated using (
    active or exists (
      select 1 from public.user_roles
      where user_id = (select auth.uid()) and role = 'admin'
    )
  );
drop policy if exists "Admins can manage products" on public.products;
create policy "Admins can manage products" on public.products
  for all to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  ) with check (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );

drop policy if exists "Admins can view orders" on public.orders;
create policy "Admins can view orders" on public.orders
  for select to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );
drop policy if exists "Admins can update orders" on public.orders;
create policy "Admins can update orders" on public.orders
  for update to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  ) with check (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );

-- No public order insert or payment approval policy. Checkout validates
-- prices/stock server-side; only admins can later record a manual confirmation.
revoke all on public.user_roles from anon, authenticated;
revoke all on public.products from anon, authenticated;
revoke all on public.orders from anon, authenticated;

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select, update (order_status) on public.orders to authenticated;
grant select on public.user_roles to authenticated;

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_payment_status_idx on public.orders (payment_status);
create index if not exists products_active_sort_idx on public.products (active, sort_order);
