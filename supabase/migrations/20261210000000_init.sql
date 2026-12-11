-- Schema Cathedral: demo SaaS schema + introspection + live fix RPCs
-- A small "Acme Billing" app. Every table is locked down with RLS except
-- `invoices`, which is the deliberate leak the city shows glowing red.

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null default 'member',
  created_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null
);

create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  primary key (team_id, profile_id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  team_id uuid references public.teams(id) on delete cascade,
  name text not null,
  status text not null default 'active'
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  owner_id uuid,
  customer_email text not null,
  amount_cents int not null,
  card_last4 text not null,
  status text not null default 'paid'
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references public.invoices(id) on delete cascade,
  amount_cents int not null,
  stripe_id text
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete cascade,
  body text not null
);

-- The room: every phone that joins becomes a lit window.
create table public.visitors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid(),
  name text not null check (char_length(name) between 1 and 24),
  emoji text not null default '✨' check (char_length(emoji) <= 8),
  created_at timestamptz not null default now()
);

-- Stripe: every completed test payment raises a gold district.
create table public.districts (
  id uuid primary key default gen_random_uuid(),
  sponsor_name text not null,
  amount_cents int not null default 500,
  stripe_session text unique,
  created_at timestamptz not null default now()
);

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.projects enable row level security;
alter table public.payments enable row level security;
alter table public.comments enable row level security;
alter table public.visitors enable row level security;
alter table public.districts enable row level security;
-- public.invoices: RLS intentionally NOT enabled. This is the leak.

create policy "users read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

create policy "members read own memberships" on public.team_members
  for select to authenticated using (profile_id = (select auth.uid()));

create policy "members read their teams" on public.teams
  for select to authenticated using (
    exists (select 1 from public.team_members m where m.team_id = id and m.profile_id = (select auth.uid()))
  );

create policy "members read team projects" on public.projects
  for select to authenticated using (
    exists (select 1 from public.team_members m where m.team_id = projects.team_id and m.profile_id = (select auth.uid()))
  );

create policy "members read team payments" on public.payments
  for select to authenticated using (
    exists (
      select 1 from public.invoices i
      join public.projects p on p.id = i.project_id
      join public.team_members m on m.team_id = p.team_id
      where i.id = payments.invoice_id and m.profile_id = (select auth.uid())
    )
  );

create policy "members read project comments" on public.comments
  for select to authenticated using (
    exists (
      select 1 from public.projects p
      join public.team_members m on m.team_id = p.team_id
      where p.id = comments.project_id and m.profile_id = (select auth.uid())
    )
  );

create policy "anyone can see the room" on public.visitors
  for select to anon, authenticated using (true);

create policy "signed-in visitors add themselves" on public.visitors
  for insert to authenticated with check (user_id = (select auth.uid()));

create policy "anyone can see districts" on public.districts
  for select to anon, authenticated using (true);

-- ---------- Grants (read-only API; writes only where intended) ----------
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert (name, emoji) on public.visitors to authenticated;

-- ---------- Introspection: the city blueprint ----------
create or replace function public._count_rows(t regclass)
returns bigint language plpgsql stable security definer set search_path = '' as $$
declare n bigint;
begin
  execute format('select count(*) from %s', t) into n;
  return n;
end $$;
revoke all on function public._count_rows(regclass) from public, anon, authenticated;

create or replace function public.get_city()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tables', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', c.relname,
        'rows', public._count_rows(c.oid::regclass),
        'rls', c.relrowsecurity,
        'policies', coalesce((
          select jsonb_agg(jsonb_build_object(
            'name', p.polname,
            'cmd', case p.polcmd when 'r' then 'SELECT' when 'a' then 'INSERT' when 'w' then 'UPDATE' when 'd' then 'DELETE' else 'ALL' end,
            'roles', coalesce((select jsonb_agg(r.rolname) from pg_catalog.pg_roles r where r.oid = any (p.polroles)), '["public"]'::jsonb),
            'using', coalesce(pg_catalog.pg_get_expr(p.polqual, p.polrelid), pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid))
          ))
          from pg_catalog.pg_policy p where p.polrelid = c.oid
        ), '[]'::jsonb),
        'columns', (
          select jsonb_agg(jsonb_build_object('name', a.attname, 'type', pg_catalog.format_type(a.atttypid, a.atttypmod)) order by a.attnum)
          from pg_catalog.pg_attribute a
          where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        )
      ) order by c.relname)
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
    ), '[]'::jsonb),
    'fks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'from', cl.relname,
        'to', cf.relname,
        'column', (select a.attname from pg_catalog.pg_attribute a where a.attrelid = con.conrelid and a.attnum = con.conkey[1])
      ))
      from pg_catalog.pg_constraint con
      join pg_catalog.pg_class cl on cl.oid = con.conrelid
      join pg_catalog.pg_class cf on cf.oid = con.confrelid
      join pg_catalog.pg_namespace n on n.oid = cl.relnamespace
      where con.contype = 'f' and n.nspname = 'public'
    ), '[]'::jsonb)
  );
