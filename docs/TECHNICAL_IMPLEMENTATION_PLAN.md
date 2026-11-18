# Ambulance Network — Technical Implementation Plan (P0/MVP)

> **Native-tooling revision (11 November 2026):** Local Windows development uses installed Node/Angular/Ionic, .NET SDK, and PostgreSQL/PostGIS directly. APIs run through `dotnet run`, and W1 runs as a .NET Worker. Independent publish artifacts and OS-managed services support deployment; no virtualization/container toolchain is included in the scaffold.

> **Pricing-policy sync (11 November 2026):** Aligned with `PRD.md` §10.2A, including itemised fare calculation, PUB-14 pre-assignment price states and provider-version/legal-scope validation. The calculation is specified by the PRD; regulatory applicability and engineering sign-offs remain pending.

> **Version:** 1.0 — engineering implementation proposal, **11 November 2026**  
> **Status:** **For product, engineering, UI, security and operations review. Not an approved architecture, implemented application, successful performance benchmark or launch authorisation.**  
> **Product sources (normative):** `PRD.md` (10 Nov PUB-08 revision), `Workflow.md`, `UI_UX_Screen_Specification.md`, `PROJECT_STATUS.md` (107 tasks; five composite PUB-08 design tasks in progress).  
> **Engineering baselines (proposals):** `SYSTEM_ARCHITECTURE.md` v2.1, `DATABASE_DESIGN.md` v1.0, `API_CONTRACTS.md` v1.0.  
> **Supplementary visual reference:** `DESIGN.md` and explicitly approved PUB-02/PUB-03 Figma screens.  
> **Audience:** UI Engineer, Backend/Frontend Developers, Test Engineers, Code Reviewers, DevOps, Security/Privacy reviewers.  
> **Priority:** **Clinical suitability and truthful booking → correctness/security/privacy → responsive UI and minimal data transfer → reliable operations → cost efficiency.**

## 0. Executive engineering rules — mandatory for all P0 work

1. **Backend is the authority for business logic.** Server-side domain/application layers own OTP policy, eligibility, transport needs, booking and quote state machines, tariff/terms validation, provider verification, authorisation, exclusive vehicle/crew claims, cancellations, GPS acceptance, and audited outcomes. The client owns only **UI behaviour**, input assistance/local validation, navigation, native-dialler/GPS integrations, rendering, accessibility, and safe presentation of server facts. **Client-side validation is necessary for usability, but never sufficient for authorisation or business decisions.**
2. Preserve **S1 Accounts & Access**, **S2 Provider & Directory**, **S3 Booking & Dispatch Core**, **S4 Operations & Audit**, and **W1 S3-owned Coordination Worker**. One monorepo does **not** mean one monolithic service; do not add a new service or database merely for a task, map or GPS packet.
3. **112 and locally applicable 108 native dialler** must be locally accessible without login, backend, OTP or data internet when handset calling works. Native dialler launch neither proves a connected call nor books a government ambulance.
4. **One incident can contain several patient transport needs**, each with its own logical booking; one combined `PUB-08` UI page spans `PUB-08-01`, `PUB-08-02`, `PUB-09-01`, `PUB-09-02`, `PUB-10-01` without merging requirements or creating five separate mandatory screens.
5. A private booking is **never `CONFIRMED`** from submission, search, offer, push, provider tap, quotation, quote selection or optimistic UI. Only **S3's committed, verified and exclusive vehicle-plus-crew assignment** makes it confirmed. Clinician-prescribed capability is never silently downgraded.
6. **Every screen/job sends only necessary fields and reads narrow DTOs.** No raw EF entities, `SELECT *`, all-record startup fetches, entire medical narratives, attachments or GPS histories in routine lists. No duplicate SignalR/polling/push refresh loop.
7. **One visual system.** All app text fields, text areas, dropdowns, radios, checkboxes, buttons, number steppers, OTP/phone inputs and feedback states use reusable, tested, token-driven Angular components. The mobile apps and Admin Web share brand tokens and semantics, but may use **small, platform-appropriate renderers** rather than importing all Ionic into Admin Web.
8. **One approved typography/color system.** Primary teal `#057E83`, navy `#10263B`, emergency red `#C93434`, **Plus Jakarta Sans** with a suitable Tamil-capable fallback; CSS variables/design tokens control spacing, typography, borders, colours and interactions. Approved PUB-02/PUB-03 visual designs are not silently changed.
9. **Small by default.** Separate Public/Provider mobile bundles and Admin Web deployment; production tree shaking, lazy features, no unused heavyweight SDKs, no remote font required for signed-out emergency help, and measured actual Android AAB/device-delivered size, web transfer bytes and network usage.
10. **Production quality is verified, not asserted.** Set and enforce test evidence for correctness, concurrency, security, p50/p95/p99 latency, cellular bytes, startup, app size, Web Vitals, background GPS, restore/replay and weak-network recovery. **No realistic technology guarantees literally zero lag.**
11. **Never implement P1/P2 without approval.** Specifically no payment gateway/ledger/receipt, VoIP/cloud telephony, AI diagnosis/triage, government dispatch integration, hospital portal, verified hospital staff takeover by mere selection, or unverified bed acceptance.
12. **Tracker remains authoritative:** retain 107 task IDs, 3 grids, exactly `ID | Description | Design | Development | Testing | Review`. No design approval without explicit user sign-off; no implementation/test/review completion from a design document or mock.

## 1. Source hierarchy, scope and explicit assumptions

| Source | Governs this implementation plan |
|---|---|
| `PRD.md` | Safety/non-goals, MVP priorities, legal/field release gates, low-bandwidth/performance planning targets |
| `Workflow.md` | Authorised commands, atomic assignment, quote versus offer, protected onboard state, offline reconciliation |
| `UI_UX_Screen_Specification.md` | Screens, composite pages, reusable controls, navigation, accessibility, English/Tamil and failure states |
| `PROJECT_STATUS.md` | Exact 107 tracked responsibilities, stage dependencies, ownership, approvals and reporting |
| `SYSTEM_ARCHITECTURE.md` v2.1 | Four API ownership boundaries, W1, data-safe transport, deployment and candidate stack |
| `DATABASE_DESIGN.md` v1.0 | Service-owned relational schemas, protected allocation claims, indexes, source audit/outbox, GPS latest row |
| `API_CONTRACTS.md` v1.0 | Proposed `/v1` endpoints, minimal DTOs, idempotency/versioning, errors, role visibility, byte budgets |
| `DESIGN.md` / approved Figma | Confirmed visual foundation; secondary tokens are proposals until reviewed |

**Do not silently reconcile a discrepancy.** PRD/Workflow product semantics take precedence; log an issue against the specific section/owner and stop unsafe implementation. Examples of unresolved pilot inputs: clinical taxonomy, provider readiness validity, SMS/Maps vendors, regulatory permissions, region-specific 108 availability, offer/quote deadline, routing-feasibility rules, data retention and GPS stale thresholds. Code must be configurable where policy permits, **not hard-code made-up clinical or dispatch limits**.

**Delivery surfaces:** Public Mobile, Provider Mobile (owner/coordinator/driver in one app), Admin Web; four independently deployable ASP.NET Core APIs and one S3-owned .NET Worker. No development has yet been evidenced in the tracker.

## 2. Candidate stack and version policy (verified on 11 November 2026)

| Layer | Initial version candidate | Why / gate before lock |
|---|---|---|
| Public + Provider | **Angular 22 + Ionic Angular 9 + Capacitor 8** | Ionic v9 officially lists Angular 18–22; validate Ionic+Capacitor+native plugins on minimum supported devices, Android tooling and screen/GPS POC. Mobile stack remains **candidate**, not signed off. |
| Admin Web | **Angular 22** | Supported major; separate production web build with route code-splitting and strict accessibility/security tests. |
| TypeScript / Node | **TypeScript 6.0.x** matching Angular 22; **Node 24 LTS** version satisfying Angular's published range | Angular 22 requires TS `>=6.0.0 <6.1.0` and Node `^22.22.3`, `^24.15.0` or `^26.0.0`. Choose approved security-patched exact versions and lock them. |
| Backend + Worker | **.NET 10 LTS**, ASP.NET Core 10, EF Core 10, C# 14 feature set as supported | .NET 11 STS just released 10 Nov 2026; prefer .NET 10 LTS for a new safety-sensitive MVP unless bench/support review explicitly approves otherwise. Use current .NET 10 security patch. |
| Data | **PostgreSQL + PostGIS + Npgsql** compatible, supported versions | Confirm extension compatibility, EF provider integration, transactional range/GiST constraints and migration/test tooling; no implicit SQL Server replacement claims. |
| Real time / push | SignalR + REST reconciliation; native FCM/APNs adapter | Use only on relevant authenticated active screens; FCM isn't assignment authority. |
| Source/build | Git, .NET SDK version pin (`global.json`), committed npm lockfile, reproducible native builds and `dotnet publish` artifacts | Check dependency CVEs, licences and mutually supported version matrix before scaffold acceptance. |
| Automated quality | Angular-provided supported test runner, .NET test runner, Playwright (web/e2e), Android device tests, OpenAPI lint/contract tools | Prefer maintained free/open tools; exact versions selected and pinned during POC. Avoid abandoned plugins simply for convenience. |

**Compatibility freeze procedure:** (a) verify official release/support tables and current patches; (b) create a disposable Angular/Ionic/Capacitor/Android release POC; (c) prove typed forms, native Maps startup, direct dialler, push, and OEM background GPS with lock screen/process kill; (d) check Gradle/AGP/JDK, target/min SDK and store policy; (e) pin all versions/lockfiles and record a compatibility matrix; (f) patch within supported ranges through CI and staging. **No undocumented `latest` dependency in reproducible production builds.** Angular 22's zoneless defaults are only accepted if Ionic components and plugins pass integration testing; use compatible supported configuration otherwise.

**Sources for version choice:** Angular compatibility `https://angular.dev/reference/versions`; releases `https://angular.dev/reference/releases`; Ionic support `https://ionicframework.com/docs/reference/support`; Capacitor `https://capacitorjs.com/docs`; .NET support `https://dotnet.microsoft.com/en-us/platform/support/policy`.

## 3. Repository layout and code ownership

**One repository; independent builds and releases.** Recommended baseline below refines, not replaces, the System Architecture §12 structure. Directories are a **scaffold blueprint**; this document does not claim a repo exists.

