# Ambulance Network — System Architecture v2.1

> **Native-tooling revision (11 November 2026):** Run S1–S4 and W1 as native .NET processes during development and independent published services during deployment; use an existing native PostgreSQL/PostGIS server for isolated project databases. No local virtualization/container environment is required. The backend/data ownership and security boundaries remain unchanged.

> **Pricing-policy sync (11 November 2026):** Aligned with `PRD.md` §10.2A, including itemised fare calculation, PUB-14 pre-assignment price states and provider-version/legal-scope validation. The calculation is specified by the PRD; regulatory applicability and engineering sign-offs remain pending.

> **Status:** Consolidated architecture **recommendation for product/engineering sign-off**, not an approved build or launch decision.  
> **Prepared:** 09 November 2026. **Revision:** v2.1 introduces end-to-end low-mobile-data and low-bandwidth requirements while retaining the v2 domain-service boundaries. Supersedes the initial modular-monolith deployment recommendation in v1.  
> **Scope:** P0/MVP only: Public Mobile App, Provider Mobile App, Admin Web.  
> **Authoritative product sources:** `PRD.md`, `Workflow.md`, `UI_UX_Screen_Specification.md`, `PROJECT_STATUS.md`. This document proposes *implementation boundaries*; it does not rewrite product policy.  
> **Working architecture name:** **Selective domain-service architecture with a strongly consistent Booking & Dispatch Core**.

## Executive decision

**Recommended for MVP:** four independently deployable, coarse-grained backend APIs, one separately running coordination worker, three frontend application deployments, and service-owned data stores. Each API owns **one business data boundary**, not one screen or CRUD entity. Initial hosting may co-locate deployments on a single managed host to save costs, but each service has independent configuration, database access and release boundaries.

| Deployable | Owns | Must NOT own |
|---|---|---|
| **S1 — Accounts & Access API** | OTP challenges, sessions, user profiles, identities, role grants, organisation membership/delegations and authentication audit | Bookings, medical needs, vehicle reservations or verification evidence |
| **S2 — Provider & Directory API** | Provider onboarding, business/vehicle/crew **master records**, documents, credentials, verification decisions, hospital directory, approved rate-card master versions | Live dispatch readiness, active booking state, committed resource allocation |
| **S3 — Booking & Dispatch Core API** | Patient transport needs, bookings, hospital duty contacts, live dispatch eligibility gate, operating coverage/readiness, shifts, offers, quotations, resource reservations, trip milestones, active GPS visibility, cancellations and **the only `CONFIRMED` transition** | Passwords/OTPs, full verification document store, general admin investigations, external money movement |
| **S4 — Operations & Audit API** | Admin operational projections/search, cross-domain event timelines, exceptions, complaints/investigations, security/access audit views and aggregated reporting | Deciding a booking is confirmed, overriding crew attestations, independently changing provider eligibility or performing payments |
| **W1 — Coordination Worker** | Core-owned outbox push/inbox dispatch, bounded search rounds, deadlines, expiry, reconciliation and internal notification/retry jobs | Independent booking decisions, direct writes to other services' data stores |

**Additional execution inside existing services:** S1/S2 manage their own reliable outgoing events (durable outbox and locally hosted publisher), and S4 hosts its idempotent event-projector background consumer. They are **not** new business microservices. Optional later separate GPS ingestion is a scale-out of S3, not an MVP prerequisite. No dedicated Payments, Government Dispatch, Clinical Triage, Hospital Portal, AI Diagnosis, Call Centre or Telephony service.

### Why this exact split

- User accounts, onboarding and many admin reads can be developed and deployed independently.
- All operations whose race conditions could produce an **unsafe or duplicate assignment** are concentrated in S3 and one transactional resource-allocation datastore.
- Registry verification and core dispatch eligibility are *related, not identical*. S2 owns evidence and approvals; S3 owns the final **dispatch permission/availability gate**. The immediate revocation protocol below prevents unsafe stale projections.
- Admin reporting is separated from transactional booking load; the source services still own truth. A dashboard is not evidence that a command succeeded.
- Four deployable APIs is a deliberate MVP cap, not a commitment to a large microservice fleet. Split further only when measured traffic/team boundaries justify it.
- **Data-efficient by default:** public and provider clients ship essential UI assets in the app, load maps only where needed, request small/versioned API payloads, and send GPS adaptively under clinical/freshness constraints. Data saving never delays authoritative booking confirmation, active emergency actions, or safety-critical state changes. See §8A.

## 1. Safety and product invariants (must survive service failure)

1. Signed-out government help exposes direct native-dialler **112** and locally applicable **108** without any S1–S4 call or OTP. **102** or additional numbers only if locally verified. A tap neither books nor verifies a government ambulance.
2. Private discovery/request submission requires an OTP-verified session; no guest private booking. S1 authentication is not a substitute for S3 booking authorisation.
3. A **booking = one patient transport need**; one incident may create multiple distinct patient bookings. Submission, candidate search, offers, push attempts, quotes and quote selection never mean `CONFIRMED`.
4. S3 is the **only service** permitted to commit an exclusive vehicle-and-crew assignment and `CONFIRMED` booking in the **same transaction**. It checks current provider/vehicle/crew dispatch eligibility, readiness, coverage, schedule and time overlap.
5. No medically prescribed category, staffing or equipment is silently downgraded. No platform medical diagnosis or staffed clinical dispatch is implied.
6. Scheduled custom quote invitations are organisation-scoped, deduplicated per `(booking, provider organisation, round)`; every invitation creates a durable inbox record and push **attempt**. Quote selection precedes separate final assignment.
7. Invalid/stale offers, quote versions and role grants fail closed. Lost acknowledgements and retries never create duplicate bookings or assignments.
8. GPS is valid only for the current committed assignment and authorised roles; timestamps, accuracy and stale/offline states are visible. GPS never infers patient onboard, receiving-hospital acceptance, handover or completion.
9. A pre-onboard provider withdrawal can trigger safe **same-booking** replacement; after onboard, a protected clinical diversion/handover workflow applies. No-provider and failed-rematch outcomes surface official help.
10. Fare display and off-platform settlement only: no payment processor, ledger, receipt, reconciliation or inferred paid state. Native phone call outcomes are not observable to us.
11. A user selecting a hospital does not acquire hospital employment/access privileges. Creator, primary hospital duty contact, optional backup and receiving-hospital **self-attestation** are separate data concepts.
12. Admin can view actual committed backend state and events with restricted access, reason, actor, UTC time, source and freshness; admin cannot manufacture a clinical/booking success.

## 2. Logical/physical architecture

```mermaid
flowchart TB
  subgraph CLIENT[Three independently deployable client applications]
    P[Public Mobile\nAngular + Ionic + Capacitor]
    V[Provider Mobile\nAngular + Ionic + Capacitor]
    A[Admin Web\nAngular]
  end
  P --> E[HTTPS entry / reverse proxy / route policy]
  V --> E
  A --> E
  P --> D[Native handset dialler\n112 / applicable 108\nNO backend dependency]
  E --> I[S1 Accounts & Access API]
  E --> R[S2 Provider & Directory API]
  E --> C[S3 Booking & Dispatch Core API]
  E --> O[S4 Operations & Audit API]
  I --> IDB[(Accounts DB)]
  R --> RDB[(Registry DB)]
  C --> CDB[(Core DB: transactional\nbooking + eligibility + reservations\ngeo + outbox + audit)]
  O --> ODB[(Operations DB:\nread models + audit + complaints)]
  C --> W[W1 Coordination Worker]
  W --> CDB
  W --> N[Push adapter / FCM / APNs]
  I --> SMS[OTP SMS adapter]
  C --> MAP[Geocoding / road-routing adapter]
  R --> OBJ[Private encrypted document storage]
  I -. own durable events .-> O
  R -. own durable events .-> O
  C -. own durable events .-> O
  C --> LIVE[Authenticated SignalR / REST reconcile]
  LIVE --> P
  LIVE --> V
  LIVE --> A
```

