-- V2 granted schema usage on "public" by name. When medraw runs in its own schema (hosted Postgres),
-- the app role also needs usage on that schema and on the sequences inside it.
GRANT USAGE ON SCHEMA "${flyway:defaultSchema}" TO ${appRole};
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA "${flyway:defaultSchema}" TO ${appRole};