```text
ambulance-network/
├── README.md                         # setup, safety boundaries, local runbook
├── .editorconfig                      # UTF-8, LF, formatting basics
├── .gitignore
├── .gitattributes
├── .github/workflows/                # or equivalent chosen CI provider
├── global.json                        # pinned supported .NET SDK
├── Directory.Build.props              # .NET analyzer/nullability/build policy
├── Directory.Packages.props           # optional central NuGet version pinning
├── package.json + package-lock.json   # JS workspace lockfile, reproducible npm ci
├── angular.json / tsconfig.json       # Angular workspace configuration
├── apps/
│   ├── public-mobile/
│   │   ├── src/app/                  # app shell, routes, pages, UI-only view models
│   │   ├── src/assets/               # small, bundled emergency/Tamil/English assets
│   │   ├── capacitor.config.ts
│   │   └── android/                  # owned native shell & audited plugin config
│   ├── provider-mobile/
│   │   ├── src/app/                  # owner/coordinator/driver feature routes
│   │   ├── src/assets/
│   │   ├── capacitor.config.ts
│   │   └── android/
│   └── admin-web/
│       └── src/app/                  # admin routes, guards, page/paged-table views
├── libs/
│   ├── design-tokens/                 # CSS vars, themes, typography, spacing
│   ├── ui-core/                       # platform-neutral contracts, forms, feedback
│   ├── ui-mobile/                     # Ionic-backed shared themed form controls
│   ├── ui-web/                        # web-native admin table/inputs, same tokens
│   ├── i18n/                          # locally bundled English/Tamil messages
│   ├── api-clients/                    # generated typed clients from OpenAPI only
│   ├── api-transport/                  # auth, request dedupe, error/etag helpers
│   ├── ui-booking/                     # shareable UI display components, NOT rules
│   └── testing/                        # UI fixtures and accessibility helpers
├── backend/
│   ├── accounts-api/                  # S1 independent API/domain/application/infra
│   ├── registry-api/                  # S2 independent API/domain/application/infra
│   ├── coordination-api/              # S3 authoritative booking domain
│   ├── operations-api/                # S4 projections/complaints domain
│   ├── coordination-worker/           # W1 S3-owned outbox/jobs and adapters
│   └── shared-contracts/              # versioned OpenAPI/events, no shared EF
├── contracts/
│   ├── s1.openapi.yaml
│   ├── s2.openapi.yaml
│   ├── s3.openapi.yaml
│   ├── s4.openapi.yaml
│   └── events/                         # schema/versioned event payloads
├── infrastructure/
│   ├── local/                          # native OS setup, runbooks and test helpers
│   ├── database/                       # native PostgreSQL/PostGIS setup and verification
│   ├── migrations/                     # service-owned tooling/scripts only
│   ├── deployment/                     # service publish scripts, process manager and TLS proxy configuration
│   ├── monitoring/                     # redacted telemetry/alert definitions
│   ├── security/                       # secret references; no actual secrets
│   └── disaster-recovery/              # tested backup/restore runbooks
├── tests/
│   ├── contracts/                      # OpenAPI/consumer compatibility + negative
│   ├── domain-concurrency/            # database race and scheduling tests
│   ├── integration/                   # PostGIS, auth, object store, outbox
│   ├── e2e-cross-app/                 # synthetic multi-app booking simulations
│   ├── security-and-privacy/
│   ├── performance-and-bytes/
│   ├── mobile-gps-field/              # OEMs, background, power/permissions
│   └── accessibility-i18n/
└── docs/
    ├── PRD.md / Workflow.md / UI_UX_Screen_Specification.md
    ├── PROJECT_STATUS.md / SYSTEM_ARCHITECTURE.md
    ├── DATABASE_DESIGN.md / API_CONTRACTS.md
    └── TECHNICAL_IMPLEMENTATION_PLAN.md
```

**Ownership/import boundaries:**

- `apps/*` import only permitted `libs/*` and generated API clients; no API database/Entity imports. `libs/ui-*` do **not** import application-specific booking use cases or invoke network operations on construction.
- **S1/S2/S3/S4 own separate `Domain`, `Application`, `Infrastructure`, `Api` project assemblies** when useful for testability. No service imports another service's EF models, DbContexts or internal domain types. Shared primitive helpers may be small and stable; no giant `Common` library, shared business rules package or universal repository abstraction.
- W1 runs S3 jobs only and may use S3's deliberately shared application/domain/infrastructure assemblies inside the same ownership boundary; it **must not** write S1/S2/S4 databases.
- Frontend shared libraries are **selective imports**, not one preloaded mega-bundle. Admin UI must never bundle Ionic/Capacitor/native Maps. Public App must not bundle provider-only admin/fleet screens.
- Architecture/lint tests reject imports across forbidden boundaries; use code-owner review for `backend/coordination-api`, `libs/design-tokens`, and `contracts` changes.

### 3.1 Service-local backend structure

```text
backend/coordination-api/
  src/
    Ambulance.Coordination.Api/            # endpoints, auth, binding, ProblemDetails
    Ambulance.Coordination.Application/    # commands, queries, orchestration, ports
      Features/
        IncidentIntake/
        ProviderDiscovery/
        DispatchOffers/
        Quotations/
        ResourceAssignments/
        TripAndHandover/
        LocationAndContact/
        AuditAndOutbox/
    Ambulance.Coordination.Domain/         # aggregates, invariants, state machine
    Ambulance.Coordination.Infrastructure/ # EF Core/Npgsql/PostGIS, adapters, events
  tests/
    Ambulance.Coordination.UnitTests/
    Ambulance.Coordination.IntegrationTests/
    Ambulance.Coordination.ConcurrencyTests/
```

Apply the equivalent **service-owned** pattern to S1/S2/S4; do **not** copy every S3 module into each API. Use deliberate single-purpose command/query handlers where they add clarity, not a handler/repository/interface for every one-line accessor. Each service owns its own DbContext and migrations.

### 3.2 Initial scaffold sequence (commands are illustrative, not executed)

1. Create Git repo, protected `main`, `.editorconfig`, PR template, task-ID commit convention, branch protection and dependency/security policy.
2. Pin supported Node, npm, Angular CLI and .NET SDK; use the **supported generator for the chosen pinned releases** rather than copying deprecated starter templates. Initialise a blank Angular workspace with **three application projects** and explicitly defined **shared libraries**. Add Ionic only to the two mobile apps.
3. Initialise **two distinct Capacitor native projects** with different package IDs/app labels, separate signing identities, version codes and minimal plugin manifests. Never use a development signing key for release.
4. Generate each .NET service as an independently buildable API solution and W1 as a Worker service. Add service-specific Domain/Application/Infrastructure projects, tests and project references with import-boundary enforcement.
5. Use the already-installed **native PostgreSQL server**, first verifying server version and PostGIS availability without changing unrelated databases. Provision **four new logical databases** with separate application roles and PostGIS/`btree_gist` only where needed; preserve service-owned migration streams. Run setup manually with administrative approval, use synthetic seed records only, and maintain separate disposable test databases. If PostGIS is not installed, install a compatible native extension before migration work.
6. Define OpenAPI 3.1 specs from `API_CONTRACTS.md`; lint and generate **typed front-end clients only**, then add consumer/producer contract tests; avoid hand-duplicated DTOs.
7. Scaffold design tokens, core themed controls and a visual component gallery **before mass-producing screens**; make mobile and Admin renderers share semantic tokens but not unnecessary runtime SDKs.
8. Add CI validation, a test synthetic booking vertical slice, and a release Android build measurement. **Stop if background GPS or backend assignment concurrency POC fails**; do not merely continue with a convincing prototype.

**Scaffold acceptance evidence:** `npm ci` and `dotnet restore --locked-mode` (where lockfiles configured) reproducible; `ng build` for all three apps; four API builds and W1 build; test DB migrations; one contract-generated client compiles; theme gallery and sign-out emergency entry render offline; Android release artifact builds; no real private dispatch or SMS sent from automated tests.

## 4. Backend-first business architecture and coding rules

### 4.1 Thin HTTP, rich Application/Domain — no business truth in Angular

| Layer | Owns | Explicitly does NOT own |
|---|---|---|
| Angular UI component / view-model | Field focus, keyboard, local format validation, dynamic visibility, navigation, loading/error rendering, accessibility and state presentation | Provider eligibility, medical diagnosis, authoritative booking state, fare permission, assignment, hidden permissions |
| Generated API client + transport | Typed serialisation, auth headers, safe cache metadata, request dedupe, network cancellation, problem-code mapping | Inventing success, changing authoritative timeouts or retrying commands with fresh IDs |
| ASP.NET Core `Api` | Authentication pipeline, endpoint permission requirements, DTO/schema binding, response status, API-version mapping | Large dispatch rules in controllers or endpoint delegates |
| `Application` | Business use cases, transaction boundaries, access checks, orchestration of Domain + ports, idempotency/reconciliation, source event/outbox | UI layout, HTTP-specific DTOs as domain entities, cross-service table writes |
| `Domain` | Incident/need/booking/quote/assignment invariants, state transitions, typed value objects, policies from approved config | EF tracking, SMS, Google SDK, `HttpContext`, direct time/network I/O |
| `Infrastructure` | EF Core SQL, repository/query implementation when justified, third-party adapters, crypto/storage, event delivery | Deciding clinical downgrade or bypassing application policy |

**Backend side is the single authority for business logic.** A front-end can calculate button visibility, local row count, required-field errors and a clearly labelled nonauthoritative visual subtotal. It cannot declare a booking, medical capability, fare acceptance, receiving hospital verification or call success. Validations are repeated **server-side** using trusted state and actor permissions.

### 4.2 C#/.NET code standards (modern, supportable, readable)

- Enable nullable reference types, warnings as errors for the controlled baseline, current SDK analyzers, formatting and no suppressions without justification. Use **file-scoped namespaces**, immutable `record`/`readonly record struct` for values/DTOs where appropriate, **required properties** only where valid, pattern matching, collection expressions where clear and supported; do not use advanced syntax solely to appear clever.
- `async` end-to-end with `CancellationToken` passed into EF, HTTP, routing and async processing; avoid `.Result`, `.Wait()`, `async void` (except event handlers where unavoidable), unbounded `Task.Run`, fire-and-forget writes, reflection-heavy hot paths and synchronous I/O in requests.
- Use scoped DbContext, constructor DI or primary constructors when clear; treat `DbContext` as not thread-safe. No singleton caching of DbContexts or patient data. Separate read-only `AsNoTracking` projections from transaction-bound tracked writes.
- Use **typed value objects / explicit enums** for booking status, roles, provider capabilities, amounts/currency, and GPS quality; avoid magic strings in critical business branches. Persist stable wire codes separately from UI-localised labels.
- Handle domain failures through typed result/error categories, translated at the API boundary to RFC 9457 `ProblemDetails` with stable codes. Don't convert a critical `RESOURCE_CONFLICT`, `STALE_VERSION`, `LOST_RACE` or `ASSIGNMENT_ACCESS_REVOKED` to generic success.
- Use **UTC instants** for authoritative events; store planned local zone/offset as required. Inject `TimeProvider`/clock abstraction for tests. Database/server time evaluates offer/quote expiry; don't trust client's clock.
- Use `decimal` for fares, string currency code, never `double` for money. No payment transactions, in-app receipts or invented paid state.
- Controllers/endpoints must be thin; send **specific query DTOs** rather than full ORM objects. Use parameterised SQL for special PostGIS/locks and test migrations. Treat views as query organisation, not automatic performance accelerators.
- Centralise redacted structured logging, correlation IDs, error mapping and service-to-service authentication; **never** log OTP, bearer tokens, phone plaintext, medical narratives, exact GPS coordinates or document URLs.