**Diagram arrows are logical flows, not authority to share database credentials.** W1 is part of S3's data ownership and can access only Core DB. Each of S1, S2, S3 and S4 owns its private database/schema/credentials; initially these may be four separate logical databases on **one** PostgreSQL server/cluster to reduce cost. Cross-service joins, foreign keys and writes to another service's database are disallowed. Identity and Registry events arrive at S4 through secured durable event delivery, not direct database polling by administrators.

**Do not treat the gateway as a new business service.** For the pilot it may simply be a TLS-terminating reverse proxy with path routing, limits and authentication policy support. It does not contain dispatch rules.

## 3. Exact ownership and boundaries

### S1 — Accounts & Access API

**Owns:** `User`, verified contact and language; mobile OTP challenges and attempt limits; sessions/revocation; MFA for admin; provider organisation membership and delegated roles; login/permission/security outcomes. An account can request on behalf of another patient but **does not** become the patient's full medical record.

**Publishes:** `UserSessionRevoked`, `OrganisationGrantChanged`, `MemberAccessRevoked`, login/security audit signals (no OTP codes). **Provides:** signed access claims and live privileged-permission checking/introspection where needed. Permission checks for final assignment must reflect revocation, not merely an indefinitely cached JWT.

**Does not own:** booking-specific duty contacts, patient transport need, crew medical qualification evidence, assignment or hospital directory verification.

### S2 — Provider & Directory API

**Owns:** `ProviderOrganisation`, verified business identity, `VehicleMaster`, `CrewQualification`, documents/expiry/approval, provider declared service coverage, reference equipment/capabilities, hospital directory (including clearly unverified listings), and approved rate-card master versions. Stores protected evidence in private object storage with references, not in public APIs.

**Publishes:** versioned eligibility facts and changes with credential expiry, actor and source. **Does not own** current vehicle dispatch state (`AVAILABLE`, `RESERVED`, `ASSIGNED`, `ON_TRIP`), live crew shift readiness, confirmed reservations or booking updates. Those are S3 responsibilities.

**Provider edits:** Safe master-record CRUD may commit in S2 independently. Changes that **reduce or revoke** dispatch eligibility require the S3 immediate blocking protocol (§5). Additions/approvals may be projected into S3 asynchronously, but must remain unassignable until S3 has accepted the valid approved version. A changed permit must never silently make an active vehicle eligible.

### S3 — Booking & Dispatch Core API (safety-critical transaction owner)

**Owns:** `Incident`, `TransportNeed`, `Booking`, `BookingContact`/history, pickup/destination and declared clinical requirements, `DispatchEligibility` and approved-capability **versioned gate** snapshot, live provider coverage/hours, crew shift/readiness, `ResourceReservation`, offers, invitation rounds, quotes and versions, selection, trip, cancellations, driver-assignment-scoped location/status, core event journal and outbox.

**Embedded internal modules (NOT separate services):** Booking Intake; Eligibility & Discovery; Dispatch Offers; Scheduled Quotation; Fleet Operations & Resource Scheduler; Assignment Commit; Trip & Location; Contact Authorisation; Core Audit & Outbox. They have internal interfaces and one database transaction boundary. No direct S2/S1 database access.

**Write authority:** Only S3 accepts booking/assignment commands, transitions booking state, reserves/withdraws vehicles/crew, records authorised milestones and invalidates access for previous assigned parties. The client displays authoritative server state after commands succeed.

**Why fleet readiness belongs here:** The same resource can be edited by a coordinator, nominated for two immediate requests, reserved for a scheduled trip, or marked unavailable. These operations need the same serialisation/overlap protection as final confirmation. Keeping readiness in S2 and reservations in S3 would create avoidable unsafe races.

### S4 — Operations & Audit API

**Owns:** immutable-ingest cross-service audit/read model and event timeline, searchable operational projections, exception queues, security access-audit views, complaints/investigations, reviewer notes and permitted operational reports. Stores each source event ID, origin, correlation, actor/role, server time, outcome, version and ingestion time; projector is replayable and idempotent.

**Read modes:** (a) historical timeline from S4 audit store; (b) searchable current-state **projection** with `asOfUtc`/`lastSync` and lag indication; (c) if an admin needs the *authoritative current booking detail*, request S3's secured read API and clearly label source/freshness. Never display lagging projections as live proof.

**Admin writes:** S4 owns complaint/investigation records. It routes authenticated administrative **commands** to the owning service: S2 for document verification, S1 for role changes, S3 for dispatch controls/policies/revocation. It does not directly change those services' tables or perform clinical overrides. Read access to sensitive details is purpose-scoped and independently audited even if no business state changed.

### W1 — Coordination Worker (Core-owned)

**Owns execution of S3 jobs only:** transactional outbox publishing, durable provider invitation inbox/push attempts, time-limited offer rounds, quotation and selection expiration, retry/backoff, dead-letter handling, expired dispatch search, and status reconciliation. Jobs are idempotent, claim work using durable leases and can be safely restarted. At-least-once execution is expected; handlers deduplicate by stable command/event IDs.

S1/S2 also have durable event publishing, but their publisher code runs under each owning service's existing deployment until throughput warrants separate processes. S4 runs its own event projector in its deployment. Avoid a central worker that can write to every domain database.

## 4. Source-of-truth/data-ownership matrix

| Data / command | Source of truth | Other services may hold | Authoritative write path |
|---|---|---|---|
| OTP, account/session, role membership | S1 | Current authorised claims/scope (short-lived) | S1 API |
| Provider identity, permits, verified vehicle/crew facts | S2 | S3 versioned eligibility gate; S4 read copies | S2 API; critical suspension through S3 block-first protocol |
| Hospital directory and verification labels | S2 | S3 booking-time reference/snapshot | S2 API |
| Operational shifts, current readiness, coverage for dispatch | S3 | S4 projection | S3 API, provider-scoped |
| Vehicle/crew resource hold, active/scheduled assignments | **S3 only** | S4 projections | S3 atomic transaction |
| Booking/need, medical requirements, duty contacts | S3 | S4 minimal authorised projection | S3 API |
| Immediate dispatch offers and quote invitations | S3 | Provider inbox and S4 read model | S3 API/worker |
| Quotation versions, selection, tariff/terms snapshot | S3 | S4 read model; S2 owns approved rate-card master | S3 API with approved tariff version validation |
| Trip milestone/active GPS, current contact visibility | S3 | S4 role-scoped last fix/exception projection | S3 authenticated API |
| Source business event history | Each producing service's append-only journal/outbox | S4 full permitted indexed copy | In origin service transaction; failed access records can be separate |
| Admin search/history/reporting, complaint case | S4 | None required | S4 API/projector |
| Pilot matching thresholds, dispatch deadlines, route policy | S3, edited by privileged admin | S4 projections | S3 audited policy API |
| External cash/UPI payment or actual phone connection | **No platform owner (out of scope)** | None | No related API/table |

**Strong consistency:** within S3 for booking/selection/reservation/readiness transitions; within each origin service's own write + audit/outbox transaction. **Eventual consistency:** S4 search/history projection, S2-to-S3 newly approved candidate information and non-critical analytics. **Never eventual for:** final booking confirmation, active resource conflict check, last-minute eligibility block, role revocation on a privileged command or post-reassignment contact access.

## 5. Cross-service consistency and revocation (critical)

A loose "S2 sends `ProviderSuspended` event; S3 eventually notices" is **not safe**: a suspended vehicle might be assigned during the delay. This architecture requires a synchronous **dispatch gate** inside S3.

