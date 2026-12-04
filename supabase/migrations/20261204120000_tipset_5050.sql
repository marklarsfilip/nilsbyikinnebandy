-- 50/50-tipset: visitors buy coupons with 1/X/2 picks for Nilsby IK's games
-- after the new year plus a tie-breaker (Nilsby's total goals). Coupons are
-- paid by Swish and approved manually by an admin. Only approved coupons are
-- shown publicly, with first name and last-name initial only.

create table if not exists public.tipset_rounds (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  price_sek integer not null check (price_sek > 0),
  -- Share of approved stakes that goes to the prize pot (50/50).
  prize_share numeric(3, 2) not null default 0.50 check (prize_share > 0 and prize_share <= 1),
  -- Guaranteed minimum prizes. The pot grows past them once half of the
  -- approved stakes exceed their sum; the split keeps the same ratio.
  min_first_prize_sek integer not null check (min_first_prize_sek >= 0),
  min_second_prize_sek integer not null check (min_second_prize_sek >= 0),
  closes_at timestamptz not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.tipset_matches (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.tipset_rounds(id) on delete cascade,
  position smallint not null check (position >= 1),
  solidsport_slug text,
  home_team text not null,
  away_team text not null,
  nilsby_is_home boolean not null,
  starts_at timestamptz not null,
  home_score smallint check (home_score >= 0),
  away_score smallint check (away_score >= 0),
  outcome text generated always as (
    case
      when home_score is null or away_score is null then null
      when home_score > away_score then '1'
      when home_score = away_score then 'X'
      else '2'
    end
  ) stored,
  updated_at timestamptz not null default now(),
  unique (round_id, position),
  check ((home_score is null) = (away_score is null))
);

create table if not exists public.tipset_tickets (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.tipset_rounds(id) on delete restrict,
  purchase_id uuid not null,
  purchase_code text not null,
  ticket_number smallint not null check (ticket_number between 1 and 20),
  first_name text not null check (length(first_name) between 1 and 60),
  last_name text not null check (length(last_name) between 1 and 80),
  phone text not null check (length(phone) between 6 and 20),
  picks text[] not null check (
    cardinality(picks) >= 1
    and array_position(picks, null) is null
    and picks <@ array['1', 'X', '2']
  ),
  tiebreaker_goals smallint not null check (tiebreaker_goals between 0 and 300),
  price_sek integer not null check (price_sek > 0),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'approved', 'rejected')),
  payment_reviewed_at timestamptz,
  payment_reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (purchase_id, ticket_number)
);

create index if not exists tipset_tickets_round_status_idx on public.tipset_tickets (round_id, payment_status);
create index if not exists tipset_tickets_purchase_code_idx on public.tipset_tickets (purchase_code);
create index if not exists tipset_tickets_reviewed_by_idx on public.tipset_tickets (payment_reviewed_by)
  where payment_reviewed_by is not null;

alter table public.tipset_rounds enable row level security;
alter table public.tipset_matches enable row level security;
alter table public.tipset_tickets enable row level security;

-- Visitors read rounds, matches and approved coupons through the security
-- definer functions below. Direct table access is admin only.
revoke all on public.tipset_rounds from anon, authenticated;
revoke all on public.tipset_matches from anon, authenticated;
revoke all on public.tipset_tickets from anon, authenticated;

grant select on public.tipset_rounds to authenticated;
grant select, update (home_score, away_score, updated_at) on public.tipset_matches to authenticated;
grant select, update (payment_status, payment_reviewed_at, payment_reviewed_by) on public.tipset_tickets to authenticated;

drop policy if exists "Admins can read tipset rounds" on public.tipset_rounds;
create policy "Admins can read tipset rounds" on public.tipset_rounds
  for select to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );

drop policy if exists "Admins can read tipset matches" on public.tipset_matches;
create policy "Admins can read tipset matches" on public.tipset_matches
  for select to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );
drop policy if exists "Admins can record tipset results" on public.tipset_matches;
create policy "Admins can record tipset results" on public.tipset_matches
  for update to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  ) with check (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );

drop policy if exists "Admins can read tipset tickets" on public.tipset_tickets;
create policy "Admins can read tipset tickets" on public.tipset_tickets
  for select to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );
drop policy if exists "Admins can review tipset payments" on public.tipset_tickets;
create policy "Admins can review tipset payments" on public.tipset_tickets
  for update to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  ) with check (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );

-- The round shown on the site: the newest active one.
create or replace function public.tipset_current_round_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.tipset_rounds where active order by created_at desc limit 1;
$$;
revoke all on function public.tipset_current_round_id() from public, anon, authenticated;

-- Round, matches with results and the prize pot. Safe for anonymous visitors.
create or replace function public.get_tipset_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_round public.tipset_rounds;
  v_approved integer;
  v_pot integer;
  v_min_total integer;
  v_first integer;
begin
  select * into v_round from public.tipset_rounds where id = public.tipset_current_round_id();
  if not found then
    return null;
  end if;

  select count(*)::integer, coalesce(sum(price_sek), 0)::integer
  into v_approved, v_pot
  from public.tipset_tickets
  where round_id = v_round.id and payment_status = 'approved';

  v_min_total := v_round.min_first_prize_sek + v_round.min_second_prize_sek;
  v_pot := greatest(v_min_total, floor(v_pot * v_round.prize_share)::integer);
  v_first := case when v_min_total = 0 then v_pot
                  else round(v_pot::numeric * v_round.min_first_prize_sek / v_min_total)::integer end;

  return jsonb_build_object(
    'id', v_round.id,
    'name', v_round.name,
    'price_sek', v_round.price_sek,
    'prize_share', v_round.prize_share,
    'min_first_prize_sek', v_round.min_first_prize_sek,
    'min_second_prize_sek', v_round.min_second_prize_sek,
    'closes_at', v_round.closes_at,
    'is_open', now() < v_round.closes_at,
    'approved_tickets', v_approved,
    'pot_sek', v_pot,
    'first_prize_sek', v_first,
    'second_prize_sek', v_pot - v_first,
    'matches', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'position', m.position,
        'home_team', m.home_team,
        'away_team', m.away_team,
        'nilsby_is_home', m.nilsby_is_home,
        'starts_at', m.starts_at,
        'home_score', m.home_score,
        'away_score', m.away_score,
        'outcome', m.outcome
      ) order by m.position)
      from public.tipset_matches m where m.round_id = v_round.id
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_tipset_overview() from public;
grant execute on function public.get_tipset_overview() to anon, authenticated;

