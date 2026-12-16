-- Expand only. Run once against the existing serving tables.
begin;
set local lock_timeout = '5s';
lock table public.serving_teams, public.serve_signups in share row exclusive mode;

select (select count(*) from public.serving_teams) as teams,
       (select count(*) from public.serve_signups) as signups;

-- The name is already the stable group identifier used by both clients.
create table public.serving_groups (
  name text primary key,
  sort_order integer not null,
  unique (name, sort_order)
);
alter table public.serving_groups enable row level security;
revoke all on public.serving_groups from public, anon, authenticated;
grant select on public.serving_groups to anon, authenticated;
create policy "Read serving group headings" on public.serving_groups
  for select to anon, authenticated using (true);

-- Conflicting orders fail the primary key check and roll back the transaction.
insert into public.serving_groups select distinct group_name, group_sort from public.serving_teams;
-- Preserve the choices available in the existing team editor even if a group is empty.
insert into public.serving_groups values
  ('Frontline Teams', 10), ('Creative & Technical', 20), ('Next Generation', 30), ('Support', 40)
on conflict (name) do nothing;

-- group_sort is an old API field. The composite FK enforces a faithful mirror
-- even for concurrent writes and cascades edits made in the canonical table.
alter table public.serving_teams add constraint serving_teams_group_fk
  foreign key (group_name, group_sort) references public.serving_groups(name, sort_order)
  on update cascade;
create index serving_teams_group_idx on public.serving_teams(group_name, group_sort);

create function public.copy_serving_group_order() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  select sort_order into strict new.group_sort from public.serving_groups where name = new.group_name;
  return new;
end;
$$;
create trigger copy_serving_group_order before insert or update of group_name, group_sort
on public.serving_teams for each row execute function public.copy_serving_group_order();

-- Older installations lack the column. Inline REFERENCES only runs when it is added.
alter table public.serve_signups add column if not exists team_id uuid
  references public.serving_teams(id) on update cascade on delete set null;
do $$
begin
  if not exists (
    select 1 from pg_constraint c
    where c.conrelid = 'public.serve_signups'::regclass and c.contype = 'f'
      and c.confrelid = 'public.serving_teams'::regclass and c.confupdtype = 'c'
      and c.confdeltype = 'n' and c.convalidated
      and c.conkey = array[(select attnum from pg_attribute where attrelid = c.conrelid and attname = 'team_id')]
      and c.confkey = array[(select attnum from pg_attribute where attrelid = c.confrelid and attname = 'id')]
  ) then raise exception 'Unexpected signup team foreign key. Review the schema before continuing.';
  end if;
end;
$$;
create index if not exists idx_serve_signups_team_id on public.serve_signups(team_id);

update public.serve_signups s set team_id = t.id from public.serving_teams t
where s.team_id is null and s.team_key = t.team_key;
select id as unmatched_signup_id, team_key from public.serve_signups where team_id is null;

-- Snapshot columns preserve the original label across renames and hard deletes.
-- New ID-based requests derive both values on the server. Existing form clients
-- can still supply their original free-text labels, including unlisted teams.
create function public.link_signup_team() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.team_id is null then
    select id into new.team_id from public.serving_teams where team_key = new.team_key;
  else
    select team_key, name into strict new.team_key, new.team_name
    from public.serving_teams where id = new.team_id;
  end if;
  return new;
end;
$$;
create trigger link_signup_team before insert on public.serve_signups
for each row execute function public.link_signup_team();
comment on column public.serve_signups.team_name is 'Name recorded at signup. Retained across team renames and deletions.';
comment on column public.serve_signups.team_key is 'Original team key recorded at signup for historical and legacy clients.';
notify pgrst, 'reload schema';
commit;