**Illustrative backend use-case shape (not full executable dispatch implementation):**

```csharp
namespace Ambulance.Coordination.Application.ResourceAssignments;

public sealed record AcceptOfferCommand(
    Guid OfferId,
    Guid VehicleId,
    IReadOnlyList<Guid> CrewIds,
    long ExpectedOfferVersion,
    string IdempotencyKey);

public interface IAcceptOfferUseCase
{
    Task<AcceptOfferResult> ExecuteAsync(
        AcceptOfferCommand command,
        CurrentActor actor,
        CancellationToken cancellationToken);
}

// API: parse/validate/authenticate -> ExecuteAsync -> map result/problem.
// Application: authorisation + expected version + idempotency + transaction.
// Domain: capability/transition/reservation invariants.
// Infrastructure: locked S3 rows, resource claims, audit/outbox same commit.
```

`CurrentActor` and `AcceptOfferResult` are domain/application types to define when implementing; this is **an example of separation, not a promised working code snippet**.

### 4.3 Dispatch correctness is mandatory before performance tuning

1. Preflight actor's **current revocation-aware grant**, active offer/quote version, actual expiry, clinically verified minimum, provider coverage and road feasibility. External routing/S1/S2 checks must not hold S3 DB locks longer than necessary; if critical current information cannot be trusted, fail closed.
2. Open one short S3 DB transaction. Lock booking and S3 eligible/readiness/resource records in deterministic order. Recheck current server/database expiry, S3 block-first eligibility, resource commitments and live claims; allocate **vehicle AND each required crew member** under unique/exclusion constraints.
3. Persist assignment and booking `CONFIRMED` transition, close competing offers/quotes, write source audit/outbox **atomically**. Do not send SMS, push or call routing/vendor APIs within the commit lock.
4. Commit, then return a **small authoritative outcome**. W1 later handles alerts. Losing race returns `409 LOST_RACE` or `RESOURCE_CONFLICT` with no patient contacts or phantom assignment.
5. Same actor+operation+`Idempotency-Key`+payload gives one logical result. Lost ACK → `CONFIRMATION_UNKNOWN`, reconcile by the original key; **no new booking/assignment attempt created by changing key**.
6. Do not expire a live vehicle claim while a patient is onboard merely because planned reservation end time passed. A scheduled overrun produces an explicit at-risk exception and protected resolution.
7. S2 revocation **blocks S3 first**; reinstatement **verifies S2 first** and permits S3 only after evidence/version validation. S4 read-model lag cannot authorise S3 confirmation.

**Single-ownership map:** shared command logic for `PUB-14-02` idempotency, `PUB-15-02` matching, **`PRO-10-02`** exclusive assignment, `PRO-21-02` outbox/push reliability and **`ADM-05-02`** source-backed ledger. UI tasks consume these capabilities; do not reimplement the rules per page.

### 4.4 CQRS-lite / EF Core / SQL guidance

- Use **command/query separation as a code organisation pattern**, not separate databases or buses for every endpoint. Write use cases validate transaction state; read queries project precisely the requested data.
- `AsNoTracking()`, projection `.Select(new NarrowDto(...))`, finite `Take()`, composite B-tree and cursor pagination. Avoid unbounded `Include()`, client-side filtering, whole-graph materialisation and N+1 ORM navigation reads.
- S3 PostGIS GiST spatial candidate lookup → clinically/operationally eligible shortlist → bounded external **road ETA**; no hard-coded universal 15/30 km radius or straight-line travel-time fiction.
- Protected allocation uses unpartitioned global commitment/claim uniqueness, temporal overlap restrictions and reviewed SQL. Never replace constraints with in-memory `ConcurrentDictionary` locks or a single `IsAvailable` boolean.
- Use **one latest accepted GPS fix per current assignment** for live reads; optional restricted history is separately fetched, never a giant trip replay per update.
- S4 booking/event summaries and keyset pagination over `(occurredAtUtc, originService, originEventId)`; label `lastSync`/lag. No browser-wide event downloads. No OpenSearch/Redis/Kafka by default.
- Benchmark indexes with `EXPLAIN (ANALYZE, BUFFERS)`, real data skew, active vs expired rows and write amplification. Avoid premature partitioning, universal stored procedures, excessive generic repository layers or indiscriminate caching.

### 4.5 Pricing engine — backend-only, versioned and legally scoped (PRD §10.2A)

- **Ownership:** S2 owns provider-declared rate card versions, inclusion flags, slab records, regulatory applicability and reviewer history; S3 `Application/Pricing` receives only needed, approved/versioned facts and computes/records booking-specific disclosed and winner-specific prices. S4 projects authorised price audit/dispute records. No separate pricing microservice, frontend fare algorithm or payment ledger.
- **Pure calculation:** `FareCalculator.Calculate(rateCard, roadMetres, requirementCodes, knownExtras, applicableLegalRules) -> FareCalculationResult`; integer distance metres, decimal INR, ordered validated slabs, base included kilometres deducted exactly once, included crew/equipment not charged twice, no made-up taxes/return/waiting charges, approved legal constraints over applicable **full bundle**. Return immutable line items, unknown charges, completeness, source/terms version and source evidence. Consistent two-decimal half-up line rounding unless legal/tariff overrides.
- **PUB-14:** S3 reuses bounded medically/operationally eligible, road-feasible batch; deduplicates provider organisations; one shared route where valid. 2+ **fully and comparably priced** providers show indicative min/max; exactly 1 shows indicative single; any unpriced/non-comparable provider in the same batch, unknown route/category or material extra yields `FARE_PENDING`. Neither preview nor displayed range reserves a vehicle, implies consent to a price, or blocks emergency submission when unavailable.
- **Confirmed/scheduled:** Immediately after winner's exclusive S3 commit, recheck and disclose that provider's own source/version and itemised known/unresolved charges. Scheduled complete rate-card terms and custom quote versions require explicit agreement; stale quote/price revisions must not auto-accept. The clinical and payment boundaries remain intact.
- **Mandatory tests:** Single base-plus-km and tiered slabs, flat tariffs, boundary metre/rounding cases, mandatory inclusions, unknown waiting/toll/return charges, regulated versus non-regulated scopes, govt cap over full bundle, one/three/non-comparable providers, Chengalpattu vs wrong-device GPS, 1,000 registered provider performance, same-org fleet deduplication, rural expansion, quote change, multi-patient separate fare, offline route/vendor failure, provider assignment switch, failed legal review. Measure bytes and server costs alongside correctness.


## 5. Frontend engineering: uniform design system and reusable controls

### 5.1 One design language, different lightweight renderers

**Visual source:** Approved PUB-02/PUB-03 Figma visuals take precedence over suggested supporting tokens. Brand constants are fixed in the current visual foundation: primary `#057E83`, navy `#10263B`, emergency `#C93434`, Plus Jakarta Sans. Keep additional colours/radii/spacing values proposed until the UI Engineer explicitly signs off. No design-system change to approved screens without approval.

**Build layers:**

- `libs/design-tokens`: one versioned set of CSS custom properties for colours, typography, border, spacing, shadow, focus, field heights and responsive density; checked in with meaningful semantic names. Export a small CSS file, not runtime JavaScript.
- `libs/ui-core`: interfaces, validation-message components, shared form-state APIs, focus/a11y utilities and token consumption that do **not** import Ionic, Capacitor or Admin charts.
- `libs/ui-mobile`: tiny Angular standalone wrappers over the chosen Ionic controls, with correct keyboard events, ControlValueAccessor integration and disabled/loading/error state styling.
- `libs/ui-web`: same semantic controls rendered using accessible standard HTML/form primitives for Admin, plus a paged/virtualised data-table shell. Do **not** load mobile native/WebView dependencies in Admin.
- `libs/i18n`: English/Tamil critical copy bundled into the installed app; fallback strategy and long-text tests. Fonts include legally usable locally bundled Latin/Tamil-capable subsets where justified; avoid duplicating weights and loading remote fonts for emergency entry. Test fallback glyph shaping on actual Android devices.

**Illustrative tokens (nonapproved supporting values):**

```css
:root {
  --an-primary: #057e83;
  --an-ink: #10263b;
  --an-emergency: #c93434;
  --an-surface: #ffffff;
  --an-surface-muted: #f7fafb;
  --an-border: #dce6ea;
  --an-text-secondary: #4e6470;
  --an-focus: #057e83;
  --an-font: 'Plus Jakarta Sans', system-ui, sans-serif;
  --an-space-1: 4px;
  --an-space-2: 8px;
  --an-space-3: 12px;
  --an-space-4: 16px;
  --an-radius-control: 10px;
  --an-min-touch-target: 48px;
}

/* In the mobile theme entrypoint, map semantic tokens to Ionic variables. */
:root {
  --ion-color-primary: var(--an-primary);
  --ion-font-family: var(--an-font);
}
```

No component may hard-code its own main teal/navy/red, fallback typography, spacing scale or ad hoc error colours. Avoid a global `* { ... }` rule that damages third-party native controls. Respect light/large-text and focused/disabled states; introduce dark theme only by explicit design approval, not because a Stitch prototype happened to be dark.

### 5.2 Minimum reusable component catalogue (P0)

These are **reusable application controls**—one component API, tested variants, semantic styles, form integration and error states. They are not individual `PROJECT_STATUS` tasks.

