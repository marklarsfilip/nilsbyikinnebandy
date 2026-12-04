-- Close the spring 2027 round at 12:00 on the day of the first game,
-- two hours before face-off, instead of at the game start.
update public.tipset_rounds
set closes_at = '2027-01-09 12:00:00+01'
where name = '50/50-tipset våren 2027';
