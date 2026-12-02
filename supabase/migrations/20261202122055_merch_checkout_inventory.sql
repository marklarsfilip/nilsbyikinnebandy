alter table public.orders
  add column if not exists client_request_id uuid unique;

grant select, update on public.products to service_role;
grant insert on public.orders to service_role;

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

  -- Lock and reserve each product in a stable order to avoid overselling.
  for v_group in
    select (value ->> 'id')::uuid as product_id, sum((value ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_lines) as entry(value)
    group by (value ->> 'id')::uuid
    order by (value ->> 'id')::uuid
  loop
    select id, stock into v_product
    from public.products
    where id = v_group.product_id and active
    for update;
    if not found or v_product.stock < v_group.quantity then
      raise exception using errcode = 'P0001', message = 'ITEM_UNAVAILABLE';
    end if;
    update public.products
    set stock = stock - v_group.quantity, updated_at = now()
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
    if cardinality(v_product.sizes) > 0 and (v_size is null or not (v_size = any(v_product.sizes))) then
      raise exception using errcode = '22023', message = 'Invalid product size';
    end if;
    if cardinality(v_product.sizes) = 0 and v_size is not null then
      raise exception using errcode = '22023', message = 'Unexpected product size';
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
begin
  if old.payment_status = 'pending' and new.payment_status = 'rejected' then
    for v_line in select value from jsonb_array_elements(new.items) as entry(value)
    loop
      update public.products
      set stock = stock + (v_line ->> 'quantity')::integer, updated_at = now()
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