| Shared component | Contract and usability requirements | Validation/accessibility/test cases |
|---|---|---|
| `AnTextField` | Label, placeholder, value, required, helper/error, prefix/suffix, read-only/disabled, autocomplete/autocorrect/input mode | Clear input label, input association, focus ring, keyboard enter, max length, error announcement |
| `AnTextArea` | Multiline with controlled max length, optional character count, line growth, sanitised display | No giant narrative sync on each keystroke, resizing, Tamil input, screen reader |
| `AnSelect` | Single/multiple only where business allows; clear empty/disabled/loading states | Keyboard navigation, option labelling, no silent `value` reset, searchable only when justified |
| `AnRadioGroup` + `AnRadioOption` | Single-choice group, selected+disabled, description and accessible grouping | One selection, `fieldset`/`legend` equivalent, keyboard arrow navigation |
| `AnCheckbox` | Boolean selection, indeterminate only when needed, validation/consent state | Focus/keyboard, do not pre-check legally meaningful consent |
| `AnButton` | Primary, secondary, tertiary, danger/emergency, icon+label, loading, full-width variant, semantic type | Prevent accidental duplicate taps; loading is not server acknowledgement; large touch target |
| `AnNumberStepper` | **Editable central numeric field plus −/+**; bounded integer validation, shared state | `PUB-08` ≥1, numeric keyboard, paste, empty/negative/decimal handling, safe patient removal confirmation |
| `AnPhoneField` | Separate verified mobile OTP vs user-entered duty mobile/landline mode | E.164/India display, allowed contact formats, country-code clarity, not verification claim |
| `AnOtpField` | OS-supported one-time-code autofill when allowed, paste, resend/expiry feedback | OTP never logged; timeout/too-many-attempts; emergency call access remains visible |
| `AnDateTimeField` | Date/time with explicit zone, minimum/availability from server config | Invalid past/ambiguous time, offset and daylight-saving handling for interstate planning |
| `AnAutocomplete` | Controlled query, debounce/cancel, bounded suggestions, selected place reference | Screen-reader suggestion list, results-failed/manual entry, no network on every keypress |
| `AnFormField`/`AnFieldError` | Layout/label/help/error status shared across controls | Touched/submitted error timing, status+icon+text, no colour-only meaning |
| `AnStatusBadge` | Server-owned booking state code -> localised human label/icon | Never conflate submitted/quote/offer with confirmed; stale/projection labels |
| `AnLoadingSkeleton`/`AnEmptyState`/`AnOfflineBanner` | Reusable honest status and recovery actions | No fake ETA, bounded loading and no-provider government fallback |
| `AnDialog`/`AnToast`/`AnConfirmation` | Focus management, actionable dismiss, safe confirmation for irreversible events | Escape/back/focus restore, no confirmation bypass, a11y announcements |
| `AnEmergencyCallButton`/`AnEmergencyHelpStrip` | Deliberate native-dialler action with locally verified appropriate number | Works without login/internet/backend; 112 unconditional; local 108 applicability; no auto-call/success claim |
| `AnPickupPicker`/`AnHospitalPicker` | App-specific composition of generic fields and map/list/manual selection | Confirmed pickup is source for nearby lookup; no arbitrary current-device override |
| `AnQuoteCard`/`AnAssignmentCard`/`AnBookingTimeline` | Shared read-only business-state presentation using typed API DTOs | Version/expiry/freshness, post-confirmed contacts only, crew handover not GPS |
| `AnDataTable` (web-only) | Narrow remote rows, server paging/filtering, virtualisation when profiling warrants | Keyboard/screen reader, cursor pagination, no complete-event download |

**Rules:** No raw unthemed `<input>`, `<textarea>`, `<select>`, `<ion-input>`, `<ion-button>` etc. scattered inside application feature views unless a documented integration exception is approved (e.g., underlying map/native SDK or a tested third-party control). Avoid building a single universal 100-property dynamic control: compose small components with typed inputs and a common field wrapper. A control should not start arbitrary API requests or infer medical eligibility; parent feature orchestration owns on-demand requests.

### 5.3 Angular control API, form conventions and modern syntax

- Prefer **standalone components**, signal-based component state (`signal`, `computed`, `input`, `output` when supported), `ChangeDetectionStrategy.OnPush`, modern built-in `@if`/`@for` control flow and `track` keys. Use typed reactive forms + `ControlValueAccessor` for reusable form components; Angular 22's Signal Forms may be adopted only after a **specific Ionic and validation interoperability POC**. Do not mix form architectures randomly across pages.
- Use `inject()` or supported DI patterns; use `takeUntilDestroyed()` or framework-aware subscription cleanup. For changing search terms use `debounceTime`, `distinctUntilChanged`, `switchMap`/`AbortController` as appropriate; do **not** cancel a submitted booking command and assume the server never saw it.
- Use `provideHttpClient(withInterceptors(...))` with a **small ordered** set for authentication, correlation, error parsing and safe network metrics. No second HTTP layer that bypasses generated DTOs and authorization. Avoid unsafe blanket retry interceptors for side-effecting POSTs.
- `@defer` or route lazy loading only for heavy optional content; don't defer the signed-out emergency CTA. Avoid giant barrel exports causing accidental eager SDK imports.
- Ban legacy/unsupported/deprecated code discovered by current framework docs and compiler warnings (e.g., `toPromise()`, excessive `any`, unsafe `innerHTML`, unmaintained Angular wrappers, arbitrary `::ng-deep`, old DOM mutation libraries). Don't mistakenly call an API deprecated without checking the **selected version's docs**. Replace outdated patterns during review, with code examples and tests.
- Avoid unnecessary services whose only job is forwarding a call to another service; reuse interfaces, not deep inheritance. Prefer **small readonly DTOs, discriminated unions, `readonly` arrays, `Map`/`Set` for measured lookup operations**, and signals for local derived UI state.

**Illustrative shared control usage (non-executable blueprint):**

```html
<an-text-field
  formControlName="situation"
  label="What happened?"
  [maxLength]="500" />

<an-number-stepper
  formControlName="patientCount"
  label="Patients needing assistance"
  [min]="1" />

<an-select formControlName="requirementSource"
  label="How do you know the medical requirement?"
  [options]="requirementSourceOptions" />

<an-button variant="primary" [loading]="isSubmitting()"
  (pressed)="reviewRequest()">Continue</an-button>
```

The exact component selectors, `[options]` type and `pressed` output will be finalised in `libs/ui-*`; this is a **usage contract**, not a claim that code currently compiles. Implement real CVAs with `writeValue`, change/touched callbacks, `setDisabledState`, form validation and integration tests; **don't merely wrap native inputs visually while breaking forms**.

### 5.4 PUB-08 composite page and efficient interactions

- PUB-07 confirms pickup (`lat`, `lon`, accuracy/age, user pin). PUB-08 uses **that exact confirmed pickup** for nearby hospitals, even if user device is physically elsewhere. Nearby list is an on-demand S2 lookup with correct `STRAIGHT_LINE` versus sourced road distance; no false bed/acceptance verification. Invalidate candidate list on pickup change.
- The displayed number between `−` and `+` is a numeric keyboard-editable `AnNumberStepper`. Changing local count has **zero network requirement**; number of distinct patient need entries must match deliberate entered count at review/submission. Do not auto-fill new patients as ALS/BLS or assume one patient = one ambulance. Reducing count with populated patient details asks for deliberate discard confirmation.
- Use short progressive in-page sections for incident description, per-patient known/unsure/clinician-prescribed needs, and nearby/search/manual/unknown destination. One page can satisfy five tasks but must **not** suppress validation or clinical-source distinctions. Continue opens the separate `PUB-14` review; this is **not** a booking submission/confirmation.
- Autocomplete: initial minimum query length determined by UX/vendor POC; debounce/cancel, render a bounded list, fetch full place detail only after selection, session token per vendor rules, user-visible offline manual alternative. No local `+`/`−` state change triggers Places/Maps.

### 5.5 Platform-specific UI discipline

**Public mobile:** fast signed-out shell and static government call first; authenticated booking routes lazy-loaded; no map at initial launch unless user explicitly needs it. Bundle small critical translations. Avoid animation libraries not needed for product value.

**Provider mobile:** action list first, maps only when requested; background GPS via supported native service, independent from WebView visibility; safe controls while parked; coordinator sees own fleet, driver only own assignment. Minimise redraw and no patient/phone pre-assignment.

**Admin Web:** semantic tables with remote cursor pagination, purpose-scoped search, filtered export, source timestamps and last-sync; no Ionic imports or giant chart/graph library on the login route. Defer operational charts until opened and build only the reports in P0.

### 5.6 Accessibility and bilingual acceptance

Support keyboard/screen reader focus, labelled controls, semantic groups, non-colour status, error announcement, zoom/large fonts, clear 44–48 dp targets and no critical gesture-only interaction. Tamil strings must fit longer line lengths and be tested for shaping/fallback font; font-size/weight tokens are shared. For driver flows, avoid long forms while the vehicle moves, and make role-appropriate safe-stopped actions explicit. Confirm visual tokens against approved Figma and record sign-off for future component variants.

## 6. Minimal network/data contract implementation

### 6.1 Network request policy per journey

| Scenario | Allowed first-party work | Explicitly prohibited waste |
|---|---|---|
| Public signed-out launch | **Zero mandatory API**; local help text and native dialler | Auth/bootstrap, maps, fleet list, prefetching full user/profile |
| OTP sign-in | Minimum S1 challenge/verify/session metadata | User enumeration, redundant full account history |
| Private Home | Minimal current identity/active booking card if needed | Full booked history, all provider/vehicle lists, silent maps |
| PUB-07 pickup | Native permission/location when requested; map and/or permitted search only on demand | Auto-loading camera/tiles while hidden, unlimited autocomplete |
| PUB-08 form | Local form state; single bounded hospital lookup when pickup known | New API call on count edits, fetched hospital photos/reviews, every typed character |
| PUB-14 submit | One idempotent incident command (`N` child needs in one request), then authoritative state | One duplicate POST per patient or fresh key on retry |
| Searching/waiting | One small status read + relevant version hints/controlled refresh | Parallel SignalR+polling+push-triggered full GET |
| Scheduled quotation | Small list of quote summaries; itemisation on comparison/open | Entire quote revisions for all providers by default |
| Confirmed trip | Current assignment/generation/stage/latest accepted fix only; map on view | Every GPS history point/phone/medical note each tick |
| Driver tracking | Compact fix (assignment generation, seq, lat/lon, accuracy, capture time); bounded original-time recovery batches | Full booking/route/patient/provider object with each point |
| Admin operations | Paged indexed summaries and incremental state deltas; source lag label | Multi-year event dumps, unfiltered user record exports |

**API boundaries:** `API_CONTRACTS.md` controls paths, DTO names, status semantics and error codes. An implementation may not silently add a `GET /everything`, change `UNKNOWN` to BLS, or return patient phone in provider offers because it is easier. Each endpoint has a **declared `response DTO`, maximum page, field-visibility test and byte regression fixture**.

### 6.2 On-demand, caching and real-time policy

- App-owned non-sensitive reference dictionaries: cache with version/ETag/expiry and invalidate on version change. **No persistent cache of Google tiles, Places content or routes beyond selected vendor permissions**. No patient/phone/GPS cache in generic persistent web storage.
- Access tokens/refresh credentials: use vetted secure platform storage/cookie strategy with current threat-model review; never place tokens in localStorage by default, URLs or logs. Private responses `Cache-Control: no-store`. Signout/revocation purges permitted local sensitive data and live feeds.
- One relevant authenticated live subscription **only while that view is active**. SignalR event `{type, resourceId, version}` can trigger one narrow GET if needed; for assigned map, a permitted small point delta may avoid GET-per-fix. After resume/reconnect, validate current role and read one small authoritative snapshot; don't treat message delivery as committed status.
- When an API times out after a command, UI shows **Confirmation unknown**, retains idempotency key and calls server reconciliation endpoint. Do not silently retry an expired offer or regenerate booking identity.
- No unbounded retry storms. Idempotent GET may use cautious backoff+one in-flight coalescing, subject to user state. Side-effecting commands follow explicit same-key reconciliation; no generic retry loop.
- For eligible non-secret JSON, test HTTP/2 connection reuse and compression at realistic sizes. **Never blindly compress secrets mixed with untrusted content**; tiny JSON may cost less uncompressed. Measure network *wire* bytes, not just UTF-8 string length.
- Do not use raw public APIs for internal S2→S3 block/permit events. Internal service credentials, allowlisting and idempotent signed/versioned messages are required.