**Suspending/revoking a provider, vehicle or crew qualification**
1. Admin/owner submits a privileged change to its owning workflow; authenticate/authorise the actor.
2. **S3 first commits `DispatchEligibility = BLOCKED`** (or `SUSPENDED`), updates eligibility version and rejects all *new* assignment reservations for that resource. This is an idempotent internal command; it locks against competing assignment attempts.
3. S2 then commits the evidence/verification state change and emits its event. If this second step fails, S3 remains safely blocked; the change is shown as **pending reconciliation**, not fully completed. Retry using a durable operation ID.
4. Existing active assignments are not silently deleted. S3 flags them for an explicit safety/operations review and applies the PRD pre-onboard replacement or onboard protected-diversion path where appropriate.
5. Reinstatement is the reverse safety posture: **S2 verifies first**, then S3 may unlock only on current approved evidence, expiry, and operational readiness, using an explicit versioned command. Never auto-unblock simply because an event arrives.
6. If S3 is down, it cannot confirm any new bookings. Suspension must not be claimed as fully enforced until S3 acknowledges it. Any S2 public status may say pending sync; fail closed.

**Expiry without network calls:** S3 stores the effective verification expiry/allowed capability version and checks it against the **server clock in every commit transaction**. Expired credentials fail even if a background event is delayed. A stale or unknown critical eligibility version remains blocked. Newly approved records are invisible to matching until an S3 eligibility gate is created successfully.

**Privilege revocation:** S1 is role-grant authority. S3's high-impact commands use current, revocation-aware rights (e.g., validated short-lived claims + security-sensitive introspection/revocation version). A role revocation blocks new privileged actions, irrespective of old mobile screens. If authorization truth cannot be established, the command fails closed; emergency dialler remains independent.

**Rate card and policy:** S2 owns approved rate-card *master* versions; S3 snapshots the permitted version for a booking/quote and rejects selections invalidated by explicit policy/expiry. Admin changes to dispatch timing/matching belong to S3 and are audited; no S4-owned master copy is authoritative.

This is a **strongly safe block-first/permit-later protocol**, not a claim of globally distributed ACID transactions. Its recovery and partial-completion states must be tested.

## 6. Core booking/assignment transaction design

### 6.1 Core entities and key constraints

- **One transport need → one logical booking**; store distinct `Incident` and `TransportNeed` IDs. `Booking` has version and authenticated creator; duplicate submits use `(creator, operation, idempotency_key)` with stored result.
- **One active quote selection per booking**; quote versions immutable once issued, revised quotes create new versions; version/expiry/consent stored.
- **One invitation per organisation per booking and round**; unique `(booking_id, organisation_id, round)` even for a provider with 100 ambulances.
- **Offer deadlines and quote deadlines** are server-time, and attempts after expiry fail even if push arrived late.
- **Exclusive resource allocation:** `ResourceReservation` represents an ambulance and each required crew member, across immediate and scheduled commitments. The same resource cannot have overlapping committed/held intervals. Unique active booking assignment enforced. Database transactions with row locks/serializable guards or PostgreSQL exclusion constraints (`tstzrange` with GiST) are **candidates** for the DB design. A mere client-side `isAvailable` flag is insufficient.
- **Do not expire an actually ongoing ambulance trip by a timer.** Planned scheduling intervals require buffers and day-of readiness checks. An overrun must block/reconcile conflicting future work; the system cannot promise perfect travel times.
- **One active assignment per booking** but history of withdrawn/replaced assignments is retained. Contact/GPS authorization follows the active assignment generation ID, not only the booking ID.
- **Atomic audit/outbox:** Core state change + source audit event + notification outbox record commit together. External push happens later; its failure never rolls back a valid booking.

### 6.2 Immediate booking sequence

1. Public app locally offers government dialler without any backend dependency. Private flow requires S1-verified session and S3 authorization.
2. S3 validates patient/incident transport need, clinical requirements, pickup and contacts, and creates **one** booking by idempotency key. Return `SUBMITTED` only after commit.
3. S3 filters versioned eligible providers by verified category/crew/equipment, pickup coverage, hours, actual readiness and feasible **road-route ETA** (never universal fixed 15/30 km). Route service failure cannot fabricate an ETA.
4. S3 persists bounded time-limited offers; provider owner/coordinator receives organisation inbox and best-effort push. Unassigned providers see minimal de-identified request information.
5. Provider authorised actor responds and nominates **specific vehicle and crew**, supported by real crew readiness attestation or verified fleet procedure. S3 checks live role/offer, eligibility version/expiry, compatibility, availability and reservations under locking.
6. **In one S3 transaction:** commit the vehicle+crew reservations and `Assignment`, change booking to `CONFIRMED`, mark winning offer, write audit/outbox. Exactly one winning transaction; losers receive stale/lost-race outcomes. Subsequent notifications are effects, not confirmations.
7. Public/Provider/Admin clients refresh authoritative state. Authorised private phone calling and assignment-scoped GPS access begin only on successful confirmation.
8. If offers fail or expire, S3 safely expands eligible candidates under configured bounds. On final no-provider or failed replacement, public UI offers official 112/applicable 108 and honest retry/closure.

### 6.3 Scheduled journeys

Two legitimate P0 routes are kept distinct:
- **Scheduled with approved rate card:** apply the preapproved version/terms and still require **specific future vehicle/crew reservation and final assignment** before any `CONFIRMED` state.
- **Scheduled custom quotation:** S3 creates one booking and bounded organisation-scoped invitation round; every invited organisation gets an inbox item and push attempt. Each provider submits an independent itemised versioned quote or declines. Public compares currently valid quotes and selects one. S3 writes `AWAITING_PROVIDER_CONFIRMATION` and sends a final-confirmation request to the selected provider. Only a valid time-slot resource reservation commits `CONFIRMED`; competing quotes close **after** success. Failed selection returns to still-valid quotes if available; do not auto-award another provider or charge in app.

Scheduled time is stored as UTC instants plus intended local zone/offset and the agreed planned pickup commitment. Verify actual day-of readiness; scheduled reservation does not imply the ambulance is already en route.

### 6.4 Hospital-assisted journey

Creator remains an S1-authenticated Public App account. S3 captures separate pickup hospital directory reference or manual listing, pickup/ward/gate, **primary duty contact**, optional backup, clinician instructions and medically needed category/crew/equipment; receiving-hospital status is a **requester attestation** with source. The selected hospital receives no default platform access. The duty contact can be updated by authorised creator, with new contact version, audit, current assignment-only visibility and notification; no P0 formal hospital-staff takeover. Urgent cases must not be delayed for quotation shopping.

### 6.5 Trip changes, replacement and completion

S3 validates all stages server-side: `CONFIRMED` → `EN_ROUTE_PICKUP` → `AT_PICKUP` → `PATIENT_ONBOARD` → `EN_ROUTE_DESTINATION` → `AT_DESTINATION` → `HANDOVER_COMPLETED` → `COMPLETED`, with allowed exceptions. The PRD's `PROVIDER_CANCELLED` is treated as an **assignment event/reason**, not an independently terminal booking state; a pre-onboard withdrawn assignment may lead to `REPLACEMENT_SEARCH` for the same booking. Past contact/GPS access is revoked and new access opens only after replacement commitment. After onboard, protected `CLINICAL_DIVERSION`/handover applies; no unilateral instant cancellation. GPS cannot complete any clinical milestone.

### 6.6 Concrete concurrency test matrix

