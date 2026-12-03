alter table public.products
  add column if not exists stock_by_size jsonb not null default '{}'::jsonb;

-- Preserve each product's total stock while distributing existing stock evenly
-- across its distinct sizes. Products without sizes keep the empty-string key.
update public.products as p
set stock_by_size = case
  when cardinality(p.sizes) = 0 then jsonb_build_object('', p.stock)
  else (
    select jsonb_object_agg(
      distinct_sizes.size,
      (p.stock / counts.variant_count)
        + case when distinct_sizes.variant_number <= p.stock % counts.variant_count then 1 else 0 end
    )
    from (
      select size, row_number() over (order by size)::integer as variant_number
      from (select distinct unnest(p.sizes) as size) as unique_sizes
    ) as distinct_sizes
    cross join (
      select count(distinct size)::integer as variant_count
      from unnest(p.sizes) as sizes(size)
    ) as counts
  )
end
where p.stock_by_size = '{}'::jsonb;

alter table public.products
  add constraint products_stock_by_size_is_object
  check (jsonb_typeof(stock_by_size) = 'object');

create or replace function public.create_merch_order(
  p_client_request_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_lines jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_group record;
  v_product record;
  v_line jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_size text;
  v_stock_key text;
  v_variant_stock integer;
  v_items jsonb := '[]'::jsonb;
  v_total integer := 0;
  v_order_id uuid;
begin
  if coalesce((select auth.jwt() ->> 'role'), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'Service role required';
  end if;

  if p_client_request_id is null
    or length(trim(coalesce(p_customer_name, ''))) < 2
    or length(trim(coalesce(p_customer_email, ''))) < 5
    or length(trim(coalesce(p_customer_phone, ''))) < 6 then
    raise exception using errcode = '22023', message = 'Invalid customer details';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid cart';
  end if;
  if jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 50 then
    raise exception using errcode = '22023', message = 'Invalid cart size';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_lines) as entry(value)
    where jsonb_typeof(value) <> 'object'
      or value ->> 'id' is null
      or coalesce(value ->> 'quantity', '') !~ '^[1-9][0-9]{0,2}$'
  ) then
    raise exception using errcode = '22023', message = 'Invalid cart item';
  end if;

  select id, total_sek into v_order_id, v_total
  from public.orders where client_request_id = p_client_request_id;
  if v_order_id is not null then
    return jsonb_build_object('order_id', v_order_id, 'total_sek', v_total);
  end if;

  -- Lock rows in a stable order and reserve against the selected variant.
  for v_group in
    select
      (value ->> 'id')::uuid as product_id,
      nullif(trim(value ->> 'size'), '') as size,
      sum((value ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_lines) as entry(value)
    group by (value ->> 'id')::uuid, nullif(trim(value ->> 'size'), '')
    order by (value ->> 'id')::uuid, nullif(trim(value ->> 'size'), '') nulls first
  loop
    select id, stock, stock_by_size, sizes into v_product
    from public.products
    where id = v_group.product_id and active
    for update;
    if not found then
      raise exception using errcode = 'P0001', message = 'ITEM_UNAVAILABLE';
    end if;

    if cardinality(v_product.sizes) > 0 and (v_group.size is null or not (v_group.size = any(v_product.sizes))) then
      raise exception using errcode = '22023', message = 'Invalid product size';
    end if;
    if cardinality(v_product.sizes) = 0 and v_group.size is not null then
      raise exception using errcode = '22023', message = 'Unexpected product size';
    end if;

    v_stock_key := coalesce(v_group.size, '');
    v_variant_stock := coalesce((v_product.stock_by_size ->> v_stock_key)::integer, 0);
    if v_variant_stock < v_group.quantity then
      raise exception using errcode = 'P0001', message = 'ITEM_UNAVAILABLE';
    end if;

    update public.products
    set stock = stock - v_group.quantity,
        stock_by_size = jsonb_set(stock_by_size, array[v_stock_key], to_jsonb(v_variant_stock - v_group.quantity), true),
        updated_at = now()
    where id = v_group.product_id;
  end loop;

  for v_line in select value from jsonb_array_elements(p_lines) as entry(value)
  loop
    v_product_id := (v_line ->> 'id')::uuid;
    v_quantity := (v_line ->> 'quantity')::integer;
    v_size := nullif(trim(v_line ->> 'size'), '');

    select id, name, price_sek, sizes into v_product
    from public.products where id = v_product_id and active;
    if not found then
      raise exception using errcode = 'P0001', message = 'ITEM_UNAVAILABLE';
    end if;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'id', v_product.id,
      'name', v_product.name,
      'price', v_product.price_sek,
      'quantity', v_quantity,
      'size', v_size
    ));
    v_total := v_total + v_product.price_sek * v_quantity;
  end loop;

  insert into public.orders (
    client_request_id, customer_name, customer_email, customer_phone, items, total_sek
  ) values (
    p_client_request_id, trim(p_customer_name), lower(trim(p_customer_email)), trim(p_customer_phone), v_items, v_total
  ) returning id into v_order_id;

  return jsonb_build_object('order_id', v_order_id, 'total_sek', v_total);
end;
$$;

revoke all on function public.create_merch_order(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_merch_order(uuid, text, text, text, jsonb) to service_role;

create or replace function public.restore_stock_after_order_rejection()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_line jsonb;
  v_stock_key text;
  v_variant_stock integer;
begin
  if old.payment_status = 'pending' and new.payment_status = 'rejected' then
    for v_line in select value from jsonb_array_elements(new.items) as entry(value)
    loop
      v_stock_key := coalesce(nullif(trim(v_line ->> 'size'), ''), '');
      update public.products
      set stock_by_size = jsonb_set(
            stock_by_size,
            array[v_stock_key],
            to_jsonb(coalesce((stock_by_size ->> v_stock_key)::integer, 0) + (v_line ->> 'quantity')::integer),
            true
          ),
          stock = stock + (v_line ->> 'quantity')::integer,
          updated_at = now()
      where id = (v_line ->> 'id')::uuid;
    end loop;
  end if;
  return new;
end;
$$;

revoke all on function public.restore_stock_after_order_rejection() from public, anon, authenticated;
drop trigger if exists restore_merch_stock_after_rejection on public.orders;
create trigger restore_merch_stock_after_rejection
  after update of payment_status on public.orders
  for each row execute function public.restore_stock_after_order_rejection();