### 6.3 Mobile data metrics — separate categories

Track per-app/version, per journey on controlled test devices: **(a) first-party HTTPS bytes, (b) Maps/Places/routing vendor bytes, (c) FCM/background signalling where measurable, (d) downloads and app updates, (e) OS/mobile non-app overhead**. A small JSON body does not prove low cellular usage: headers, TLS, retries, map tiles and WebSockets matter. Never put personal pickup coordinates or patient identifiers in monitoring dimensions.

### 6.4 API payload investigation targets (provisional, not guaranteed)

| Action / read | Initial response-body investigation goal |
|---|---|
| `GET /v1/me` | About **1 KB** |
| `GET /v1/bookings/{id}/status` | About **1 KB** |
| `GET /v1/bookings?limit=20` | About **8–12 KB** |
| `POST /v1/hospitals/nearby-search` | About **8–12 KB** for a bounded set |
| `GET /v1/provider/inbox?limit=20` | About **8–12 KB** |
| `GET /v1/bookings/{id}/trip-status` | About **2 KB** |
| Driver GPS upload acknowledgement | About **0.25 KB** |
| `GET /v1/admin/bookings/{id}/events?limit=20` | About **12–20 KB** |

These are the `API_CONTRACTS.md` v1.0 **proposals** for compressed first-party response bodies; do not omit mandatory fields to pass a byte check. The complete normal booking journey aims for **≤500 KB p95 of first-party wire traffic**, excluding Maps/Places/OTP delivery; active driver GPS aims for **≤1 MB/hour p95 of first-party upload+response traffic**, excluding map tiles. Both remain to be verified and refined from real pilot device tests.

### 6.5 Fare-preview data budget and request lifetime

- `PUB-14-01` calls one narrow authenticated preview when opening review or changing a relevant pickup/destination/category/time requirement; cancel obsolete **read-only preview** requests. No API call on each textbox keystroke, patient stepper +/- tap or unrelated input. A failed preview cannot block urgent booking or official help.
- Response returns **per need** price state and min/max/count or reason, necessary source/as-of/caveat; never all eligible provider tariffs, GPS traces, maps polylines, broad database rows or personal patient details. After successful final S3 assignment, request only the winner-specific fare breakdown as needed.
- Set performance tests using one, three and hundreds of bounded eligible candidates out of 1,000+ registered providers; measure actual road-router calls, p95/p99 and on-device transferred bytes. A truthful `FARE_PENDING` must be treated as valid UX, not as a failed private booking or a payment blocker.


## 7. APK/AAB size, cold start and Admin Web performance

### 7.1 Why app size and runtime bytes are different

A compiled native Maps SDK/plugin can increase the installed APK **even if its map view is lazy-instantiated**. Lazy map opening saves **startup work and runtime tile downloads**, but cannot be assumed to remove native binary code from a packaged app. The system WebView is provided by the OS; installed app size still includes Angular/Ionic assets and native dependencies. App updates/downloads and hourly GPS/upload bytes are **distinct** budgets. Never claim that a database index directly reduces APK size.

### 7.2 Mobile production build rules

1. Prefer **Android App Bundle (`.aab`)** for Google Play device-targeted delivery; measure the **device-delivered compressed APK split size**, **installed size** and **universal/CI APK size** separately. User asked for low APK—record all three, not just AAB artifact size.
2. Production Angular optimizer/tree shaking, minification, dead-code elimination, lazy feature routes, optional heavy widget `@defer`; critical emergency call screen must remain bundled and work without downloading code.
3. Keep only required Ionic/Capacitor/native plugins and SDKs; perform a dependency inventory: feature owner, APK/bundle delta, runtime permission, data cost, licence, maintenance, vulnerability and removal condition. Do not include analytics, maps photos, charting, camera, payment or VoIP libraries unless a P0 task requires them.
4. **Android R8** shrink/optimise/minify for release, with **minimal justified keep rules** after release runtime tests. Enable safe resource shrinking and review ABI/native libs, image resolutions and optional densities. Avoid disabling optimisations to work around one plugin without investigating.
5. Use bundled/subset/licensed font weights and minimal vector icons. Plus Jakarta Sans for Latin where available, appropriate Tamil fallback; **never remove Tamil glyph support** merely to save bytes. Optimise images with vector/WebP/AVIF where supported and appropriate; don't put full-resolution provider documents or decorative videos in app assets.
6. Avoid unused animations/transitions and runtime CSS framework duplicates. Do not import full icon sets into entry bundles. Isolate any optional Maps SDK UI behind a feature boundary, but benchmark native code-size contribution.
7. Measure on low-storage, low-RAM Android devices; use Android Studio APK Analyzer, release R8 reports, startup trace/Android Macrobenchmark, ANR/jank monitoring. Baseline Profiles are an **optional evaluated optimisation** if they measurably improve startup and don't create more cost/size than benefit.
8. GPS service and native dialler must be tested in a minified **release build**, not only `ionic serve` or Chrome DevTools. Check exact permissions and OS policy before app-store submission.
9. Keep separate Public vs Provider dependency lists, capabilities, Android manifests and release signing; public never needs provider background-location permissions.
10. Define an APK/device-delivered size cap **after first release POC and market-device sampling**. Do not invent a guaranteed 5 MB/10 MB target incompatible with the selected native maps SDK. CI compares changes to an approved baseline and requires rationale for regressions.

**Source:** Android App Bundles/size `https://developer.android.com/topic/performance/reduce-apk-size`; R8 `https://developer.android.com/topic/performance/app-optimization/enable-app-optimization`; profiling `https://developer.android.com/topic/performance/baselineprofiles/overview`.

### 7.3 Admin Web transfer and responsiveness rules

- Independently built Angular Admin site with route-based chunks and **no mobile native/Ionic packages**. Load login/authorised shell quickly; lazy-load audit tables/maps/charts/evidence preview on relevant user navigation.
- CSS tokens reused without shipping mobile control runtime. Avoid giant icon fonts, full calendar/map libraries and decorative image bundles on first paint.
- Paginate/search on S4 with permission-scoped filters and keyset cursors; show last-sync lag. Use virtual scroll only if profiling confirms value and accessibility remains intact.
- Enable server compression for eligible non-secret static JS/CSS and immutable cache headers for fingerprinted assets; protect API/PII from public caches. Add restrictive CSP and review generated inline styles/runtime compatibility.
- Collect Lighthouse/Web Vitals, performance trace, p50/p95 page interactive speed, initial JS/CSS transfer and API request count on realistic throttled network, not just localhost. Define release budgets after baseline.

## 8. Provider GPS and map implementation (safety + battery + data)

**Native service is mandatory for serious background-tracking evaluation:** a WebView timer is not a dependable background location mechanism. The Provider App must use OS-permitted native APIs/plugin with demonstrable foreground-service/notification, consent and permission lifecycle. A compatible native plugin is an **engineering POC decision**, not an already approved dependency.

- Start location transmission **only for the current confirmed and authorised assignment generation**. Store permission source, capture time, sequence, accuracy and receive time; never trust a client-provided confirmed status or label old GPS as live.
- Existing PRD active-trip target: roughly **10–30-second updates when permissions/connectivity permit**. Adapt stationary/movement/accuracy to minimise repeated identical fixes **without exceeding reviewed freshness policy**. Real OS battery modes may prevent target cadence; expose stale/offline state honestly.
- Send short JSON location samples (or another approved measured format), not booking/patient/crew/route objects. Server verifies generation, identity, timestamp order, impossible jumps and accuracy; accepted point replaces `current_assignment_fix` only if newer and valid.
- Queue **small, encrypted, TTL-bound** samples on temporary outage only as approved by retention policy; recovery batches preserve original capture timestamps and never overwrite recent current live position. Do not flood mobile uplink after reconnection.
- Revocation, logout, assignment completion or replacement ends further collection/transmission and call/contact access as permitted; reject old-generation uploads server-side. Do not imply native call logs can be erased.
- Active requester trip map is loaded **only on explicit view**, displays latest authorised fix with freshness and accuracy; UI uses small delta updates and does not download full path history. Stale GPS removes confidently presented real-time ETA.
- Road ETA from chosen routing adapter, not PostGIS distance; rural expansion respects provider actual coverage, verified capability/crew/readiness and route feasibility. No invented universal matching radius.
- Test Android OEM-specific power management, locked screen, app background/foreground, restart, process kill, permission revoked, GPS disabled, no internet but cellular voice present, dual-SIM, low-storage/battery and data-metered mode. Evidence from real hardware is a **go/no-go gate for Ionic as Provider mobile stack**.

## 9. Security, privacy, abuse and regulatory safeguards

### 9.1 Threat model and review baseline

Use **OWASP ASVS 5.0** for APIs/Admin Web and **OWASP MASVS/MASTG** for mobile, together with a risk-based threat model. Focus on account takeover, OTP abuse, replay/idempotency bypass, forged provider eligibility, cross-org IDOR/BOLA, location stalking, patient-data exposure, unsafe assignment, quote tampering, admin privilege escalation, push spoofing, evidence uploads and compromised signing/CI keys. Security standards are references; satisfying a checklist alone is not launch approval.

### 9.2 Mandatory controls

| Boundary | Implementation requirement | Test evidence |
|---|---|---|
| Auth and sessions (S1) | OTP hashed/keyed securely, short challenge validity and attempt/resend limits per approved policy, no phone enumeration, token/refresh rotation, revocation | Brute-force/rate-limit and stolen-session tests; emergency dialler never blocked |
| Authorisation (all) | Deny-by-default; object-level and field-level checks; current actor+org/assignment generation, least privilege; admin MFA | Try another user's booking, other org vehicle, retired assignment, suspended user, denied evidence |
| S2→S3 eligibility | Block-first revocation, version/expiry, fail-closed unknown; active trips escalated safely | Concurrent suspension vs assignment stress, partial failure reconciliation |
| Booking/quote command | Idempotency keys, immutable selected quote revision, server expiry, expected version and DB uniqueness | Lost ACK, replay, two provider winners, crew/vehicle conflict |
| Transport and API | TLS, validated host/CORS policy, appropriate HSTS and secure cookies/token channels, input bounds, stable RFC9457 errors | TLS/config test, CSRF/XSS checks for Admin auth model, overposting/fuzzing |
| Native/mobile storage | Restricted local sensitive records, OS-backed secure secrets, no plain token/medical/GPS in web storage | Debuggable package/data extraction, backup/storage checks, revocation purge |
| Sensitive fields | Encryption at rest and in transit; keyed HMAC where equality lookup needed; restricted contact/evidence reads | Role-safe JSON snapshots, log/trace scrub, ciphertext/key rotation scenario |
| Evidence uploads | Signed short-lived private upload permission, content limits, type/size validation, malware scan/quarantine, authenticated retrieval | SVG/script/malware test, quota and role-scope checks |
| Logs and observability | Trace/request ID with redacted structured metadata; no plaintext OTP, auth, phone, precise GPS, sensitive clinical notes | Automated redaction checks and audit of privileged reads |
| Deployment | Secrets manager, dedicated DB roles, service-only network access, container/image scanning, signed releases, backup/PITR and tested restore | Secret leak scan, least privilege test, restore/replay evidence |
| Legal/privacy | India DPDP/legal applicability and ambulance/clinical requirements reviewed by qualified people; retention classes/rights approved | Policy evidence, provider verification SOP, field safety sign-off |

