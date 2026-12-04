-- Do not reveal picks for a match before its scheduled start, even if an
-- administrator has entered a score early. Keep the release decision in the
-- database so it cannot be bypassed through the browser or Data API.

create or replace function public.tipset_results_published(p_round_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select r.results_published_at is not null
      and exists (
        select 1 from public.tipset_matches m where m.round_id = r.id
      )
      and not exists (
        select 1 from public.tipset_matches m
        where m.round_id = r.id
          and (m.starts_at > now() or m.outcome is null)
      )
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
           select case
                    when m.starts_at <= now() and m.outcome is not null
                    then t.picks[m.position]
                  end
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
