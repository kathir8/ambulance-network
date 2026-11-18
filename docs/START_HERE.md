# Ambulance Network — Native setup (no container tooling)

Your previous project documentation and starter script mentioned a local virtualized
PostgreSQL database environment. The attached replacement files use **native Windows
PostgreSQL/PostGIS** and normal `dotnet run`/`dotnet publish` workflows instead.

## Replace safely

1. Make a backup or commit of your current project `docs/` before replacing files.
2. Replace the nine same-named `.md` files in the project's `docs/` from this folder.
   `PROJECT_STATUS.md` and `DESIGN.md` are included **unchanged**.
3. For a project that has **not yet run** the older scaffold generator, replace your
   root `ambulance-network-scaffold.mjs` with this version before generating the scaffold.
4. Preview: `node .\ambulance-network-scaffold.mjs --dry-run`.
5. Generate normally with `node .\ambulance-network-scaffold.mjs` (or `--skip-android`).
   It creates `infrastructure/database/README.md` and `setup-local.sql` but **does not
   run the SQL or alter your existing PostgreSQL databases**.
6. Read the generated database README and verify name collisions, server extensions and
   backups before executing the opt-in SQL bootstrap.

If you ALREADY generated the earlier scaffold, **do not rerun the generator** over it.
Instead remove any obsolete local environment configuration only after confirming
nothing in the project uses it, and copy the new native database setup guide/SQL from
this kit or migrate your existing setup manually. Do not remove volumes/databases or
run irreversible cleanup commands in an attempt to reclaim space.

## Review summary

- Pricing policy and the latest PUB-16 active-provider UI logic are preserved.
- Four APIs, W1, four service-owned databases, mobile apps and Admin Web remain.
- The native local setup uses the already-installed PostgreSQL server; PostGIS must be
  verified and installed separately if missing.
- Independent service deployment can use .NET publish outputs and operating-system
  service management with secure TLS hosting; the production host/platform remains TBD.
- No task status or explicit design approval is changed.
- Original source files and earlier ZIPs remain unmodified in the supplied workspace.
- Full application builds cannot be proven here without the configured Node/.NET toolchains.