$$;

-- ---------- The live fix (whitelisted to the demo table) ----------
create or replace function public.apply_fix(p_table text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_table is distinct from 'invoices' then
    raise exception 'Only the demo table (invoices) can be fixed from the city';
  end if;
  execute 'alter table public.invoices enable row level security';
  execute 'drop policy if exists "owners read their invoices" on public.invoices';
  execute 'create policy "owners read their invoices" on public.invoices for select to authenticated using (owner_id = (select auth.uid()))';
  return jsonb_build_object(
    'ok', true,
    'sql', E'alter table public.invoices enable row level security;\ncreate policy "owners read their invoices" on public.invoices\n  for select to authenticated\n  using (owner_id = (select auth.uid()));'
  );
end $$;

create or replace function public.reset_demo()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  execute 'drop policy if exists "owners read their invoices" on public.invoices';
  execute 'alter table public.invoices disable row level security';
  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.get_city() to anon, authenticated;
grant execute on function public.apply_fix(text) to anon, authenticated;
grant execute on function public.reset_demo() to anon, authenticated;

-- ---------- Realtime ----------
alter publication supabase_realtime add table public.visitors, public.districts;

-- ---------- Seed data (all fake) ----------
insert into public.profiles (name, role)
select 'User ' || g, (array['owner','admin','member','member'])[1 + g % 4] from generate_series(1, 48) g;

insert into public.teams (name)
select (array['Platform','Growth','Billing','Mobile','Data','Design'])[g] from generate_series(1, 6) g;

insert into public.team_members (team_id, profile_id)
select t.id, p.id
from (select id, row_number() over () rn from public.teams) t
join (select id, row_number() over () rn from public.profiles) p on p.rn % 6 + 1 = t.rn;

insert into public.projects (team_id, name, status)
select t.id, 'Project ' || g, (array['active','active','paused','shipped'])[1 + g % 4]
from generate_series(1, 24) g
join (select id, row_number() over () rn from public.teams) t on t.rn = 1 + g % 6;

insert into public.invoices (project_id, owner_id, customer_email, amount_cents, card_last4, status)
select p.id, gen_random_uuid(), 'customer' || g || '@example.com', 1900 + (g * 137) % 48000,
       lpad(((g * 7919) % 10000)::text, 4, '0'), (array['paid','paid','open','refunded'])[1 + g % 4]
from generate_series(1, 120) g
join (select id, row_number() over () rn from public.projects) p on p.rn = 1 + g % 24;

insert into public.payments (invoice_id, amount_cents, stripe_id)
select i.id, i.amount_cents, 'pi_demo_' || g
from generate_series(1, 200) g
join (select id, amount_cents, row_number() over () rn from public.invoices) i on i.rn = 1 + g % 120;

insert into public.comments (project_id, author_id, body)
select p.id, a.id, 'Looks good, shipping this. #' || g
from generate_series(1, 90) g
join (select id, row_number() over () rn from public.projects) p on p.rn = 1 + g % 24
join (select id, row_number() over () rn from public.profiles) a on a.rn = 1 + g % 48;

-- ---------- Storage: shareable city snapshots ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('snapshots', 'snapshots', true, 5242880, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;

create policy "anyone can upload a city snapshot" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'snapshots');

create policy "city snapshots are public" on storage.objects
  for select to anon, authenticated using (bucket_id = 'snapshots');
