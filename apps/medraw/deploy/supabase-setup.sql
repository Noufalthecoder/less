-- Run ONCE in the Supabase SQL editor before the first deploy. Replace the password first.
-- medraw keeps everything in its own schema, which Supabase's generated Data API does not expose.

create schema if not exists medraw;

-- The app connects as this role. It is not the table owner and cannot bypass row-level security,
-- so one hospital can never read another's rows even if application code has a bug.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'medraw_app') then
    create role medraw_app login nosuperuser nobypassrls noinherit password 'CHANGE-ME-LONG-RANDOM';
  end if;
end $$;

grant connect on database postgres to medraw_app;
grant usage on schema medraw to medraw_app;

-- Tables created by later migrations (run as postgres) are usable by the app without extra grants.
alter default privileges for role postgres in schema medraw grant select, insert, update on tables to medraw_app;
alter default privileges for role postgres in schema medraw grant usage, select on sequences to medraw_app;

-- Belt and braces: the API roles get nothing in this schema.
revoke all on schema medraw from anon, authenticated;
