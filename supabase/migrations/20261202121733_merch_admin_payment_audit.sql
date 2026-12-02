-- Keep product visibility policies separate by Postgres role. Admins can
-- inspect inactive products, while public visitors only see active listings.
drop policy if exists "Public can view active products" on public.products;
drop policy if exists "Admins can manage products" on public.products;
drop policy if exists "Public can read active products" on public.products;
drop policy if exists "Authenticated users can read products" on public.products;
drop policy if exists "Admins can insert products" on public.products;
drop policy if exists "Admins can update products" on public.products;
drop policy if exists "Admins can delete products" on public.products;

create policy "Public can read active products" on public.products
  for select to anon using (active);
create policy "Authenticated users can read products" on public.products
  for select to authenticated using (
    active or exists (
      select 1 from public.user_roles
      where user_id = (select auth.uid()) and role = 'admin'
    )
  );
create policy "Admins can insert products" on public.products
  for insert to authenticated with check (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );
create policy "Admins can update products" on public.products
  for update to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  ) with check (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );
create policy "Admins can delete products" on public.products
  for delete to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );

alter table public.orders
  add column if not exists payment_approved_by uuid references auth.users(id) on delete set null,
  add column if not exists payment_confirmation_source text
    check (payment_confirmation_source in ('manual', 'swish_api'));

revoke update on public.orders from authenticated;
grant update (order_status, payment_status, payment_approved_at, payment_approved_by, payment_confirmation_source)
  on public.orders to authenticated;
