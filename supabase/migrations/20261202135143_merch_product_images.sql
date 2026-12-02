-- Product photography is public for shoppers; only merch admins may upload/delete.
alter table public.products
  add column if not exists image_paths text[] not null default '{}';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'merch-products',
  'merch-products',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Merch admins can upload product images" on storage.objects;
create policy "Merch admins can upload product images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'merch-products'
    and exists (
      select 1 from public.user_roles
      where user_id = (select auth.uid()) and role = 'admin'
    )
  );

drop policy if exists "Merch admins can delete product images" on storage.objects;
create policy "Merch admins can delete product images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'merch-products'
    and exists (
      select 1 from public.user_roles
      where user_id = (select auth.uid()) and role = 'admin'
    )
  );
