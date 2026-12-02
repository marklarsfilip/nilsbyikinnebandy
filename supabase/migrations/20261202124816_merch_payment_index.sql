create index if not exists orders_payment_approved_by_idx
  on public.orders (payment_approved_by)
  where payment_approved_by is not null;