| Concurrent/failure situation | Required authoritative result |
|---|---|
| Two providers accept same request | One `CONFIRMED`; other `LOST_RACE` without reservation |
| Same ambulance/crew nominated for two bookings | One reservation; other `RESOURCE_CONFLICT` |
| Admin suspends vehicle while provider confirms | S3 lock/version serialises; either valid commit precedes block and is flagged for safe handling, or block wins and new commit fails |
| Creator cancels while assignment commits | Explicit server order, no duplicated/half-confirmed state |
| Quote expires/revises during selection | Server rejects old version, remains unconfirmed |
| Same request retried after timeout | Returns same booking/acknowledgement |
| Push sent but no device receipt | Inbox stays actionable until server expiry; no fictional acceptance |
| S2 registry or S1 authorization unavailable | Critical new assignment fails closed where current eligibility/role truth cannot be established; existing confirmed trips retain truthful last-known state |
| S4 audit projection offline | Booking can still commit with origin journal+outbox; S4 later catches up and shows lag until reconciled |
| W1 worker restarted mid-notification | Event replay/deduplication; no second invitation, booking or confirmation |
| GPS from old assignment after replacement | Rejected for current view; old team no longer sees new contacts/location |

### 6.7 Pricing authority and consistency (PRD §10.2A, P0)

- **S2 owns** versioned provider-declared, platform-reviewed tariff masters and jurisdiction/service/effective-date-scoped **legally verified** constraint records; do not treat a platform-reviewed tariff as government-approved. No historical COVID-era price is a universal live cap without verified applicability.
- **S3 owns** matching-eligible **per-need** preview calculation and its authoritative booking-specific price disclosure/committed quote snapshot. `PUB-14` receives at most a time-labelled candidate-batch min/max/single **indicative** amount when every current eligible candidate has a complete comparable applicable tariff; otherwise `FARE_PENDING`. Later expansion or provider change invalidates a prior preview. Backend alone evaluates the PRD's full itemised formula; client does not.
- **S3 confirms resources, not prices alone:** a confirmed rate-card agreement or selected quote never confirms ambulance booking until the exclusive crew+vehicle transaction commits. On success expose the winning provider's own applicable itemised price. No new Pricing microservice, payment ledger or platform settlement; S4 holds only source-backed scoped pricing audit/read projections.
- **Performance:** shared pickup→destination route work only as necessary, bounded deduplicated eligible organisations and applicable tariff versions; no N-all-providers route calls, giant price list to apps, or unsafe cached eligibility. The full calculation is specified once in PRD §10.2A, not separately redefined here.


## 7. Admin, past records, live operations and audit — complete design

### 7.1 Distinguish existing data from history

| Admin question | Authoritative location | Serving path |
|---|---|---|
| “Which providers/vehicles are registered and verified?” | S2 current master data | S2 admin API, optionally S4 searchable projection |
| “Which users and roles exist?” | S1 | S1 admin API with purpose-based access |
| “What is this booking's *actual* current state?” | **S3** | S3 restricted status API (not guessed from audit events) |
| “Which vehicle is currently reserved and is GPS fresh?” | **S3** | S3 restricted resource/tracking API |
| “What events happened at 10:05 yesterday?” | Original service journal and **S4** indexed copy | S4 event-history search/timeline |
| “How many bookings failed to find a provider?” | S3 committed booking outcomes | S4 aggregate read model with lag/as-of data |
| “What happened to complaint XYZ?” | S4 | S4 case records and linked audited source events |
| “Did the provider actually receive a push or answer a cellular call?” | Push receipts only when independently confirmed; **call outcome unavailable** | S4 labels evidence limitations |

### 7.2 Event and audit pipeline

Every source service (S1/S2/S3/S4) writes its own **append-only source audit record** with meaningful business operation and outcome. On a successful state change, business record, source audit record and `OutboxEvent` are committed in the same local DB transaction. Failed/rejected commands may be separately recorded as honest failed attempts without pretending a state change succeeded. An outbox publisher delivers events with retry, stable IDs, correlation IDs and per-aggregate versions. S4 projector ingests idempotently, stores the origin record reference/immutability metadata and creates timeline, read/search and report projections.

**Event envelope:** `eventId`, `originService`, `aggregateId`, `aggregateVersion`, `bookingId?`, `incidentId?`, `correlationId`, `actorId`, `actorRole`, `occurredAtUtc` (trusted server), `eventType`, `outcome`, `reasonCode?`, `previousState?`, `newState?`, `classification`, `payloadVersion`, `ingestedAtUtc` in S4. No plaintext OTP, unnecessary patient detail or payment facts. Access to sensitive audit entries itself creates a separate access-audit record.

**Correct ordering:** preserve per-booking/aggregate version in S3, process duplicate deliveries exactly once *logically* using unique source event ID and monotonic version; cross-service arrival order is not assumed. Show `lastSync`, per-source ingestion lag and stale/partial status. Restore/replay from origin journals after downtime. Tamper-evidence, storage protections and retention require security review; an ordinary append-only database table alone is not magically tamper-proof.

### 7.3 Admin controls and strict limits

Admins can perform verification (S2), credential/permission actions (S1), policy and dispatch-eligibility actions (S3), and case decisions (S4) via role-scoped APIs with MFA, reasons and audit. Admin **does not** impersonate a trained dispatcher, assign medically incompatible vehicles, rewrite historical crew handover, infer call connected, or claim outside cash/UPI payment was received. S4 dashboards do not elevate stale GPS to live position.

## 8. Tracking, calling and external dependencies

**GPS:** Provider device sends assignment-scoped location update to S3, including `assignmentId`, coordinate, accuracy, device capture time, server receive time and source; validate current crew/device permissions, assignment generation and reasonableness; reject/restrict stale/out-of-order values. Mobile background location must use platform-permitted native APIs and be field-tested on actual Android devices with battery restrictions. Live UI uses SignalR/WebSockets if connected **plus** REST authoritative refresh/reconciliation on reconnect. No live marker/ETA without sufficiently fresh data. Retain the minimum route history approved by privacy policy. Stop sharing when assignment ends.

**Calls:** Signed-out government help always launches native dialler, with region-aware static fallback and no login. After confirmed assignment, authorise limited phone number retrieval for requester and assigned provider team only; revoke in-app access on cancellation/reassignment/completion. Carrier call connection/content/duration is not platform-observable. A previously exposed phone number cannot be remotely erased from device call logs.

**Maps:** Geocoding/pickup pin and declared coverage use geographic data; actual **road ETA** requires a routing/map adapter, not PostGIS straight-line distance. Load maps on demand; offer the specified list/manual-address fallback under weak connectivity. Avoid repeated route requests for visually moving markers. Follow vendor content retention/caching rules (notably Google Maps restrictions): application-owned reference data and permitted identifiers may be cached under policy, but **Google map tiles, returned place content and routes must not be bulk-stored or treated as unrestricted offline assets**. Recheck route feasibility at commitment. If routing cannot reliably determine feasibility, do not assert a fabricated minute estimate or automatically ignore clinical requirements. Pilot-specific routing, rural coverage and thresholds remain unfinalised.

**Push:** Provider organisation inbox record persists first; push (e.g., FCM/APNs) is best effort. Track created, attempted, service-accepted, device-confirmed where available, read and provider response as different states; do not invent delivered/read signals. Public quote, booking and failure notices follow origin committed state.

**OTP:** SMS challenge with nonce, hash/short expiry and rate limits, audit outcome (never OTP plaintext). No OTP dependency for government dialling. OTP vendor choice remains open.

**Files:** S2 verification evidence and S4 complaint evidence in private object storage with short-lived authorised retrieval, encryption, virus/content checks and retention. Do not put sensitive evidence in push or unauthenticated URLs.

## 8A. Low-data and weak-network architecture — P0 cross-cutting requirement

**Why this is mandatory:** PRD §6.6 and §17 require honest limited-connectivity behaviour and a low-bandwidth mode; Workflow §13–14 require idempotent recovery and freshness-labelled location. This section is an **engineering implementation proposal**, not a change to product policy. It is a property of the existing three apps, S1–S4 and W1, **not an additional microservice or tracker task**. Design for low network use **by default**, including on normal mobile data; weak-network behaviour becomes more conservative automatically. Saving bytes never outranks safe confirmation, required provider notices or tracking truth.

