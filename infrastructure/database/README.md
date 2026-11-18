# Native PostgreSQL + PostGIS (local development)

Use your **existing PostgreSQL installation** on Windows. Keep your other projects'
databases intact. The new Ambulance Network project needs four separate logical DBs:
`accounts_db`, `registry_db`, `coordination_db`, and `operations_db`.

## Safe setup

1. Back up your current unrelated project database before making administrator changes.
2. Make sure your PostgreSQL server is running. Confirm `psql --version`,
   `psql -h localhost -U postgres -d postgres -c "SELECT version();"`.
   If `psql` is not on PATH, use the `bin/psql.exe` in your PostgreSQL installation.
3. Inspect existing database/role names using the read-only SQL queries below.
4. Verify the native PostGIS extension is **installed on the server**. If not,
   install a version compatible with your existing PostgreSQL version before proceeding.
5. After confirming no name conflicts, invoke `psql` interactively as an authorised
   local admin to execute `infrastructure/database/setup-local.sql`.
   This script **refuses to proceed** if any of its four DB names or role names exist.
   It requests each new application role password interactively; no passwords are
   committed to your repository. Keep credentials in a local secret store/user-secrets.
6. Verify access and extensions, then implement service-owned EF Core migrations later.
   No schema, test data, application credentials or migrations are created automatically
   by the scaffold generator.

```powershell
# Read-only checks: inspect before initialising
psql -h localhost -U postgres -d postgres -c "SELECT datname FROM pg_database WHERE datname IN ('accounts_db','registry_db','coordination_db','operations_db');"
psql -h localhost -U postgres -d postgres -c "SELECT name, default_version FROM pg_available_extensions WHERE name IN ('postgis','btree_gist');"

# Only after review; asks for new passwords, never drops any database
psql -h localhost -U postgres -d postgres -f infrastructure/database/setup-local.sql

# Verify extensions (when setup succeeds)
psql -h localhost -U postgres -d registry_db -c "SELECT extname FROM pg_extension WHERE extname = 'postgis';"
psql -h localhost -U postgres -d coordination_db -c "SELECT extname FROM pg_extension WHERE extname IN ('postgis','btree_gist');"
```

**No destructive commands** belong in this setup. If an expected database or role
already exists, stop and review manually. Do not rename/remove another project's database.
Local development and production require separately reviewed credentials, DB access,
backup and migration permissions. The simple dev owner roles below are not production grants.