**Clarifications:** A native call action does **not** prove someone answered; our platform does not create call recordings or payment audit records. Choosing a hospital does **not** verify hospital staff affiliation or admission. Admin sees only committed backend events and truthful projection freshness, not every off-platform activity. No user can call an unavailable provider's private contact through the app before committed assignment.

### 9.3 Secure coding and dependency hygiene

- Enable code-scanning/secret-scanning and dependency audit on every PR; SBOM for release; gate high-risk CVEs and unsupported package versions. Avoid publishing internal source maps/stack traces to users. Preserve private source maps for debug symbolication with access controls.
- Prefer maintained official framework APIs; validate third-party plugin security, supported Android targets, licence, release activity and measured footprint before adding. Pin hashes/lockfiles; no ad hoc build scripts fetching unchecked binaries.
- Reject string concatenation for SQL, unsafe raw HTML, dynamic eval, arbitrary user-specified sorting/filters, public object-storage URLs, privilege checks on UI only, and broad direct database credentials in workers.
- Rate-limit OTP/search/upload/booking appropriately, **but never obstruct local 112/eligible 108 dialler**. Document legitimate repeated emergency attempts and multi-patient booking; avoid wrongful blocking/merging.
- Keep audit record of actual state transitions (and permitted failed access), immutable/replayable at source with S4 dedupe and lag; do not claim ordinary append-only rows alone are tamper-proof.

**Security source references:** `https://asvs.owasp.org/` (ASVS 5.0); `https://mas.owasp.org/MASVS/` (MASVS/MASTG).

## 10. Performance engineering: measurable budgets, instrumentation and algorithms

### 10.1 Baseline metrics — preserve source targets

| Measure | Existing planning goal / disposition | Pass criterion |
|---|---|---|
| Ordinary API processing | PRD proposes **p95 < 2 seconds** excluding vendor/mobile-network delay | Instrument server, DB, external dependency times separately; tune based on measured p95/p99 |
| Booking first-party data | Architecture/API proposal **≤500 KB p95** total first-party traffic per normal booking through server ACK, excluding Maps/Places/OTP | Measure real on-device bytes incl. headers, retries and HTTP/TLS where possible |
| Driver GPS upload data | Architecture/API proposal **≤1 MB/hour p95** first-party upload/response, excluding Maps tiles | One-hour active-device field test incl. background/reconnect; freshness remains truthful |
| Driver GPS reporting | PRD proposes **~10–30 seconds** during active journey when permitted | Validate OS/permission/power limitations; no false always-live claim |
| DB hot reads | Database document *investigation* target **~100–250 ms p95** indexed reads | `EXPLAIN ANALYZE`, pools/locks, realistic concurrency; not a guaranteed bound |
| S3 assignment DB portion | Database document *investigation* target **~300–500 ms p95** under pilot-like concurrency | Race safety takes priority; include p99 lock wait/conflict outcomes |
| Core API availability | PRD *pilot planning target* **99.9% monthly during defined pilot operating hours** | Define hosting/restore and actual monitoring; not an emergency response SLA |
| APK/AAB device-delivered size | **Unapproved; define after Android release POC** | Automated measured baseline, budget approval and diff on every release |
| Mobile cold start / screen interaction | **Unapproved; define after budget Android device POC** | Release build time-to-first-useful-content, interaction delays, jank/ANRs, memory |
| Admin first-load JS / LCP / INP | **Unapproved; define after baseline site build** | Test throttled network/device and real production static hosting |
| Maps/Places usage | No invented universal MB guarantee | Vendor SDK actual bytes, request count/cost, rural correctness; manual fallback works |

**No optimisation may pass if it loses a booking, weakens authorisation, delays official help, silently downgrades capability, suppresses provider invitation, shows stale GPS as current or creates duplicate vehicle/crew claims.** Set baseline and regression budget by scenario; if the current P0 product legitimately needs more data than a proposed threshold, review the budget **rather than omit safety fields**.

### 10.2 Algorithms/data structures with purposeful ownership

| Problem | Proposed data structure / algorithm | Reason and measurement |
|---|---|---|
| Phone identity lookup | HMAC-derived exact key, unique B-tree; bound attempts | Fast indexed equality; encrypted phone can't be scanned in plaintext; key rotation tested |
| Provider geo eligibility | PostGIS **GiST** spatial prefilter → exact coverage → verified capability/shift/readiness → bounded **top-K** route feasibility | Avoid routing all registered vehicles; do not conflate nearest by air with feasible road ETA |
| Rural discovery expansion | Incremental bounded candidate batches/priority ranking by safety + operational feasibility; dedupe per org | Do not hard-limit a universal kilometre radius; preserve real provider willingness and deadlines |
| Immediate vehicle/crew conflict | Unique **current resource claims** + time-range GiST exclusion + deterministic lock ordering | DB-enforced exclusivity; locks/unique violation decide races, not UI or cache |
| Future scheduling | Interval-overlap checking `tstzrange`/exclusion; explicit buffers and overrun exceptions | Scheduled future claim cannot overlap another; never auto-free patient onboard |
| Source/journal/outbox processing | Append-only event IDs, due-time partial B-tree index, bounded `SKIP LOCKED` leases, dedupe via unique key | Fast processing with at-least-once retries; no fictional exactly-once push |
| Booking and Admin lists | Composite B-tree + keyset cursor with stable unique tie-break | No huge offsets/history downloads; scoped server paging |
| Active trip point | Single assignment-generation keyed current-fix row | Don't aggregate millions of historical positions to display live marker |
| Live state push | Monotonic per-aggregate version + tiny delta event + gap detection | Ignore duplicate/out-of-order hints; reconcile once on a version gap |
| UI list updates | Stable `track` keys, memoised/computed derived state, virtualisation when measured | Avoid rerendering unrelated rows and changing accessibility semantics |
| Client text search | Debounce/distinct/cancel, bounded results; server indexes and permitted vendor masks | Lower network use and irrelevant requests; preserve manual entry |
| Local lookup sets | `Set`/`Map` where repeated membership/key retrieval outweighs allocations | Use after profiling; do not build caches of sensitive patient/provider state unnecessarily |
| Large audit aggregation | S4 incremental bounded read models; indexed historical events | Keep reporting away from S3 transaction hot path; disclose projection lag |

**Algorithm selection is based on shape, contention and indexes—not an unsupported claim of O(1) remote HTTP or magical zero latency.** Record before/after query plans, API bytes, DB CPU/IO, requests per action, payload fixtures and device behaviour. New indexes increase write cost; new caches introduce invalidation risk; new services add network hops. Keep architecture minimal until benchmark proves otherwise.

### 10.3 Observability, privacy and cost

Every service emits **privacy-safe** p50/p95/p99 latency, error rate, DB query time/pool wait, S3 assignment conflicts, retry/idempotency replay, W1 outbox/inbox lag, expiry backlog, S4 projection lag, location stale rate, API byte counts and vendor routing/SMS cost. Client test telemetry includes app version, device class, app startup, screen-route timing, JS chunk load, API request totals, cellular bytes and app battery usage. Do not include actual exact patient GPS, phone numbers, tokens or clinical free text in logs/traces/metrics. Keep metrics low-cardinality; use IDs as restricted trace references only, not unbounded tag labels.

**Cost controls:** Approved Maps/Places/Routes/SMS keys with scoped restrictions, request quotas and billing alerts; no fake hard cap that would silently drop real emergency requests. No paid observability SaaS mandatory, but essential production alerts, backup and security infrastructure remain costs. Vendor expenditure and reliability must be evaluated before pilot.

## 11. Automated testing plan: unit, integration, contract, device and security

**Test pyramid:** domain unit tests for pure invariants; integration tests with real PostgreSQL/PostGIS and isolated service APIs; consumer-driven OpenAPI schema tests; cross-app staged end-to-end simulation; realistic concurrency, security, load and physical-device testing. Mock external OTP, Maps, payment (not in scope) and provider notifications appropriately; **never send real emergency dispatch to unsuspecting people**.

### 11.1 Required test matrix and task traceability

| Test group | Mandatory cases and observation | Existing task anchors |
|---|---|---|
| Public emergency access | Offline/new install, signed out, OTP failed, S1–S4 down → locally accessible 112 / locally eligible 108 native dialler; no fake call outcome | `PUB-01`, `PUB-02`, `PUB-03`, `PUB-25` |
| OTP and identity | Format, expiry/resend/throttle, stolen/expired/revoked session, provider/admin MFA and org scope | `PUB-04-01/02/03`, `PRO-01-01/02`, `ADM-01`, `ADM-16` |
| Confirmed pickup and PUB-08 | Confirmed pin differs from device GPS, type vs +/- patient count, multiple distinct needs, unknown/clinician sourced requirements, manual/unknown hospital, pickup changes | `PUB-07-01/02`, `PUB-08-01/02`, `PUB-09-01/02`, `PUB-10-01` |
| Idempotent multi-patient request | 1 incident/3 needs/3 bookings, double taps, lost ACK + same-key retry, changed body same key, independent child status | `PUB-14-01/02/03`, `PUB-26` |
| Matching and remote supply | Verified equipment/crew, coverage/shift, stale/ineligible vehicle, urban/rural extension, real road feasibility, no silent downgrade | `PUB-15-01/02`, `ADM-08-01/02` |
| Immediate provider race | Two competing ACCEPTs; exactly 1 valid assignment, loser conflict; one vehicle or crew nominated to two bookings | `PRO-09`, `PRO-10-01/02`, `PUB-16-01/02`, `PUB-20` |
| Suspension/revocation race | S3 block-first and S2 pending sync; old coordinator grant denied; existing onboard trip not silently ended | `ADM-07-02`, `PRO-19`, `PRO-10-02` |
| Scheduled quoting | Multiple org invitations; one per org/round; itemised revisions/expiry; one selected version; final vehicle/crew confirms; competitors close on success only | `PUB-17-01/02`, `PUB-18-01/02`, `PUB-19`, `PUB-30`, `PRO-11-01/02`, `PRO-12` |
| Hospital-assisted | Booking creator separate from duty contact, self-reported receiving acceptance, creator-authorised versioned contact update, no staff spoof | `PUB-11`, `PUB-12`, `PUB-13-01/02`, `PUB-22-02`, `ADM-15` |
| GPS and lifecycle | 1h background lock-screen test, sequence accuracy/stale, lost signal, old-generation rejects, no GPS-onboard or GPS-handover | `PRO-22-01/02`, `PRO-15-01/02`, `PUB-21-01/02`, `ADM-12` |
| Call boundaries | Authorised current assignment can open dialler; pre-assignment/revoked access denied; connection never asserted | `PUB-22-01`, `PRO-14-02` |
| Provider failure and onboard protection | Pre-onboard same-booking replacement, after-onboard protected diversion, no provider + official help; no app-managed payment | `PRO-17-01/02`, `PUB-23-01/02`, `PUB-24`, `PUB-25` |
| Push/outbox and S4 | Durable org inbox despite push failure; expiry; W1 restart/retry; S4 offline/replay; source-committed event timeline with lag | `PRO-21-01/02`, `ADM-05-01/02`, `ADM-13-01/02` |
| Admin security and audit | Role/purpose restricted reads, masking, actual source events only, 100k–10m synthetic historical events, cursor correctness | `ADM-03-01/02`, `ADM-04`, `ADM-05-01/02`, `ADM-14-01/02`, `ADM-17` |
| App size / data / UX | Release AAB/APK and Admin web asset diff; budget device startup; empty/loading/error/Tamil/large-text; map vs list; Places abandoned search; 1h GPS cellular use | Applicable Public/Provider/Admin tasks (no new rows) |