### 8A.1 What uses data, and who controls it

| Traffic | Source / owner | Data-efficient behaviour | Cannot safely eliminate |
|---|---|---|---|
| Mobile startup/navigation | Locally bundled Angular/Ionic UI; S1/S3 API as needed | Package UI icons, fonts (with licences), translations and static explanatory text into signed mobile build; no remote CDN, splash ads, analytics SDK or unnecessary bootstrap calls | Authenticate private routes and refresh active authoritative state when needed |
| Pickup maps and active tracking map | Native maps SDK; Public / Provider app | Lazy-create map only on map screen; use list/text/manual address fallback; reuse map instance, avoid needless camera movement and recreation, no Street View/satellite by default | Render usable map when requested and online; cannot promise predictable third-party map tile bytes |
| Place autocomplete | Vendor adapter or native Places SDK; location-input UI | Delay initial request until useful query length, debounce + cancel superseded requests, local input dedupe, region bias where correct; fetch only required result fields and details **on selection**, manage session token according to vendor billing policy | Manual village/landmark fallback for missing places; no private booking without OTP |
| Provider discovery/road ETA | S3 candidate search / routing adapter | One bounded search progression on server; filtered, paginated candidate DTOs and minimal approximate location; rank eligible candidates and calculate feasible road ETA only for plausible results, with explicit feasibility/freshness constraints | Clinically safe dynamic urban/rural expansion; no fixed radius/false ETA |
| Booking forms, quotes, assignment, cancellation | S1/S3 HTTPS | Small typed DTOs, fields relevant to active step, conditional reference-data fetch, no broad provider directory download, versioned quote/booking snapshots | Server-side version check, idempotency, exclusive assignment and fresh final status |
| Active trip status | S3 live event channel + REST | One scoped live connection **only while viewed and permitted**, tiny versioned change notices, REST delta/snapshot when necessary, no concurrent high-frequency polling | Critical state updates, offline/stale indicator, authoritative reconciliation |
| Driver GPS | Provider native location service to S3 | Compact location fields, lifecycle-aware/adaptive reporting, movement/accuracy filtering and bounded batches on recover | PRD active-trip target approximately **10–30 s when connectivity/device permit** and server-defined stale threshold; no GPS-based handover |
| Push and notifications | W1 + native FCM/APNs | Short identifiers and event/version only, no media or sensitive contact/patient payload; collapse **replaceable status hints** only | Every actionable offer/quote invitation remains durable and independently identifiable; push != acceptance |
| Admin queries/reports | S4 indexed read models | Server-side pagination/filtering, narrow projections, lazy details, aggregate counters and incremental live updates | Authoritative/source-backed reads and privacy-aware audit access |

**PUB-08 combined accident form (UI composition, 10 November 2026):** A single mobile page renders independently tracked `PUB-08-01`, `PUB-08-02`, `PUB-09-01`, `PUB-09-02` and `PUB-10-01` requirements; this creates **no new backend service, data owner or distributed transaction**. Confirmed pickup coordinates from PUB-07 parameterise nearby-hospital discovery; debounce hospital text search, invalidate candidates after pickup change, request route distance only where needed, and offer manual/unknown destination without further navigation. Transmit compact validated per-patient needs and clinical-source declarations at review/submission, never infer a new ALS/BLS requirement from a count edit. A prototype's fake hospital distances must not enter production API responses. Preserve one idempotent booking command per justified patient transport need under the existing incident/duplicate rules.

### 8A.2 Mobile client lifecycle and requests

1. **Offline-ready app shell:** Ship all essential navigation, status language, English/Tamil labels, error/help copy, and 112/applicable 108 dialler actions **inside the installed mobile app**. Neither Google Maps, the backend, OTP nor a downloaded configuration file is required to expose government calling. Calling still needs a functioning mobile phone network and supported dialler.
2. **Startup:** Render local shell first; request only the minimal account/session and active-booking summary needed for the signed-in route. Do not block initial UI on map SDK, complete fleet directory, reports, profile pictures or a sequence of unrelated calls. Do not keep polling while signed out or idle.
3. **Reference data caching:** Version app-owned, non-sensitive reference data and use conditional requests (`ETag` / `If-None-Match` where applicable) with explicit expiry. Keep private patient/phone/assignment data in an encrypted, role-scoped local store only if operationally necessary; short TTL and purge on sign-out, revocation or assignment change. **No blanket caching of Google Maps/Places/Routes output**; obey provider restrictions. A cached prior location is **never** current GPS.
4. **Angular/Ionic implementation:** Lazy-load screens/features, use stable list keys/virtualisation where it helps, unsubscribe destroyed views, dedupe concurrent identical requests, and avoid downloading optional assets. Native map/location implementations must be evaluated on release APKs, not assumed faster merely because they're native.
5. **Connection-awareness:** Check actual API success, last-synchronised time, observed latency and OS connectivity hints. Do not treat network-type labels as proof of throughput or freshness. Degrade to text/list/manual entry if map data is slow; the user can request map when feasible. An optional explicit low-data preference is a UX decision, **not** a new P0 requirement without approval.

### 8A.3 API and transport contract

- All four APIs use **small, purpose-specific response models**; never return full patient/provider/vehicle graphs when a status, ID or summary suffices. Default server-side page limits; keyset pagination for high-volume event history. Avoid images, base64 evidence and repeated metadata inside list endpoints.
- Use HTTPS connection reuse and HTTP/2 where supported; allow carefully chosen `gzip`/Brotli for **appropriately sized and non-secret, compressible JSON** at the reverse proxy. Do not blindly compress secrets alongside attacker-controlled content: evaluate HTTPS compression side-channel risks. Small responses may be cheaper uncompressed. PNG/JPEG/WebP and other already compressed assets do not benefit from repeated compression.
- Distinguish **idempotent retries** of an existing request from new commands. On unknown submission outcome, persist the same idempotency key securely, check the server on reconnect, and never auto-create another booking. Apply exponential backoff with jitter and capped retries to recoverable requests; **never retry expired offers/quotes or replay outdated location as current**.
- For each event-backed resource expose an authoritative **server version / event sequence**. When an authenticated SignalR message arrives, clients apply a tiny `{resourceId, version, eventType}` update or request a scoped snapshot/delta. On a version gap, session resumption or transport loss, obtain authoritative REST state. Client-cache state does not confirm a booking.
- Maintain **one active authorised live transport per relevant mobile session** only where meaningful; don't run SignalR, a REST polling loop and a push-triggered repeated fetch simultaneously. Release subscriptions on screen leave, logout, assignment revocation and inactive state. Background behaviour should favour system push + recovery, not a permanent socket. Server/client SignalR keep-alives and timeouts remain compatible; don't disable health detection just to save bytes.
- Separate notifications from authority: the provider inbox is server-persisted; push may be absent, delayed or collapsed only when semantically replaceable. **Never collapse multiple distinct invitations or silently omit a safety-critical new task.** Push payloads must not contain patient identifiers, duty contact numbers or clinical notes.

### 8A.4 Maps and Google Places: bandwidth, cost, safety

