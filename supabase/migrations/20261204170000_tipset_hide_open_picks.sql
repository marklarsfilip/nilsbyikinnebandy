-- Keep other people's coupons from being copied before it matters:
-- the public standings only reveal a pick once that match has a result, and
-- the tie-breaker answer only once an admin has published the final answer
-- key (every match has a result and results_published_at is set). Hidden
-- values are removed in the database, so no visitor-side code ever sees them.

alter table public.tipset_rounds
  add column if not exists results_published_at timestamptz;

grant update (results_published_at) on public.tipset_rounds to authenticated;

drop policy if exists "Admins can publish tipset results" on public.tipset_rounds;
create policy "Admins can publish tipset results" on public.tipset_rounds
  for update to authenticated using (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  ) with check (
    exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
  );

-- True when the tie-breaker may be shown: published and every match decided.
create or replace function public.tipset_results_published(p_round_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select r.results_published_at is not null
      and exists (select 1 from public.tipset_matches m where m.round_id = r.id)
      and not exists (select 1 from public.tipset_matches m where m.round_id = r.id and m.outcome is null)
    from public.tipset_rounds r
    where r.id = p_round_id
  ), false);
$$;
revoke all on function public.tipset_results_published(uuid) from public, anon, authenticated;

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
         array(
           select case when m.outcome is not null then t.picks[m.position] end
           from public.tipset_matches m
           where m.round_id = t.round_id
           order by m.position
         ),
         case when public.tipset_results_published(t.round_id) then t.tiebreaker_goals end,
         t.created_at
  from public.tipset_tickets t
  where t.round_id = public.tipset_current_round_id()
    and t.payment_status = 'approved'
  order by t.created_at;
$$;
revoke all on function public.get_tipset_standings() from public;
grant execute on function public.get_tipset_standings() to anon, authenticated;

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
    'results_published', public.tipset_results_published(v_round.id),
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