-- Approved coupons for the public standings. Last name is reduced to an
-- initial and the phone number is never returned.
create or replace function public.get_tipset_standings()
returns table (
  id uuid,
  display_name text,
  picks text[],
  tiebreaker_goals smallint,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id,
         t.first_name || ' ' || upper(left(t.last_name, 1)) || '.',
         t.picks,
         t.tiebreaker_goals,
         t.created_at
  from public.tipset_tickets t
  where t.round_id = public.tipset_current_round_id()
    and t.payment_status = 'approved'
  order by t.created_at;
$$;
revoke all on function public.get_tipset_standings() from public;
grant execute on function public.get_tipset_standings() to anon, authenticated;

-- Creates one purchase with 1–20 coupons. Idempotent on p_request_id so a
-- retried submit does not create duplicates. Prices come from the round.
create or replace function public.submit_tipset_tickets(p_request_id uuid, p_tickets jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_round public.tipset_rounds;
  v_match_count integer;
  v_code text;
  v_existing record;
  v_ticket jsonb;
  v_number integer := 0;
  v_first text;
  v_last text;
  v_phone text;
  v_picks text[];
  v_tiebreaker integer;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if p_request_id is null then
    raise exception using errcode = '22023', message = 'INVALID_REQUEST';
  end if;

  select purchase_code, count(*)::integer as tickets, sum(price_sek)::integer as total
  into v_existing
  from public.tipset_tickets
  where purchase_id = p_request_id
  group by purchase_code;
  if found then
    return jsonb_build_object('purchase_code', v_existing.purchase_code, 'tickets', v_existing.tickets, 'total_sek', v_existing.total);
  end if;

  select * into v_round from public.tipset_rounds where id = public.tipset_current_round_id();
  if not found or now() >= v_round.closes_at then
    raise exception using errcode = 'P0001', message = 'TIPSET_CLOSED';
  end if;

  select count(*)::integer into v_match_count from public.tipset_matches where round_id = v_round.id;
  if v_match_count = 0 then
    raise exception using errcode = 'P0001', message = 'TIPSET_CLOSED';
  end if;

  if jsonb_typeof(p_tickets) is distinct from 'array'
    or jsonb_array_length(p_tickets) < 1
    or jsonb_array_length(p_tickets) > 20 then
    raise exception using errcode = '22023', message = 'INVALID_TICKETS';
  end if;

  loop
    v_code := '';
    for i in 1..5 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::integer, 1);
    end loop;
    v_code := 'T' || v_code;
    exit when not exists (select 1 from public.tipset_tickets where purchase_code = v_code);
  end loop;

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
      v_round.id, p_request_id, v_code, v_number,
      v_first, v_last, v_phone, v_picks, v_tiebreaker, v_round.price_sek
    );
  end loop;

  return jsonb_build_object('purchase_code', v_code, 'tickets', v_number, 'total_sek', v_number * v_round.price_sek);
end;
$$;
revoke all on function public.submit_tipset_tickets(uuid, jsonb) from public;
grant execute on function public.submit_tipset_tickets(uuid, jsonb) to anon, authenticated;

-- Spring 2027 round: Nilsby IK's division 5 games after the new year, from
-- SolidSport. Coupons close when the first game starts.
do $$
declare
  v_round_id uuid;
begin
  if exists (select 1 from public.tipset_rounds) then
    return;
  end if;

  insert into public.tipset_rounds (name, price_sek, prize_share, min_first_prize_sek, min_second_prize_sek, closes_at)
  values ('50/50-tipset våren 2027', 50, 0.50, 2000, 500, '2027-01-09 14:00:00+01')
  returning id into v_round_id;

  insert into public.tipset_matches (round_id, position, solidsport_slug, home_team, away_team, nilsby_is_home, starts_at) values
    (v_round_id, 1, '7fk5djsx', 'Billingsfors IBK U', 'Nilsby IK', false, '2027-01-09 14:00:00+01'),
    (v_round_id, 2, '3iegl0b4', 'Nilsby IK', 'Nordmarkens IBF', true, '2027-01-16 14:00:00+01'),
    (v_round_id, 3, 'mq297dz5', 'Nilsby IK', 'BK Vålberg U', true, '2027-01-23 14:00:00+01'),
    (v_round_id, 4, 'vhx9gnz2', 'Grums IBK U', 'Nilsby IK', false, '2027-02-06 15:55:00+01'),
    (v_round_id, 5, '204w1scj', 'Nilsby IK', 'Åmotfors IF', true, '2027-02-13 14:00:00+01'),
    (v_round_id, 6, 'mn7ckvcf', 'IFK Åmål', 'Nilsby IK', false, '2027-02-27 14:00:00+01'),
    (v_round_id, 7, 'qq3htozb', 'Nilsby IK', 'Säffle IBF', true, '2027-03-06 12:00:00+01');
end;
$$;