- Native Google Maps is a **candidate**, not an agreed vendor. A native map can still download substantial tiles over mobile data. Load it only for pickup pin, discovery or active-trip map interaction; do not embed map views as invisible background widgets or instantiate a map on each polling refresh. Provider app need not run an on-screen map continuously to upload GPS.
- List-first under slow networks is an accessibility/fallback behaviour, **not removal** of PRD-required map/list discovery. Pickup always supports manual address, village name, landmark and pin when available. No inaccurate map should prevent creating a truthful private request.
- Use Google Places session tokens when applicable to the selected integration/pricing model; vendor documentation also permits a per-request approach for some short address-only journeys. **Do not assume session tokens always minimise charges.** Test request count, place-selection conversion, latency and vendor cost. Limit Places/Routes requested fields; avoid loading photos/reviews/business metadata we do not display.
- Optimise S3 server-side road ETA by searching clinically and operationally eligible candidates first, then routing only plausible candidates/shortlisted results; bound costly route recalculations by **actual changed inputs, freshness and dispatch requirements**. When eligibility/road feasibility changes before final assignment, revalidate regardless of caching or cost. Never use cached ETA as a guarantee or straight-line distance as a substitute.
- Do not design an offline-map-tile downloader or long-term third-party Places cache without explicit vendor permissions/licence review. Place IDs may have different retention rights than names, addresses, coordinates or routing results. Record vendor-specific policies in `API_CONTRACTS.md`/integration decision before coding.

### 8A.5 Provider GPS: efficient **and** truthful

- **Location measurement is not internet transfer.** Native OS location acquisition may operate without data for some fixes, while assisted-location, map rendering and telemetry transmission can consume data and power. The Provider app sends only necessary assignment-scoped fixes to S3 over HTTPS; no separate GPS microservice is required in P0.
- During confirmed active journeys, target the PRD's **approximately 10–30-second reporting** when actual permissions/connectivity allow. Consider distance travelled, accuracy, movement, stage, battery, network and server-configured freshness thresholds to avoid duplicate stationary uploads; these **must not** be applied as arbitrary slowing that makes the vehicle appear live when stale. Server records `capturedAt`, `receivedAt`, `accuracy`, assignment/generation ID and sequence; clients show stale/offline state on missed updates.
- A driver location payload should be compact: assignment token/reference, lat/lon, accuracy, capture time, monotonically increasing sequence and essential diagnostics. **No repeated full booking, patient, route, provider document or phone data in GPS requests.** Filter impossible jumps, low-accuracy fixes, wrong assignments and out-of-order updates server-side.
- On weak network, queue a **small encrypted and TTL-bound** number of fresh fixes if operationally appropriate. On recovery, batch only still-permitted fixes with their original timestamps; **historical uploads must not be presented as a live location**. Purge or securely expire backlogs at assignment end unless explicit approved audit retention permits a narrower record. Keep the current authoritative booking state separate from delayed GPS.
- Android/iOS background tracking depends on OS policy, permissions, foreground-service/notification requirements and battery controls. Never claim uninterrupted 10–30 s updates on all devices. Test lock-screen operation, device manufacturer restrictions, loss of connectivity, process death, assignment transfer and permission withdrawal; give the driver a truthful tracking-health indicator. Driver UI interactions while driving remain prohibited by the established workflow.

### 8A.6 Admin Web and Operations read traffic

- S4 uses indexed booking/event projections and **server-side** time-bounded filters, page sizes and keyed cursors. Do not fetch years of event history into Angular to filter locally; avoid return of full evidence/attachments until an authorised admin opens an individual record.
- Admin live board subscribes only while viewed; send changed status/version/counter events, not repeated full booking lists or continuous GPS traces. Maintain `lastSync`, source lag and stale/partial labels. A reconnect retrieves one compact filtered snapshot, not all history.
- Aggregate reporting queries run against S4 read models, not expensive repeated cross-service joins or unrestricted S3 Core reads. Data retention, masking and privileged-read audit still apply to reports and exports.

### 8A.7 Measurement, proposed budgets and safety gates

**No framework alone guarantees low MB usage:** native SDK tiles, Maps/Places vendors, network conditions, transport overhead, installation/downloads and user journeys vary. Measure actual **on-device cellular bytes** separately from first-party API bytes, map/place/routing traffic, SMS/push and operating-system traffic. Measure API count/response size, startup time, retry rate, battery, stale-GPS rate, booking correctness and provider-offer timeliness on realistic budget Android devices.

| Scenario / P0 acceptance evidence | Initial internal optimisation goal (**proposal**, not a PRD commitment) | Must also pass |
|---|---|---|
| Signed-out cold launch with app already installed | Essential signed-out shell renders offline; no mandatory S1–S4 or map request | Direct 112/applicable 108 native-dialler path, even during backend outage |
| Normal authenticated booking journey | Aim for **≤ 500 KB p95 of first-party compressed app↔API traffic** from entry through server acknowledgement, **excluding map/Places/OTP delivery**; revise after actual benchmarks | No missing clinical fields, idempotency, truthful submitted/not-confirmed states |
| One hour of permitted active driver GPS | Aim for **≤ 1 MB/hour p95 of first-party location-upload traffic** (request/response/transport counted where measurable), excluding map tile traffic; revise against field data | Track freshness and PRD ~10–30 s target when possible; no stale fixes misrepresented |
| Place search | Record requests per completed selection, p95 latency and transferred bytes; set pilot budget after vendor POC rather than invent an API-call limit | Manual address/landmark route works when Places unavailable |
| Active trip requester | Record **total cellular bytes/hour including map SDK** under screen-on/zoom/pan and weak signal; no universal MB cap before device/vendor test | Accurate freshness, valid ETA qualifier, no GPS-inferred milestones |
| Admin booking history and live board | Measure p95 first page bytes, query time, event read model lag and reconnect traffic; define load budgets from seeded test volume | Restricted reads, correctly ordered timelines, lag label and complete authoritative reconciliation |

**Testing matrix:** cold/warm startup; first map open versus revisit; Places typing/selection and abandoned search; list↔map switches; 2G/slow-3G emulation and real weak-4G; packet loss, captive portal, high RTT, offline/reconnect; OTP expiration; submit ACK loss and repeated taps; late quote/push; 1+ hour background tracking with screen locked and device power saving; stationary versus driving; outdated GPS backlog; live-view resume; Admin 100k/1m+ seeded events with appropriate indexes. Record p50/p95 **device cellular bytes** and first-party bytes by journey and compare against controls. **Do not pass a low-data test if it sacrifices any PRD/Workflow safety acceptance test.**

**Implementation ownership / tracker traceability (no new rows):** Public app `PUB-01`, `PUB-07-01/02`, `PUB-15-01/02`, `PUB-16-01`, `PUB-21-01`, `PUB-26`; Provider `PRO-21-01/02`, `PRO-22-01/02`; Admin `ADM-03-01/02`, `ADM-05-01/02`, `ADM-17`; shared Core/worker `PUB-14-02`, `PUB-16-02`, `PRO-10-02`. Design, development and test proof remain separately tracked. Explicit low-data preference UI is **not added** as a new screen/task without user approval.

## 9. Technology recommendations — separate from product requirements

| Layer | Recommended candidate | Validation / caveat |
|---|---|---|
| Public Mobile | Angular + Ionic + Capacitor | **Data-efficient default**: local shell, lazy native map/Places, compact versioned DTOs, list/manual fallback; device QA required |
| Provider Mobile | Angular + Ionic + Capacitor | **Conditional** on real background GPS, permissions, battery/process-death tests and low-cellular-data measurement; switch native stack if POC fails |
| Admin Web | Angular | Independently deployed desktop-first app, MFA and RBAC |
| S1–S4 APIs | **ASP.NET Core / C#** | Independently deployable .NET apps, domain-based API contracts, EF Core |
| W1 worker | **.NET Worker Service** | Core-owned durable jobs with idempotent handlers |
| Core DB | **PostgreSQL + PostGIS** | Preferred; transaction/locking/range constraints support resource reservations; validate cost/ops vs SQL Server |
| S1/S2/S4 databases | PostgreSQL logical databases | Same physical cluster initially, separate credentials/migrations; no cross-db joins |
| ORM | EF Core + Npgsql | Critical locking/overlap constraints need reviewed SQL migrations, not only ORM checks |
| Live updates | SignalR **only while relevant** + secure REST versioned refresh | No concurrent frequent polling; not source of truth; reconnect snapshots, role/group revocation and low-data measurements required |
| Dispatch timeouts/push | Relational outbox + W1; FCM/APNs adapters | No mandatory Kafka/RabbitMQ/Redis at MVP |
| Routing/OTP | Adapter interfaces | Vendor selection via pilot proof/cost/security review |
| Object storage | S3-compatible/managed private store | Encrypted evidence + retention, signed restricted access |
| Edge/hosting | Independently published .NET services + TLS reverse proxy | Native development via `dotnet run`; deploy each API/worker as a separately managed service/process (e.g., Windows Service or systemd as appropriate to the chosen host) |
| Observability | OpenTelemetry-compatible logs/traces/metrics | Correlation across APIs and workers, privacy redaction |

