-- Opt-in native Windows PostgreSQL bootstrap. Must run as PostgreSQL administrator.
-- Does NOT modify pre-existing databases. This is NOT an EF Core migration.
\set ON_ERROR_STOP on
DO $safe_check$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_database
       WHERE datname IN ('accounts_db','registry_db','coordination_db','operations_db'))
     OR EXISTS (SELECT 1 FROM pg_roles
       WHERE rolname IN ('an_accounts_app','an_registry_app','an_coordination_app','an_operations_app'))
  THEN
    RAISE EXCEPTION 'Project DB/role name already exists. Refusing to modify existing resources.';
  END IF;
END
$safe_check$;

CREATE ROLE an_accounts_app LOGIN;
\password an_accounts_app
CREATE ROLE an_registry_app LOGIN;
\password an_registry_app
CREATE ROLE an_coordination_app LOGIN;
\password an_coordination_app
CREATE ROLE an_operations_app LOGIN;
\password an_operations_app

CREATE DATABASE accounts_db OWNER an_accounts_app;
CREATE DATABASE registry_db OWNER an_registry_app;
CREATE DATABASE coordination_db OWNER an_coordination_app;
CREATE DATABASE operations_db OWNER an_operations_app;

-- Requires native PostGIS installed on the server, not just the SQL scripts.
\connect registry_db
CREATE EXTENSION IF NOT EXISTS postgis;
\connect coordination_db
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS btree_gist;