### 11.2 Quality-test implementation specifics

- **Backend domain unit tests:** legal/illegal state transitions, quote revisions, required capability/source, scheduling interval edges, post-trip readiness, localisation-independent codes, TimeProvider deterministic expiry, intentional duplicate versus separate patient need.
- **PostgreSQL integration:** actual schema migrations/extensions, GiST exclusion and unique constraints, transaction rollback/commit, EF query projection, source audit/outbox atomicity, lock timeout and conflicts, PITR/restore in staging where feasible. Don't claim SQLite substitutes for PostGIS/exclusion tests.
- **Contract tests:** OpenAPI 3.1 schema validation, stable problem codes, forbidden-field assertions, request max depth/size and paged cursors. Existing `API_CONTRACTS.md` acceptance cases `API-01` through `API-30` must be covered; add exact machine test IDs in repo while preserving tracker IDs.
- **Frontend tests:** shared form CVAs in each app, disabled/loading/touched/error states, numeric keypad/stepper on actual mobile devices, theme token snapshots for approved palette, Tamil overflow, selected hospital source, old quote expiry and direct dialler action.
- **Web e2e/accessibility:** keyboard-only, automated accessibility checks plus manual screen-reader tests, no stale Admin live claim, remote pagination, first-load waterfall, RBAC and session expiry.
- **Real Android:** at least one budget device plus multiple OEM/battery behaviours; run fully minified build to catch plugin breakage. Test airplane mode versus voice-only condition, OS permission withdrawal, process kill, screen lock, slow mobile radio, roaming where feasible.
- **Load/soak:** initial traffic assumptions documented; inject spike in offers and GPS, parallel claims, 100k/1m/10m audit seeds, worker backlog and disconnect churn; capture p50/p95/p99, dropped event/late offer counts, lock wait, database throughput and actual bytes.
- **Chaos/DR:** S1, S2, S3, S4, W1, Maps and DB outages individually; ensure no false `CONFIRMED`, no lost durable source events, no unbounded retry storms and tested recovery. Reconcile uncertain writes, restore database backups and replay projections.
- **Security:** ASVS/MASVS threat cases, token exposure/static analysis, IDOR/BOLA and cross-org tests, payload fuzzing, uploaded evidence malware gate, secrets/CI permissions and verified revocation.

### 11.3 Evidence required to mark stages complete

- Design **Approved**: explicit user sign-off of specific frames/variants and mapped tasks (not prototype existence).
- Development **Implemented**: committed code, matching contract and DB migration when required, reproducible build, unit/integration evidence; this does **not** imply passing QA.
- Testing **Passed**: actual recorded tests against required positive/negative/network/concurrency/accessibility states. Store run/version/device, datasets, expected/actual and known issues.
- Review **Approved**: independent code review confirms architecture boundaries, security, payloads, error semantics, tests, operational impact and no prohibited UI/business shortcut.
- Preserve exact six-column `PROJECT_STATUS.md` format and statuses. **Do not create a duplicate progress tracker** to report the technical plan.

## 12. CI/CD, code review and release engineering

### 12.1 PR quality gates (all relevant builds)

1. Valid branch/PR linked to existing `PUB-`/`PRO-`/`ADM-` ID and dependency note; no P1/P2 sneak-in.
2. Reproducible `npm ci`, pinned TypeScript/Angular/Ionic/Capacitor and `dotnet restore`/locked packages; normalise formatting and fail lint/analyzers under baseline rules.
3. **Static lint for forbidden imports** (Admin importing Ionic/native; clients importing domain/DB; S4 writing S3 DB; frontend implementing private booking confirmation rules). Validate CSS token usage and avoid duplicate ad hoc controls.
4. Compile all impacted Angular projects, four APIs and W1. Check actual framework deprecated warnings. Build both mobile release variants in CI at a defined cadence or before merge/release as infrastructure allows.
5. Unit + real DB integration tests; schema migration check; OpenAPI/typed-client generation diff test; negative access-field tests; concurrency test suite on S3 critical changes.
6. Security/secret scan, dependency audit/SBOM, published-artifact security checks, licences; fail on unreviewed critical exposures and publicly included secrets.
7. UI visual/a11y tests for changed shared components, approved PUB-02/PUB-03 regression and bilingual critical copy.
8. API payload fixture diff, key endpoint p95 (controlled environment) and route/Javascript bundle size diff; classify as regression review or hard gate against **approved measured baselines**, never arbitrary unapproved numbers.
9. Reviewer approval plus protected main branch, short-lived branches, no unreviewed direct production releases; merge releases independently deployable components.

### 12.2 Delivery pipelines

| Artifact | Build pipeline | Release/recovery requirements |
|---|---|---|
| Public mobile | Angular production build → Capacitor sync → Android optimized release `.aab` | Separate app ID, signing, device-delivered size report, approved screenshots/UX, staged internal testing |
| Provider mobile | Same but with audited native GPS/foreground-service plugin | Lock-screen/background/role-switch/reassignment tests **before pilot**, safe device permission declaration |
| Admin Web | Angular production static assets + hardened hosting | CSP, admin MFA, immutable versioned JS assets, rollback and measured waterfall |
| S1–S4 APIs | Isolated `dotnet restore` / `build` / `test` / `publish` + service-specific migration | Individually published service binaries, OS service/process management, TLS entry point, rollback; independent DB credentials |
| W1 worker | .NET Worker, S3 internal domain contract and outbox tests | Safe restart, leases, replay/dedup, dead-letter visibility |
| PostgreSQL | Service-owned migrations, controlled executor and preflight | Expand/migrate/contract, backup verification, restore drills, no auto-migrate on all production replicas |
| OpenAPI/events | Contract lint + generated clients + compatibility gates | Versioned schema changes, consumers tested, no silent breaking API responses |

**Deployment progression:** local → CI integration → staging with synthetic data → field/device pilot → controlled production. Production infrastructure must restrict secrets, object storage and internal listeners. Co-locating five backend services on one host for a small pilot is permissible but **not high availability**; evaluate actual cost, availability and incident response. No Redis, Kafka or OpenSearch is required at initial P0.

### 12.3 Migration, rollback and backward compatibility

- **Database:** additive migration first, deploy forward/backward-compatible API read/write, batch backfill, then enforce tighter constraint; old clients must not silently bypass required new eligibility fields. Keep resource allocation constraints live during migration.
- **API:** additive optional fields under `/v1` only when semantics unchanged; use a planned new API version for breaking changes, support installed mobile clients during rollout. Feature-gate unfinished server contracts, not a public fake UI.
- **Events:** stable origin event ID/aggregate version/payload version; S4 projector tolerates duplicate, delayed, out-of-order events, shows source lag; do not rewrite history to hide incident.
- **Mobile:** app releases cannot be rolled back remotely on all devices; server must maintain compatible v1 contract for currently supported installations. Provide safe forced-upgrade strategy only where justified, preserving access to local emergency dialler.
- **Operations:** publish contact person, incident response and audited configuration history for GPS stale thresholds, routing, provider offer windows and verification changes; change only after appropriate field/clinical review.

## 13. Implementation sequence — vertical slices, not 107 isolated screens

A task is one meaningful verifiable responsibility, but **one page may satisfy several tasks**. Parallel design is welcome, but do not demonstrate unimplemented backend behaviour as functional dispatch.

| Stage | Build scope (existing IDs) | Required exit evidence |
|---|---|---|
| **0. Foundation + architecture sign-off** | S1–S4 boundaries; repo/scaffold; themes/shared CVAs; current OpenAPI/DB review; POC for Ionic GPS and Android package | Reproducible builds, design tokens aligned to approved screens, CI; POC failure documented before commitment |
| **1. Identity and official help** | `PUB-01/02/03/04-*`, `PRO-01-*`, `ADM-01`, `ADM-16`; S1 | Offline signed-out native 112/eligible 108, private OTP and admin MFA guards; no backend call for emergency dialler |
| **2. Supply and verification** | `PRO-02-*`, `PRO-03/04-*/05-*/06-*`, `ADM-06-*/07-*/08-*`, S2 + S3 eligibility gate | Verified vehicle/crew/coverage/shift, S3 fail-closed gate, suspension/expiry races, pilot config verified |
| **3. One end-to-end immediate booking** | `PUB-05/06/07-*`, `PUB-08-*`, `PUB-09-*`, `PUB-10-01`, `PUB-14-*`, `PUB-15-*`, `PUB-16-*`, `PRO-08/09/10-*`, S3 | Single need → approved provider offer → readiness → exclusive assignment; lost ACK/concurrency tests, honest statuses |
| **4. Multi-patient + outbox + live operations** | Composite PUB-08 shared page, `PRO-21-*`, `ADM-02/03-*/05-*`; W1 + S4 projections | One incident with multiple bookings, durable org inbox, safe push, truthful real-time Admin/read-model lag |
| **5. Scheduled quotations + terms** | `PUB-10-02`, `PUB-17-*/18-*/19/30`, `PRO-07/11-*/12`, `ADM-09` | Multiple org quotations with itemisation/version/expiry, selection ≠ confirmation, final resource slot commit |
| **6. Hospital-assisted and communication** | `PUB-11/12/13-*`, `PUB-22-*`, `PRO-14-*`, `ADM-15` | Separate creator/duty contact, self-reported receiving acceptance, assignment-scoped native calls, audit |
| **7. GPS, trips, cancellation and offline recovery** | `PUB-20/21-*/23-*/24/25/26`, `PRO-13/15-*/16/17-*/22-*`, `ADM-12/13-*` | Physical-device GPS, stale truth, manual handover, same-booking pre-onboard rematch, no-provider official help |
| **8. History, cases, reporting and final quality** | `PUB-27-*/28/29`, `PRO-18/19/20/23`, `ADM-04/10-*/11/14-*/17` | Restricted history/complaints, all privacy/security/load/restore tests and operational review before pilot |

