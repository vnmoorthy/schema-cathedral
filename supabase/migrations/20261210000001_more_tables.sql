-- A bigger city: 16 more tables for the demo SaaS, all protected by RLS.
create table public.customers (id uuid primary key default gen_random_uuid(), team_id uuid references public.teams(id) on delete cascade, name text not null, email text);
create table public.plans (id uuid primary key default gen_random_uuid(), name text not null, price_cents int not null);
create table public.subscriptions (id uuid primary key default gen_random_uuid(), customer_id uuid references public.customers(id) on delete cascade, plan_id uuid references public.plans(id) on delete cascade, status text not null default 'active');
create table public.products (id uuid primary key default gen_random_uuid(), team_id uuid references public.teams(id) on delete cascade, name text not null, price_cents int not null);
create table public.orders (id uuid primary key default gen_random_uuid(), customer_id uuid references public.customers(id) on delete cascade, total_cents int not null, status text not null default 'paid');
create table public.order_items (id uuid primary key default gen_random_uuid(), order_id uuid references public.orders(id) on delete cascade, product_id uuid references public.products(id) on delete cascade, qty int not null default 1);
create table public.refunds (id uuid primary key default gen_random_uuid(), payment_id uuid references public.payments(id) on delete cascade, amount_cents int not null, reason text);
create table public.coupons (id uuid primary key default gen_random_uuid(), code text not null, percent_off int not null);
create table public.api_keys (id uuid primary key default gen_random_uuid(), profile_id uuid references public.profiles(id) on delete cascade, label text not null, last_used timestamptz);
create table public.webhooks (id uuid primary key default gen_random_uuid(), team_id uuid references public.teams(id) on delete cascade, url text not null, active boolean not null default true);
create table public.audit_logs (id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id) on delete cascade, action text not null, created_at timestamptz not null default now());
create table public.notifications (id uuid primary key default gen_random_uuid(), profile_id uuid references public.profiles(id) on delete cascade, body text not null, read boolean not null default false);
create table public.files (id uuid primary key default gen_random_uuid(), project_id uuid references public.projects(id) on delete cascade, path text not null, size_bytes int not null);
create table public.tags (id uuid primary key default gen_random_uuid(), name text not null);
create table public.project_tags (project_id uuid references public.projects(id) on delete cascade, tag_id uuid references public.tags(id) on delete cascade, primary key (project_id, tag_id));
create table public.sessions (id uuid primary key default gen_random_uuid(), profile_id uuid references public.profiles(id) on delete cascade, user_agent text, created_at timestamptz not null default now());

do $$
declare t text;
begin
  -- owned by a profile: the owner reads their own rows
  foreach t in array array['api_keys','notifications','sessions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner reads own %s" on public.%I for select to authenticated using (profile_id = (select auth.uid()))', t, t);
  end loop;
  -- owned by a team: team members read
  foreach t in array array['customers','products','webhooks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "team members read %s" on public.%I for select to authenticated using (exists (select 1 from public.team_members m where m.team_id = %I.team_id and m.profile_id = (select auth.uid())))', t, t, t);
  end loop;
  -- everything else: admins only
  foreach t in array array['plans','subscriptions','orders','order_items','refunds','coupons','audit_logs','files','tags','project_tags'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "admins read %s" on public.%I for select to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = ''admin''))', t, t);
  end loop;
  foreach t in array array['customers','plans','subscriptions','products','orders','order_items','refunds','coupons','api_keys','webhooks','audit_logs','notifications','files','tags','project_tags','sessions'] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
  end loop;
end $$;

-- Seed (all fake), sized so the skyline has variety.
insert into public.customers (team_id, name, email) select (select id from public.teams limit 1), 'Customer ' || g, 'c' || g || '@example.com' from generate_series(1, 300) g;
insert into public.plans (name, price_cents) select (array['Free','Pro','Team','Enterprise'])[g], g * 2500 from generate_series(1, 4) g;
insert into public.subscriptions (customer_id, plan_id) select c.id, (select id from public.plans limit 1) from public.customers c limit 260;
insert into public.products (team_id, name, price_cents) select (select id from public.teams limit 1), 'Product ' || g, 900 + g * 50 from generate_series(1, 60) g;
insert into public.orders (customer_id, total_cents) select c.id, 1000 + g * 7 from public.customers c cross join generate_series(1, 3) g;
insert into public.order_items (order_id, product_id, qty) select o.id, (select id from public.products limit 1), 1 + g from public.orders o cross join generate_series(1, 3) g limit 2400;
insert into public.refunds (payment_id, amount_cents, reason) select p.id, 500, 'requested by customer' from public.payments p limit 35;
insert into public.coupons (code, percent_off) select 'SAVE' || g, g * 5 from generate_series(1, 12) g;
insert into public.api_keys (profile_id, label) select p.id, 'key ' || g from public.profiles p cross join generate_series(1, 2) g limit 70;
insert into public.webhooks (team_id, url) select t.id, 'https://example.com/hook/' || g from public.teams t cross join generate_series(1, 3) g;
insert into public.audit_logs (actor_id, action) select (select id from public.profiles limit 1), 'event ' || g from generate_series(1, 5000) g;
insert into public.notifications (profile_id, body) select p.id, 'Notice ' || g from public.profiles p cross join generate_series(1, 32) g limit 1500;
insert into public.files (project_id, path, size_bytes) select pr.id, '/uploads/' || g || '.pdf', g * 1024 from public.projects pr cross join generate_series(1, 27) g limit 640;
insert into public.tags (name) select 'tag-' || g from generate_series(1, 20) g;
insert into public.project_tags (project_id, tag_id) select pr.id, tg.id from public.projects pr cross join (select id from public.tags limit 4) tg limit 80;
insert into public.sessions (profile_id, user_agent) select p.id, 'Mozilla/5.0 demo' from public.profiles p cross join generate_series(1, 9) g limit 420;