No framework licence fees implies **zero** hosting/OTP/maps/operations costs. Exact vendors, versions and rupee budget are not approved by the PRD; validate before procurement.

## 10. Deployment and data architecture

### 10.1 P0 deployment inventory

**Frontend deployables (3):** `public-mobile`, `provider-mobile`, `admin-web`. Mobile artifacts are distinct apps; Admin Web is a static site with secure API calls.

**Backend deployables (5):** `accounts-api`, `registry-api`, `coordination-api`, `operations-api`, `coordination-worker`. S1/S2/S4 include their own light event-publish/projector background tasks inside their API deployments for pilot; separate those processes if replica/scale conditions require it. Do **not** deploy a new service for each screen, table or outbox handler.

**Infrastructure:** TLS reverse proxy, **one database cluster with four logical databases** (`accounts_db`, `registry_db`, `coordination_db`, `operations_db`) each with least-privilege credentials, private evidence object store, backup/restore pipeline, secrets manager, monitoring, and outbound SMS/push/maps adapters. A production pilot needs resilient hosting and tested recovery; a single low-cost host is not high availability even if it runs multiple services.

**No early infrastructure requirement:** service mesh, Kafka, separate Redis cluster, NoSQL database for every function, Elasticsearch, public broker or 24/7 clinical command centre. Add only after real operating need is demonstrated.

### 10.2 Availability, backup and incident behaviour

- **S1 outage:** new/expired-session private sign-in unavailable; existing authenticated reads may be possible within strictly valid session bounds, but high-risk rights-dependent commands fail closed. Government dialler unaffected.
- **S2 outage:** existing eligible/current S3 resources may continue only if their versioned evidence and revocation/expiry checks remain trustworthy; new approvals/edits unavailable. For safety-critical unknown states, fail closed.
- **S3 outage:** no new private booking confirmations. Clients show unknown/not-sent appropriately and official-help path; confirmed trips may show cached *last-known* permitted data, not fabricated fresh state.
- **S4 outage:** dispatch remains available, origin journals/outboxes buffer audit projection; Admin UI shows unavailable/stale history rather than an empty false-negative record.
- **W1 outage:** no guarantee of push/deadline automation; persisted invitation and state retained. Recovery worker processes overdue deadlines before allowing expired offers, but API commands themselves always check deadlines by server clock.
- **Maps outage:** estimated road ETA unavailable/uncertain; must not downgrade capability or pretend a road-route exists.
- **GPS outage:** stale/last known label, no automatic clinical milestone progression.
- **DB outage:** relevant service becomes unavailable safely; protect confirmed state with durable transactions/restore test and recover through idempotent reconciliation.

Set alerting and measured pilot targets for API health, outbox lag, expired-offer backlog, booking-without-assignment anomaly, duplicate reservation attempts, GPS freshness, admin projector lag, credential expiry, security failures, SMS spend and push attempts. Also instrument privacy-safe client **cellular byte use per critical journey**, first-party response bytes, maps/Places vendor call volume and cost, mobile retry storms, 1-hour location upload volume and live-view reconnect load; enforce server-side quotas/abuse protection without suppressing authorised emergency help. Product PRD performance values are **planning targets**, not emergency-response service guarantees.

### 10.3 Security and privacy boundaries

MFA for admin, mobile OTP for private booking, TLS, secrets rotation, least-privilege scopes, server-side object-level authorisation, tenant/organisation isolation and service-to-service credentials. Encrypt high-risk phone/patient/location/evidence fields, minimise event payloads, redact logs and push notifications, and explicitly audit privileged reads. Retention/deletion policy, India DPDP applicability/commencement and medical-transport compliance need qualified legal and operational validation before public pilot.

## 11. API contracts: defined ownership (routes illustrative)

**S1**: `/v1/auth/otp/challenges`, `/v1/auth/otp/verify`, `/v1/sessions`, `/v1/me`, `/v1/org-memberships`, `/v1/admin/roles`.

**S2**: `/v1/providers`, `/v1/providers/{id}/vehicles`, `/v1/providers/{id}/crew`, `/v1/verification/cases`, `/v1/hospitals`, `/v1/rate-cards`.

**S3**: `/v1/bookings`, `/v1/bookings/{id}/offers`, `/v1/bookings/{id}/quotation-invitations`, `/v1/bookings/{id}/quotes`, `/v1/bookings/{id}/selection`, `/v1/assignments/confirm`, `/v1/resources/readiness`, `/v1/trips/{id}/milestones`, `/v1/assignments/{id}/locations`, `/v1/booking-contacts`, `/v1/dispatch-eligibility/block`, `/v1/dispatch-policy`.

**S4**: `/v1/operations/summary`, `/v1/operations/bookings`, `/v1/audit/events`, `/v1/audit/bookings/{id}`, `/v1/complaints`, `/v1/reports`.

Routes are **contracts to refine** in `API_CONTRACTS.md`; do not imply they already exist. Commands are idempotent when necessary, require explicit actor/scope, expected version for mutable resources, server-side deadline checks and problem-specific conflict codes. Admin's API does not become a generic unrestricted database gateway.

## 12. Code/repository organisation and ownership

**One source repository (recommended at MVP)** with independently deployable services is simpler than multiple repositories with duplicative CI/security contracts. Monorepo does **not** mean monolith.

```text
ambulance-network/
  apps/
    public-mobile/              # Angular/Ionic/Capacitor
    provider-mobile/            # Angular/Ionic/Capacitor
    admin-web/                  # Angular
  backend/
    accounts-api/               # S1
    registry-api/               # S2
    coordination-api/           # S3, with internally separated domains
    operations-api/             # S4
    coordination-worker/        # W1, Core-owned
    shared-contracts/           # versioned API/event contracts ONLY
  infrastructure/
    local/                      # native Windows/PowerShell setup and test helpers
    database/                   # PostgreSQL/PostGIS preflight and setup instructions
    migrations/                 # each service's private DB migration tooling
    deployment/                 # staging / production manifests
    monitoring/                 # metrics, alerts, trace configuration
  tests/
    contracts/
    domain-concurrency/
    integration/
    e2e-cross-app/
    security-and-privacy/
    mobile-gps-field/
  docs/
    PRD.md
    Workflow.md
    UI_UX_Screen_Specification.md
    PROJECT_STATUS.md
    SYSTEM_ARCHITECTURE.md
    DATABASE_DESIGN.md
    API_CONTRACTS.md
    TECHNICAL_IMPLEMENTATION_PLAN.md
```

Sharing DTO/event schemas is allowed; sharing EF Core entities, DB contexts or domain business logic **across services** is not. CI runs domain tests and contract checks before independently deploying. Keep adapters behind interfaces and use staging with synthetic patients/trips.

## 13. Traceability to existing 107-task tracker