**Dependencies override this table:** S3 assignment and S2 verification gates must be integration-tested before any user sees genuine `CONFIRMED`; notification/inbox reliability precedes claims of actionable provider delivery; GPS freshness and access control precede trustworthy tracking. UI Engineer may finish Figma/Stitch frames in parallel, with task-to-frame mapping and explicit design approvals. Avoid five new UI pages merely to implement five task IDs.

## 14. Definition of Done and code review checklist

A P0 implementation PR is ready for independent review **only when** its owner can answer each item with actual evidence:

| Question | Expected standard |
|---|---|
| Does it implement exact PRD/Workflow and task IDs? | No invented payment, medical advice, government dispatch, extra page or forced clinical guess |
| Is business logic exclusively server-authoritative? | UI handles local input/display; S3 owns assignment/quote/transition and actor checks |
| Are shared controls used and themed? | Token-driven, typed reusable component; correct CVA, focus, disabled/error and Tamil |
| Is the API narrow? | Specific DTO, bounded page, no redundant fields/sensitive data, bytes measured |
| Does it avoid unnecessary network work? | Lazy/no-map default, debounce, request coalescing, safe retry/reconcile, live-only subscriptions |
| Is C#/TS modern and maintainable? | Supported syntax/version, typed, no deprecated API, no `any`/`object` misuse or blocked async |
| Is booking concurrency safe? | DB unique/exclusion + transaction, version/expiry, idempotency and losing-race handling |
| Are permissions checked in backend? | Object/org/assignment-generation scope, current roles, revocation and no stale private contact |
| Is the code secure? | Redaction, safe secrets/uploads, no URL PII, ASVS/MASVS and dependency checks |
| Does it scale under intended load? | Indexed queries and bounded algorithms, no unnecessary DB indexes/services, p95/p99 evidence |
| Is package/web size controlled? | Release artifact comparison, minimal SDKs/fonts/icons, lazy route evidence |
| Does it work under weak connectivity? | Not Sent/Confirmation Unknown, safe reconnection, offline dialler, manual destination |
| Does GPS tell the truth? | Time/accuracy/source/generation, no stale marker as live and no GPS-inferred handover |
| Is every effect traceable? | Real backend-committed audit/outbox; no fabricated call/payment/delivery event |
| Does QA have reproducible proof? | Positive/negative/race/accessibility/real-device/security tests for applicable task |
| Are rollout and failure documented? | Compatible API/migration, monitoring, rollback/runbook, privacy/legal gates |

**Commit/PR template (recommended):** task ID(s) → behaviour and UI frame(s) → source requirement/contract refs → DTO byte change → device/build delta → security/permissions impact → tests run/results → open decisions → release implications. Don't require ritualistic comments in every code line. Comments explain **why** a clinical/transactional safety rule exists, not restate obvious syntax.

## 15. Pilot go/no-go gates — independent of code completion

Even if all 107 tasks eventually have completed coding/tests, live emergency marketplace operation still requires:

1. Verified, operational providers, real clinical capability/vehicle/crew evidence and documented service coverage for the advertised pilot region.
2. Qualified field/clinical review of transport taxonomy, unknown-needs handling, destination coordination, readiness and human escalation. **No app diagnosis.**
3. Legal/privacy/regulatory review including local ambulance licensing, India DPDP applicability, storage/retention, contact sharing, tariffs and provider agreements.
4. Tested native emergency-call fallback when internet/backend is unavailable, accurate warning that app does not book government vehicles, and region-approved 108 availability.
5. Verified assignment exclusivity and race tests, duplicate request safety, truthful offline/ACK uncertainty, no-provider fallback and protected post-onboard handling.
6. Measured background GPS, stale/accuracy and battery behaviour on actual provider devices; plan when the OS prevents reporting.
7. Proven S1–S4 and worker recoverability, restore/replay, monitored latency/bytes, security posture, operational alert owners and incident process.
8. Staged/synthetic pilot before any real patient emergency exposure; explicit product/operations/security/clinical authorisation to launch.

## 16. Explicit open decisions, owner and approval evidence

| Decision / dependency | Owner and proof required | Default until reviewed |
|---|---|---|
| Angular/Ionic/Capacitor versions and Provider native background GPS | Mobile Engineering + field-device tests | **Candidate only**; prove Android build/permissions/battery/offline first |
| PostgreSQL version, PostGIS/EF provider and migration model | Backend/Data reviewer with concurrency/migration POC | Proposed; no schema declared production-ready |
| Clinical category/equipment/staff taxonomy and unknown-needs policy | Qualified clinical+operator reviewers | No auto-diagnosis/category assumption; preserve unknown |
| Pilot service regions and official 108 applicability | Operations/legal verification | 112 always; 108 only where applicable |
| Provider readiness validity, offer deadlines, matching/route ETA limits and schedule buffers | Provider/operations with corridor and rural tests | Configurable and not fabricated |
| SMS/Maps/Places/Routes vendor, country pricing/quota/cache terms | Engineering/Finance/Legal with cost and field data | Use adapters; manual fallback; no vendor lock assumed |
| User/session expiry, admin MFA mechanism, OS secure storage, CSP/CORS/CSRF strategy | Security engineering | Deny-by-default and current role checks, no exposed secrets |
| Exact per-class retention, consent/privacy basis and evidence access | Legal/privacy/security | Do not hard-code arbitrary retention durations |
| Shared visual tokens beyond approved core colours/font | UI Engineer + explicit user review | Figma PUB-02/03 priority; secondary tokens proposals |
| Support for Tamil glyphs/translation and accessibility contrast | UI/i18n + actual device/audiences | Include a capable fallback; avoid clipping/removing support to save bytes |
| APK/AAB download, cold start, Admin JS and per-screen MB caps | Engineering + POC/test on budget devices | Record baseline then approve realistic budgets; existing API goals remain proposals |
| Cloud sizing, SLO, backups, encryption, operational escalation and cost | DevOps/ops/security | Pilot cost-conscious but never describe one VM as HA |
| Full tool versions, lint policies, OpenAPI generator and Android Gradle/JDK combination | Engineering POC/CI | Pin supported exact versions after proof; never unverified `latest` |

**Decision discipline:** Every open issue gets a named owner and a written decision record/validation evidence before affected production implementation. The plan is **not authority to invent a clinical recommendation, emergency SLA, vendor licence permission or official government service availability**.

## 17. Handoff by specialist, tracker discipline and next action

| Specialist | Immediate handoff |
|---|---|
| UI Engineer | Publish `libs/design-tokens` specification and reusable P0 control variants; map tasks to shared pages; review PUB-08 clinical/unknown/manual states; preserve approved PUB-02/PUB-03 |
| Development Engineer | Reconcile APIs/DB/contracts, scaffold four independent service solutions + W1, Angular workspace and two mobile native shells; prove thin HTTP/business layers, identity, S3 race-safe vertical slice |
| Testing Engineer | Create API-01…API-25 contract test coverage, staged PostGIS concurrency tests, control/accessibility tests and real Android low-data/GPS matrix |
| Code Reviewer | Approve ownership/import boundaries, domain authorisation, source audit/outbox, CVA/theme conformance, version/deprecation checks, bytes/APK evidence and safe migration plan |
| DevOps/Security/Field Operations | Verify supported tool versions, secret management, SLO/DR, Maps/SMS quotas, clinical/provider field process, release approvals |

**Source tracker remains 107 tasks** (Public 47, Provider 35, Admin 25). Existing `PUB-02` and `PUB-03` Design Approved; five contributing PUB-08 tasks Design In Progress; **no Development Implemented, Testing Passed or Review Approved** based solely on this document. Do not add rows, a `Blocked` state, or a seventh column. Changes to existing tracked statuses require evidence; source files are not automatically updated merely because this plan was generated.

**Next implementation-level deliverables after this plan's review:** (1) compatible, reproducible repo scaffold and release POC, especially Provider background GPS; (2) per-service OpenAPI 3.1 source files generated/validated from `API_CONTRACTS.md`; (3) approved initial migrations, race-safe assignment integration tests, and themed reusable UI component gallery; (4) first small authenticated end-to-end booking vertical slice using synthetic data. These are **planned deliverables, not completed artefacts**.

## 18. Supporting references and document change control

**Internal source authority:** `PRD.md` §6–9, 17–19; `Workflow.md` §3, 6–16; `UI_UX_Screen_Specification.md` §3–11 and PUB-08 §4.3A; `PROJECT_STATUS.md`; `SYSTEM_ARCHITECTURE.md` v2.1 §2–12; `DATABASE_DESIGN.md` v1.0 §2–17; `API_CONTRACTS.md` v1.0 §1–16; `DESIGN.md` for supplementary confirmed visual tokens. Original Project Sources always outrank shortened chats, prototype appearance or example code.

**Current technical references (checked 11 Nov 2026; subject to future change):**

- Angular releases and support: https://angular.dev/reference/releases
- Angular Node/TypeScript compatibility: https://angular.dev/reference/versions
- Angular performance practices: https://angular.dev/best-practices/performance
- Angular forms/CVA: https://angular.dev/guide/forms
- Ionic Angular version support: https://ionicframework.com/docs/reference/support
- Capacitor native runtime docs: https://capacitorjs.com/docs
- .NET lifecycle: https://dotnet.microsoft.com/en-us/platform/support/policy
- Android App Bundle sizing: https://developer.android.com/topic/performance/reduce-apk-size
- Android R8 optimisation: https://developer.android.com/topic/performance/app-optimization/enable-app-optimization
- Android Baseline Profiles: https://developer.android.com/topic/performance/baselineprofiles/overview
- OWASP ASVS 5.0: https://asvs.owasp.org/
- OWASP MASVS: https://mas.owasp.org/MASVS/
- EF Core efficient query practices: https://learn.microsoft.com/en-us/ef/core/performance/efficient-querying
- PostgreSQL exclusion ranges: https://www.postgresql.org/docs/current/rangetypes.html
- PostGIS spatial search: https://postgis.net/docs/ST_DWithin.html

**Change control:** This v1.0 plan is a proposal. Update it **with a source-linked decision**, before changing system service boundaries, business ownership, UI approved foundation, core assignment/clinical invariants, data retention or cost/performance commitments. A signed-off version must note final package versions, tested native device support, approved component catalogue, accepted SLO/budgets, outstanding pilot restrictions and responsible reviewers. No code, production infrastructure, tests or tracker statuses are claimed complete in this version.
