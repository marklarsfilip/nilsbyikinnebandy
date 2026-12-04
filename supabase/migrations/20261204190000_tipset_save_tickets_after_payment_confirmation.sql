-- Keep ticket contents in the browser while the user is deciding whether to
-- pay. The public submit RPC is now called only after the user confirms that
-- they paid, and it accepts the payment reference shown in the modal.

drop function if exists public.submit_tipset_tickets(uuid, jsonb);

create function public.submit_tipset_tickets(
  p_request_id uuid,
  p_purchase_code text,
  p_tickets jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_round public.tipset_rounds;
  v_match_count integer;
  v_existing record;
  v_ticket jsonb;
  v_number integer := 0;
  v_first text;
  v_last text;
  v_phone text;
  v_picks text[];
  v_tiebreaker integer;
begin
  if p_request_id is null or p_purchase_code is null or p_purchase_code !~ '^T[A-HJ-NP-Z2-9]{8}$' then
    raise exception using errcode = '22023', message = 'INVALID_TICKETS';
  end if;
  if jsonb_typeof(p_tickets) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'INVALID_TICKETS';
  end if;
  if jsonb_array_length(p_tickets) < 1 or jsonb_array_length(p_tickets) > 20 then
    raise exception using errcode = '22023', message = 'INVALID_TICKETS';
  end if;

  -- Serialize attempts using the same payment code, including concurrent
  -- submissions, while allowing a retried request to return its first result.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_purchase_code)::bigint);

  select purchase_code, count(*)::integer as tickets, sum(price_sek)::integer as total
  into v_existing
  from public.tipset_tickets
  where purchase_id = p_request_id
  group by purchase_code;
  if found then
    return jsonb_build_object('purchase_code', v_existing.purchase_code, 'tickets', v_existing.tickets, 'total_sek', v_existing.total);
  end if;

  if exists (select 1 from public.tipset_tickets where purchase_code = p_purchase_code) then
    raise exception using errcode = '23505', message = 'PURCHASE_CODE_IN_USE';
  end if;

  select * into v_round from public.tipset_rounds where id = public.tipset_current_round_id();
  if not found or now() >= v_round.closes_at then
    raise exception using errcode = 'P0001', message = 'TIPSET_CLOSED';
  end if;

  select count(*)::integer into v_match_count from public.tipset_matches where round_id = v_round.id;
  if v_match_count = 0 then
    raise exception using errcode = 'P0001', message = 'TIPSET_CLOSED';
  end if;

  for v_ticket in select value from jsonb_array_elements(p_tickets) as entry(value)
  loop
    v_number := v_number + 1;
    if jsonb_typeof(v_ticket) <> 'object' or jsonb_typeof(v_ticket -> 'picks') <> 'array' then
      raise exception using errcode = '22023', message = 'INVALID_TICKETS';
    end if;

    v_first := trim(coalesce(v_ticket ->> 'first_name', ''));
    v_last := trim(coalesce(v_ticket ->> 'last_name', ''));
    v_phone := regexp_replace(coalesce(v_ticket ->> 'phone', ''), '[^0-9+]', '', 'g');
    select array_agg(upper(value) order by ordinality)
    into v_picks
    from jsonb_array_elements_text(v_ticket -> 'picks') with ordinality;

    if length(v_first) not between 1 and 60
      or length(v_last) not between 1 and 80
      or v_phone !~ '^\+?[0-9]{6,15}$'
      or coalesce(v_ticket ->> 'tiebreaker_goals', '') !~ '^[0-9]{1,3}$'
      or cardinality(v_picks) is distinct from v_match_count
      or not (v_picks <@ array['1', 'X', '2']) then
      raise exception using errcode = '22023', message = 'INVALID_TICKETS';
    end if;
    v_tiebreaker := (v_ticket ->> 'tiebreaker_goals')::integer;
    if v_tiebreaker > 300 then
      raise exception using errcode = '22023', message = 'INVALID_TICKETS';
    end if;

    insert into public.tipset_tickets (
      round_id, purchase_id, purchase_code, ticket_number,
      first_name, last_name, phone, picks, tiebreaker_goals, price_sek
    ) values (
      v_round.id, p_request_id, p_purchase_code, v_number,
      v_first, v_last, v_phone, v_picks, v_tiebreaker, v_round.price_sek
    );
  end loop;

  return jsonb_build_object(
    'purchase_code', p_purchase_code,
    'tickets', v_number,
    'total_sek', v_number * v_round.price_sek
  );
end;
$$;

revoke all on function public.submit_tipset_tickets(uuid, text, jsonb) from public;
grant execute on function public.submit_tipset_tickets(uuid, text, jsonb) to anon, authenticated;