| Domain owner | Representative P0 tasks (not exhaustive) |
|---|---|
| S1 Accounts | `PUB-04-01`, `PUB-04-02`, `PUB-04-03`, `PRO-01-01`, `PRO-01-02`, `PRO-19`, `ADM-01`, `ADM-16` |
| S2 Registry | `PRO-02-01`, `PRO-02-02`, `PRO-03`, `PRO-04-01`, `PRO-04-02`, `PRO-05-01`, `PRO-07`, `ADM-06-01`, `ADM-06-02`, `ADM-07-01`, `ADM-15` |
| S3 Booking/Dispatch/Eligibility | `PUB-08-02`, `PUB-09-02`, `PUB-14-02`, `PUB-15-02`, `PUB-16-02`, `PUB-17-02`, `PUB-18-02`, `PUB-20`, `PUB-21-01`, `PUB-24`, `PRO-05-02`, `PRO-06-02`, `PRO-10-01`, `PRO-10-02`, `PRO-11-01`, `PRO-11-02`, `PRO-12`, `PRO-15-01`, `PRO-15-02`, `PRO-22-01`, `PRO-22-02`, `ADM-08-01`, `ADM-08-02` |
| W1 Core job execution | `PRO-21-02`, `PUB-17-02`, `PUB-16-02`, `ADM-13-01`, `ADM-13-02` (shared logic has one tracker owner; others consume) |
| S4 Ops/Audit | `ADM-02`, `ADM-03-01`, `ADM-03-02`, `ADM-04`, `ADM-05-01`, `ADM-05-02`, `ADM-10-01`, `ADM-10-02`, `ADM-11`, `ADM-14-01`, `ADM-14-02`, `ADM-17` |
| Shared role-scoped UI use | `PUB-02`, `PUB-03`, `PUB-22-01`, `PRO-14-02` — no new service implied by a screen |

The **107 tasks and three six-column grids remain unchanged**. The mapping describes technical ownership, not new task IDs or proof of completion. An admin feature can read one service while the command it issues is owned by another; this is intentional.

## 14. Why the alternatives were rejected for P0

| Alternative | Reason not chosen as P0 default |
|---|---|
| One flat monolith for every function | Easy initial code paths but poor independent deployment boundaries if every role/team grows together; unnecessary coupling to admin/report traffic. The **original modular-monolith option remains a viable simpler fallback** if budget or operational capacity proves insufficient. |
| 12–20 microservices based on every screen or module | Too many deployments, duplicated data, distributed coordination and failure modes for a small pilot. |
| Separate Booking API and Assignment API with independent databases | Requires a distributed transaction/saga for the core safety invariant; provider acceptance could half-confirm. Reject. |
| Fleet Registry owns both equipment evidence and current resource reservations | Creates cross-service race with Booking. Keep master evidence in S2 and *live assignment eligibility/reservation* in S3. |
| Separate Payment service | Product explicitly excludes platform payment management in P0. |
| Admin directly reads all service databases | Breaks domain ownership, risks patient-data exposure and hidden coupling; use authorised APIs/projections. |
| Audit only in Admin service after an API call | Failed Admin delivery would lose source evidence; originating service must persist truth first. |
| Kafka/Redis required from day one | No quantified initial need; higher operational burden than justified. |

## 15. Implementation sequence and validation gates

1. **Architecture sign-off:** accept/refine the four API owners, W1, S3 transactional boundary, S2→S3 block-first protocol and S4 read model. Review deployment capacity and background-GPS feasibility.
2. **`DATABASE_DESIGN.md`:** define per-service schemas, core uniqueness/range-exclusion/locking/isolation, eligibility version/expiry gates, idempotency, event journals/outboxes and S4 projection indexes. Run real concurrent transactions against chosen database.
3. **`API_CONTRACTS.md`:** define request/response schemas, roles/scopes, issuer/audience, command idempotency, versions, provider status change handshake, quote/offer deadlines, resource conflicts and event envelopes.
4. **Infrastructure and low-data proof of concept:** OTP-auth flow, provider approval → S3 eligibility, two concurrent competing assignments, quote-selection final confirmation, push-loss/retry, S4 projector replay, rural routing and driver background GPS on real devices. Capture first-party and total cellular bytes, map/Places traffic, cold-start and weak-network performance; confirm the §8A safety gates before selecting the mobile stack/vendor.
5. **`TECHNICAL_IMPLEMENTATION_PLAN.md`:** set local dev environment, deployment costs, migration order, observability, backup/restore, threat model and CI/CD. Use the unchanged 107 task IDs.
6. **Controlled pilot only after PRD go-live gates:** verified provider coverage and clinical requirements, legal/privacy review, provider training, no-provider government help, role/assignment privacy, real device GPS, operational incident ownership and recovery drills.

## 16. Explicit open decisions — not product-policy gaps to fill silently

These are **implementation/pilot settings** requiring product, providers, field/clinical advisers or security validation: pilot operating regions/hours and real provider supply; ambulance categories/credential rules and permitted categories/roles; dynamic matching/road ETA/routing vendors and bounds; immediate-offer batch/deadline; scheduled invitation batch/quote validity and final confirmation deadline; reliable background-GPS frequency/freshness and mobile OS proof; actual total handset mobile-data consumption, Maps/Places vendor policy/usage, low-bandwidth pilot budgets; tariff/cancellation compliance; emergency number applicability; OTP vendor/pricing/abuse limits; hosting/budget/HA and RTO/RPO; data retention, encryption key ownership, DPDP applicability and incident response; provider suspension handling for currently onboard patient. Do not invent a universal radius or response guarantee.

## 17. Change and approval record

| Item | Status |
|---|---|
| Product scope/operating policy in the four sources | Existing source baseline; unchanged |
| Four deployable domain APIs, one Core worker and S3 dispatch eligibility gate | **Proposed v2/v2.1 engineering decision — requires user review/sign-off** |
| Low-data-by-default client/API/Maps/GPS/notification design (§8A) | **Added in v2.1 — implementation recommendation, targets require device/vendor measurement and user review** |
| PostgreSQL/PostGIS vs SQL Server, exact maps/OTP/hosting vendors | Candidate selection pending validation |
| Background location technology on real driver Android devices | Proof of concept pending |
| `PROJECT_STATUS.md` | **Not modified**; no new implementation, testing or review completions claimed |

### Supporting engineering references (non-authoritative for product policy)

- Microsoft Azure Architecture Center, Microservices Architecture Style: https://learn.microsoft.com/en-us/azure/architecture/microservices/
- Microsoft Azure Architecture Center, Data Considerations for Microservices: https://learn.microsoft.com/en-us/azure/architecture/microservices/design/data-considerations
- Microsoft Azure Architecture Center, Transactional Outbox Pattern: https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos
- PostgreSQL documentation, range exclusion constraints: https://www.postgresql.org/docs/current/rangetypes.html
- PostGIS reference, `ST_DWithin`: https://www.postgis.net/docs/ST_DWithin.html
- Android, Optimize Network Access: https://developer.android.com/develop/connectivity/network-ops/network-access-optimization
- Android, Optimize Location Use for Battery Life: https://developer.android.com/develop/sensors-and-location/location/battery/optimize
- Google Places Autocomplete (New): https://developers.google.com/maps/documentation/places/web-service/place-autocomplete
- Google Maps Platform caching restrictions: https://developers.google.com/maps/faq
- ASP.NET Core Response Compression: https://learn.microsoft.com/en-us/aspnet/core/performance/response-compression
- ASP.NET Core SignalR Configuration: https://learn.microsoft.com/en-us/aspnet/core/signalr/configuration
- FCM, Collapsible vs Non-Collapsible Messages: https://firebase.google.com/docs/cloud-messaging/customize-messages/collapsible-message-types

**End of consolidated v2.1 low-data architecture proposal.**
