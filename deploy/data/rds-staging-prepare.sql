-- Prepare the STAGING RDS database for PostgREST, Supabase-style.
-- Run as the RDS master user, BEFORE restore-verify.sh, on the staging instance only:
--
--   psql "postgres://<master>@<staging-rds-endpoint>:5432/postgres?sslmode=require" \
--     -v authenticator_password="$AUTH_PW" -f deploy/data/rds-staging-prepare.sql
--   (AUTH_PW comes from the staging data secret; never type it on the command line history.)
--
-- Production Supabase gives service_role BYPASSRLS. On RDS the master user may
-- not be allowed to grant that attribute, and every public table has RLS on, so
-- this script gives service_role an explicit allow-all policy per table instead
-- (run part 2 again after the restore). anon and authenticated get nothing,
-- exactly as in production (no policies exist there).

-- Part 1: database and roles
select 'create database poweredge'
where not exists (select 1 from pg_database where datname = 'poweredge') \gexec
\connect poweredge
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then create role authenticator login noinherit; end if;
end $$;
alter role authenticator with password :'authenticator_password';
grant anon, authenticated, service_role to authenticator;
grant usage on schema public to anon, authenticated, service_role;

-- Part 2: after restore-verify.sh has loaded the data, run again (idempotent):
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
    if not exists (select 1 from pg_policies where schemaname='public' and tablename=r.tablename and policyname='service_role_all') then
      execute format('create policy service_role_all on public.%I for all to service_role using (true) with check (true)', r.tablename);
    end if;
  end loop;
end $$;
notify pgrst, 'reload schema';
