# Ambulance Network — P0 Engineering Scaffold (native local development)

**This is an engineering scaffold, not an operating ambulance marketplace.**
Three Angular applications, four ASP.NET Core API shells, one idle S3 worker,
shared UI foundation, and build checks are generated. No booking, fare,
verification, dispatch, GPS, or real EF migrations exist yet.

## Existing docs and business rules

`docs/` is the authoritative documentation source. The generator does not overwrite it.
The pricing policy is in `docs/PRD.md` §10.2A. Tracker statuses are not changed.

## Requirements

- Node 24.15+ or a documented compatible release; npm and Git
- .NET SDK 10.x
- Installed native PostgreSQL server; verify/install compatible PostGIS separately
- Android Studio and JDK/SDK for Android testing

## From project root

```powershell
npm ci
npm run verify:frontend
npm run verify:backend
npm run start:public
npm run start:provider
npm run start:admin
```

Frontends serve on ports 4200/4201/4202 (separate terminals).
For debugging APIs and worker, run each command in a separate terminal:

```powershell
dotnet run --project backend/accounts-api/src/Ambulance.Accounts.Api
dotnet run --project backend/registry-api/src/Ambulance.Registry.Api
dotnet run --project backend/coordination-api/src/Ambulance.Coordination.Api
dotnet run --project backend/operations-api/src/Ambulance.Operations.Api
dotnet run --project backend/coordination-worker/src/Ambulance.Coordination.Worker
```

**Native database setup is opt-in and manual.** See `infrastructure/database/README.md`
for a collision check, password prompts, and a safe initialization script.
No generator command creates, drops or modifies any database.

## Native mobile

Each mobile application has a separate Capacitor Android project. Use Android Studio
for actual builds/device validation. Keep signing secrets/keystores outside Git.

## Status and release

`/health/live` checks process liveness only. OpenAPI schema implementations,
EF migrations, pricing, booking, OTP, real GPS and regulatory verification remain pending.
Run synthetic test data only; no production/private emergency dispatch is authorised.
For eventual staging/production, publish each .NET service independently and use an
OS process manager, secure TLS entry, separate DB credentials, backups and privacy safeguards.
