alter table public.orders
  add column if not exists customer_marked_paid_at timestamptz;

grant update (payment_status, order_status, customer_marked_paid_at)
  on public.orders to service_role;

grant select (id, client_request_id, payment_status, order_status, customer_marked_paid_at)
  on public.orders to service_role;
