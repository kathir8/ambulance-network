# Ambulance Network — Database Design (P0/MVP)

> **Native-database revision (11 November 2026):** Local development and integration tests use installed PostgreSQL/PostGIS with separate least-privilege application databases and isolated disposable test databases; no virtualized database runner is assumed. Existing unrelated databases are not modified.

> **Pricing-policy sync (11 November 2026):** Aligned with `PRD.md` §10.2A, including itemised fare calculation, PUB-14 pre-assignment price states and provider-version/legal-scope validation. The calculation is specified by the PRD; regulatory applicability and engineering sign-offs remain pending.

> **Version:** 1.0 — engineering design proposal, 10 November 2026  
> **Status:** **For technical/product review; not approved, implemented or performance-tested.**  
> **Based on the current Project Sources:** `PRD.md` (10 Nov PUB-08 revision), `Workflow.md`, `UI_UX_Screen_Specification.md`, `PROJECT_STATUS.md` (107 tasks, 5 PUB-08 design tasks in progress), and `SYSTEM_ARCHITECTURE.md` v2.1 (low-data requirements).  
> **Scope:** India-first P0 only: Public Mobile App, Provider Mobile App, Admin Web.  
> **Proposed technology:** PostgreSQL + PostGIS; EF Core + Npgsql/NetTopologySuite for .NET access. The engine/version/hosting choice still requires sign-off and proof of concept.  
> **Priority order:** **clinical safety and truthful assignment → transactional integrity/security → performance and low data use → operability and cost**. A zero-lag guarantee is not technically credible; use measurable p95/p99 targets and real-device tests.

## 0. Decision summary — read this first

1. **Keep the approved architecture boundaries unchanged:** S1 Accounts DB, S2 Registry DB, S3 Coordination DB, S4 Operations DB, provisioned as four logically separate PostgreSQL databases on one cluster initially, with separate users/migrations and **no cross-database joins or foreign keys**. W1 uses S3's DB only. Four business APIs and W1 remain unchanged.
2. **Never distribute a final booking transaction:** S3 owns eligibility permission, current readiness, scheduled reservations, immediate resource claims, booking state, assignment, source audit and outbox. These commit atomically in one S3 database transaction.
3. **Use relational tables for truth and narrow read models for speed.** Do not use OpenSearch, Redis, Kafka, a second GPS database, or a materialized view as mandatory MVP dependencies.
4. **Do not make 107 tasks into 107 tables or UI pages.** Database entities follow business ownership, not UI frame count. One combined `PUB-08` form supplies one incident with potentially multiple distinct transport needs/bookings.
5. **No blind caching of sensitive/authoritative state.** Safe local reference caching and server-side read projections may reduce bytes; every final commitment rechecks live authorisation, capability, expiry and resource conflicts.
6. **APK size is outside database control.** This document mandates compact endpoints and on-demand map/asset loading but places APK/AAB budget, lazy feature loading and release-build measurement into mobile implementation and `TECHNICAL_IMPLEMENTATION_PLAN.md`.
7. **PostgreSQL's relational integrity is the first performance tool.** Selective B-tree/GiST indexes, small projections, keyset paging, deliberate transaction scopes and load-test-guided tuning beat universal stored procedures and premature partitioning.

## 1. Authority, invariants and terminology

| Source | Database requirements derived from it |
|---|---|
| PRD §6–9, §16–17 | OTP-only private bookings; separately known patient needs; prescribed capability is a floor; source-backed states; no money ledger; privacy; provisional API p95 below 2 seconds excluding external services |
| Workflow §§2–3, 6–16 | Booking ≠ offer ≠ quote ≠ assignment; one booking per transport need; per-organisation invitation/round; final acceptance transactional; manually attested handover; same-booking pre-onboard replacement |
| UI/UX §4.3A | `PUB-08` combines UI tasks `PUB-08-01`, `PUB-08-02`, `PUB-09-01`, `PUB-09-02`, `PUB-10-01` only at presentation layer; pickup from PUB-07; manual/unknown destination supported |
| Status tracker | Exact 107 task IDs and independent design/development/testing/review status are preserved, without changing any rows in this document |
| Architecture v2.1 §§3–8A | S1/S2/S3/S4 boundaries; block-first eligibility; source audit/outbox; S4 eventually consistent views; low mobile-data defaults, up to 500 KB p95 first-party booking journey and up to 1 MB/hour p95 first-party GPS upload as **initial internal proposals** |

**Always true:** official 112 and locally applicable 108 calls require no database, API, login or OTP; an offer/quotation/selection is never a confirmed ambulance; no assignment without verified capability, crew and exclusive commitment; uncertain clinical needs are not guessed; no off-platform payment or actual phone-call outcome is recorded as a platform fact; GPS never completes clinical handover.

**Canonical identity:** `Incident` groups a real-world event; `TransportNeed` describes one separately attributable patient transport requirement; **one** `Booking` belongs to each need, and may have successive historical assignments but at most one active assignment. The UI's ALS/BLS quantities are *declarations/potential requirements*, not a database assertion that a corresponding number of ambulances has been assigned.

**Clarification:** S3 uses the Workflow's normalised booking states. `PROVIDER_CANCELLED` is an assignment outcome/reason; the booking moves to `REPLACEMENT_SEARCH` when appropriate, not a terminal `PROVIDER_CANCELLED` booking state.

## 2. Four independent databases and conventions

| Service database | Owner / permission boundary | Representative schemas | Not permitted |
|---|---|---|---|
| `accounts_db` | S1 Accounts API | `identity`, `audit`, `reliability` | Access to S2/S3/S4 physical tables |
| `registry_db` | S2 Provider & Directory API | `registry`, `verification`, `audit`, `reliability` | Reserving vehicles or editing booking state |
| `coordination_db` | S3 Core API + constrained W1 | `booking`, `dispatch`, `fleet_ops`, `tracking`, `reliability`, `audit` | General admin complaints, OTP, provider document source of truth |
| `operations_db` | S4 Operations API/projector | `ops`, `casework`, `audit`, `reliability` | Confirming a booking, modifying a resource reservation |

**DB identities and ownership:** dedicated database role per API, distinct migration role, SSL/TLS in transit, restrictive grants, no shared superuser for runtime, no cross-service direct SQL. A monorepo may share *event/API contracts*, never EF entity models or `DbContext` classes across services. IDs received from another service are **external references** and are checked through authorised service contracts; no cross-service FK exists. Projected names/verification statuses carry origin and version.

**Conventions (proposed):** `snake_case` tables/columns; `id uuid` (UUIDv7/ordered UUID *candidate*, benchmark provider support; UUIDv4 acceptable) for externally referenced records; `bigint` or identity sequence for very high-volume append-only location/event rows where appropriate; explicit `..._id` foreign keys within the same database; `created_at_utc timestamptz`, `updated_at_utc`, `version bigint NOT NULL`, indexed status codes as constrained `text`/smallint mapping with controlled migrations. All instants UTC. Scheduled requests additionally store the user's intended IANA zone, local civil date/time and/or explicit offset for display and DST correctness. Use `numeric(12,2)` + ISO currency code for **fares only**, never binary floating-point currency.

**Location model:** WGS84 geographic points `geography(Point,4326)` for distances in metres; polygons/coverage may use validated `geometry(MultiPolygon,4326)` with GiST index. Latitude/longitude order when constructing a point is **longitude, latitude**. Geographic proximity is a candidate filter, never a substitute for road ETA or verified medical suitability.

**Data classification:** P0 = public static directory, P1 = provider operational, P2 = personal contacts, P3 = sensitive patient/clinical/location/evidence. These are **engineering labels**, not a legally approved statutory classification. Store only data strictly required by workflow and retention policy. Never store OTP plaintext, card/UPI credentials, platform payment states, actual phone-call results or unnecessary diagnostic details.

## 3. Logical entity/relationship map

```mermaid
flowchart TB
  U[S1 User] -->|external user ID| B[S3 Booking]
  PO[S2 Provider Organisation] -->|approved/versioned evidence| EL[S3 Dispatch Eligibility Gate]
  V[S2 Vehicle Master] -->|external ID + capability version| EL
  CR[S2 Crew Master/Credentials] -->|external ID + expiry| EL
  I[S3 Incident] --> N[S3 Transport Need]
  N --> B
  B --> OF[S3 Dispatch Offer]
  B --> QI[S3 Quote Invitation]
  QI --> QR[S3 Quote Revision and Items]
  QR --> QS[S3 Quote Selection]
  B --> AS[S3 Assignment]
  AS --> RL[S3 Resource Claims/Reservations]
  AS --> GPS[S3 GPS Latest + Restricted History]
  AS --> TM[S3 Trip Milestones]
  B --> EV[S3 Source Journal + Outbox]
  EV -.->|idempotent projection| AU[S4 Audit Search/Timeline]
  U -.-> AU
  PO -.-> AU
```

Arrows from S1/S2 to S3 are **logical references and published validation facts, not database FKs**. The diagram omits ancillary records such as consent/contact versions, policy, inbox attempts, complaint cases and rate-card snapshots for readability.

## 4. S1 `accounts_db` — identity, authentication, membership

| Table | Required keys and fields | Invariants / indexes |
|---|---|---|
| `identity.users` | `id`, `phone_ciphertext`, `phone_lookup_hmac`, `phone_last4`, `phone_verified_at`, `locale`, `state`, `version`, timestamps | Unique `phone_lookup_hmac` for active verified identities; normalise country code/E.164 before keyed HMAC; no public phone list |
| `identity.otp_challenges` | `id`, `user_id?`, `phone_lookup_hmac`, `otp_verifier`, `purpose`, `expires_at`, `attempt_count`, `resend_after`, `consumed_at?`, `state` | Narrow active challenge index; short retention; low-entropy OTP **never plain or simply unsalted SHA-256**; use keyed MAC or suitable secure server verifier and strict throttling |
| `identity.auth_sessions` | `id`, `user_id`, `refresh_token_hash`, `device_id?`, `expires_at`, `revoked_at?`, `auth_epoch`, `last_seen_at` | Indexed active user sessions; rotate refresh tokens; secure revocation, limit device data |
| `identity.organisation_grants` | `id`, `user_id`, `external_org_id`, `org_kind`, `role`, `delegated_scope`, `state`, `grant_version`, `granted_by`, `revoked_at?` | Role assignment requires authorised owner/admin; external org reference verified through S2; partial indexes for active grants; unique relevant active membership according to explicit policy |
| `identity.admin_mfa` | `user_id`, `method`, `verifier_ref`, `enabled_at`, `recovery_policy_ref` | MFA mandatory for privileged Admin role; store only protected verifier references, never plaintext secrets |
| `audit.source_events`, `reliability.outbox_events` | Own committed auth/grant events, actor, correlation, outbox state | Same local transaction for successful state change; no OTP contents, no unlimited raw login payload |

**Registration vs provider records:** A provider owns one S2 organisation master ID but S1 controls who may act for it. An S1 role grant does not prove that a vehicle is verified. S3 must check current **revocation-aware** permission for safety-critical commands; cached mobile role claims alone are insufficient.

**Lookup security:** `phone_lookup_hmac` is computed with a secret held outside the database, versioned for key rotation. Encrypt phone numbers at rest using application/managed key protection; avoid putting decrypted contact values in broad query indexes, event payloads or error logs.

## 5. S2 `registry_db` — independent provider and hospital master data

| Table | Key fields | Index / validation |
|---|---|---|
| `registry.provider_organisations` | `id`, legal name, public display name, owner reference, base location, verification status/version, operating state | Status + created filters; owner is S1 external ID; no direct permission inference |
| `registry.provider_documents` | `id`, `org_id`, `document_type`, encrypted object key, hash, issue/expiry dates, status, reviewer metadata | FK to provider; restrictive retrieval; no binary PDFs/images in ordinary DB rows |
| `registry.vehicles` | `id`, `org_id`, registration identifier (protected/normalised), documented category, declared capacity, operating base point, master version, state | Unique normalised registration identifier as applicable; `(org_id, state)` index; not a live availability flag |
| `registry.vehicle_capabilities` | `vehicle_id`, `capability_code`, `verification_state`, effective/expiry, evidence reference, version | Composite key by `(vehicle_id, capability_code, applicable_version)`; no self-declared unverified ALS eligibility |
| `registry.vehicle_documents` | `vehicle_id`, type, protected object reference, issuer/expiry, verification status | Expiry review index; document access audited |
| `registry.crew_profiles` | `id`, `org_id`, external S1 identity ID if linked, declared profession/role, status | Organisational scope; credential validation remains separate from live roster |
| `registry.crew_credentials` | `crew_id`, qualification code, evidence ref, verified status/version, expires_at | Index expiries/review; validated for category/role eligibility |
| `registry.service_coverage_master` | `id`, `org_id`, permitted pickup area geometry, capability category, declared effective dates, version | GiST coverage index; validate polygon, empty area, SRID; version events to S3 |
| `registry.rate_card_headers` / `registry.rate_card_versions` / `registry.rate_card_items` | organisation, category/region, currency, effective window, immutable approved revision, itemised allowed rates | One approved relevant effective version at a time per policy; no platform payment collection |
| `registry.hospital_directory` | `id`, name, location/address, source, directory verification state, reviewer/verified_at, version | Text search key + geographic index; a verified **listing is not verified hospital staff** |
| `verification.cases` / `verification.decisions` | case entity, evidence refs, reviewer, reason, decision timestamp, previous/new status | Decision history and reason required; update S3 dispatch block **first** for revocations |
| `audit.source_events` / `reliability.outbox_events` | verification and master-data changes | Origin audit + outbox, with stable event/version IDs |

**A master record being registered is not a bookable ambulance.** S2 emits approved capability/evidence facts; S3 builds an eligibility gate only after validating them. Renewed credentials can permit future dispatch only after explicit controlled unlock, not after merely inserting a new file.

**Hospital nearby:** S2 directory can supply genuine nearby named facilities, using the **confirmed PUB-07 pickup** coordinate transmitted to the restricted lookup API. Location suggestions may additionally rely on a selected external Places vendor. A nearby directory result must never be presented as proof of bed availability, specialty suitability, willingness to receive or independently verified acceptance. Road distance must come from an authorised routing source; PostGIS metres are geographic proximity only.

### 5.1 Pricing master and legal-scope schema refinement (PRD §10.2A)

| Proposed S2 registry entity | Minimum data and invariants |
|---|---|
| `registry.rate_card_headers` | `org_id`, tariff service/category, version lineage and geographic applicability; one price basis per valid matching scope; multiple vehicles may legitimately use one approved tariff |
| `registry.rate_card_versions` | immutable revision, `state` (draft/review/approved/superseded), reviewer, source operator acceptance, `valid_from/to`, currency, `pricing_mode` (`BASE_SLAB`, `FLAT`, `CUSTOM_QUOTE_REQUIRED`), distance basis (`PATIENT_ONE_WAY`/reviewed lawful alternative), included distance metres, base/flat amount, inclusion flags, legal rule refs and hash; overlap and precedence policy must reject ambiguous simultaneous live cards |
| `registry.rate_card_distance_slabs` | `version_id`, `lower_m`, `upper_m?`, `rate_per_km decimal`, ordinal; no overlap/gaps in applicable post-included ranges, no negative rates; base allowance not rebilled |
| `registry.rate_card_items` | code, amount/basis, included-in-base flag, permission/conditions, category or capability requirements, known-versus-variable charge classification, no duplicate oxygen/crew fee |
| `registry.regulatory_tariff_rules` | issuing authority, verified official source URI and identifier, jurisdiction/geographic/service scope, applicable journey/category, legal-effective period, review state, bundled service inclusions, optional total/basis cap or prohibited extras, reviewer/evidence timestamps; **no historic order considered universally current without review** |
| `verification.pricing_reviews` | operator-authenticated submitted revision, legal scope checks, review outcome/reason/actor/time, immutable audit and outbox event; legal uncertainty prevents an asserted compliant approved tariff |

Use version+scope identifiers instead of copying 1,000 tariff rows into each booking. S3 receives **bounded, versioned, internally authorised pricing facts** from S2 and must fail closed on unverified compliance claims; it does not read S2 DB or allow an out-of-date candidate price to determine a final accepted quote. No generic PII, payment state, deposit or financial ledger tables. Regulator applicability and tax treatment still require specialist review.


## 6. S3 `coordination_db` — authoritative operations

### 6.1 Core patient, request and booking tables

| Table | Primary fields | Integrity / relationship |
|---|---|---|
| `booking.incidents` | `id`, `creator_user_id` (S1 external), incident kind, `created_at_utc`, coarse context/reference | One real-world accident can group many patient needs; permission controlled |
| `booking.transport_needs` | `id`, `incident_id`, `ordinal`, short observed situation, category requirement state, clinician-source indicator, minimal patient reference, `version` | Unique `(incident_id, ordinal)`; one need = one logically distinct person; no mandatory patient name for witness |
| `booking.need_requirements` | `id`, `need_id`, `capability_code`, `requirement_kind` (category/equipment/crew), `source` (clinician/observed/unsure), prescribed minimum flag, source note/reference where necessary | Do not auto-classify from patient count; immutable clinical floor history on changes; explicit unknown supported |
| `booking.bookings` | `id`, `transport_need_id`, `creator_user_id`, `journey_mode`, `status`, `state_version`, `pickup_geog`, `pickup_text`, `pickup_confirmed_at`, destination kind/known point, scheduled UTC/local zone, fare display reference, active assignment ID?; timestamps | `UNIQUE(transport_need_id)`; authoritative `status` transition guards; S1 external creator ref; destination optional in urgent mode, required/exceptional in planned mode |
| `booking.booking_contacts` | `id`, `booking_id`, `kind` (creator/duty_primary/duty_backup), phone cipher, source/consent flag, `version`, `valid_from`, `valid_to?`, actor | Scoped disclosure after committed assignment; avoid relying on mutable hospital directory defaults |
| `booking.contact_changes` | `booking_id`, prior/new contact version IDs, actor, reason, created_at, outbox ref | Immutable history; only authenticated creator can edit permitted duty contact in P0; no ownership transfer |
| `booking.receiving_hospital_attestations` | `booking_id`, `status` (self-reported Confirmed/Pending/Unknown), declared source, actor, method/reference, event time, destination ref | Explicit **staff/user-reported** and never internally verified by default |
| `booking.cancellation_events` | `booking_id`, `assignment_id?`, actor, stage, reason, time, result | Stage-aware; cancellation after patient onboard prohibited as immediate booking closure |
| `booking.idempotency_results` | `creator_user_id`, operation, `idempotency_key`, request fingerprint HMAC/hash, result ID/status, expiry/retention | Unique `(creator_user_id, operation, idempotency_key)`; retry with same key + different payload → conflict, not a second booking |

**Multi-patient creation:** validate the entire submitted incident and patient array. Atomically insert one incident, `N` distinct transport needs and **one booking per need** in a single S3 transaction, with a parent command key and stable per-need ordinal; return one result list with independent booking IDs/statuses. Retries reuse the same parent result and do not duplicate any booking. Client drafts and counts alone are not submitted bookings. If a patient count drops, require a deliberate data-discard confirmation in the UI; never silently overwrite an existing submitted patient booking.

**Drafts:** keeping an unsent form *locally* is allowed; server `DRAFT` is optional and must have no dispatch offers. Do not store every keystroke or create a server booking when a user merely edits a field.

### 6.2 Provider dispatch eligibility and live resource state (S3 owns)

| Table | Primary fields | Integrity |
|---|---|---|
| `fleet_ops.eligibility_gates` | `resource_kind`, `resource_id` (external S2), `org_id`, approved evidence version/hash, expiry, verified category/equipment/crew constraints, `gate_state`, `blocked_at?`, `version`, source event ID | **Unique** `(resource_kind, resource_id)`; unknown/stale/expired = not assignable; lock gate row in confirm transaction |
| `fleet_ops.coverage_windows` | `org_id`, S2-approved service coverage/version, `geometry`, `category`, local operating hours, valid time window, enabled state | GiST spatial index; versioned S2 facts, S3 authoritatively chooses current operational coverage |
| `fleet_ops.crew_shifts` | `crew_id` (S2 external), `org_id`, `vehicle_id?`, shift interval, availability/source, `version` | Same Core DB; only qualified current crew can be nominated; shift conflicts must be checked |
| `fleet_ops.resource_readiness` | `resource_kind`, `resource_id`, operational status, readiness attestation ID/version, last verified time, reason, version | Unique resource key; no client-side `isAvailable` shortcut; post-trip readiness explicitly required |
| `fleet_ops.readiness_attestations` | `id`, resource ID, category/equipment/crew check summary, authorised attester, attestation source, valid-until, timestamp | Bounded attestation validity, not infinite; no interaction required from driving user |
| `fleet_ops.resource_commitments` | `id`, `assignment_id`, `resource_key`, `service_window tstzrange`, `state` (`HELD`/`COMMITTED`/`RELEASED`), `created_at` | GiST **exclusion constraint** on `resource_key` and overlapping non-released window; future reservations safeguarded |
| `fleet_ops.live_resource_claims` | `resource_key`, `assignment_id`, `claimed_at` | **Primary key (`resource_key`)** ensures no resource is simultaneously active for two assignments; released only through audited lifecycle transition |

**Critical distinction:** future *time intervals* and a resource currently **in use** are different problems. Future scheduled allocations use exclusion-protected time windows. Live assignment/actual trip occupancy uses the unique current-claim record plus a resource-state lock. Neither relies solely on `IsAvailable`. For an immediate confirmed assignment, acquire live claims in the same transaction as confirmation; for a scheduled booking, commit future windows now and revalidate/claim live usage at permitted day-of pickup readiness/departure. All resources are sorted into deterministic lock order to reduce deadlocks.

**Overruns are not automatically freed:** a vehicle still carrying a patient must retain its live claim even after its estimated end time. An overrun conflicting with a later scheduled reservation creates an at-risk operational exception and requires explicit handling/replacement; it does **not** auto-end the existing trip or silently satisfy the future assignment. This is an unavoidable planning risk, not a database bug; define a pilot scheduling buffer policy after field validation.

**Master vs operational data:** S2 legally/administratively verifies qualification; S3 decides whether it can be used **now**. S2 revocation begins with a synchronous S3 `BLOCKED` commit; only afterward is S2 verification changed. If S2 fails, S3 remains blocked and a reconciliation operation is durable. Unblocking happens only after S2 approved evidence and an explicit current S3 validation. All S3 confirmations check gate version, expiry, current role grants, resource state and commitments **inside the commit**.

### 6.3 Offers, scheduled quotations, assignment and trip

| Table | Key fields | Integrity/usage |
|---|---|---|
| `dispatch.search_rounds` | `id`, `booking_id`, mode, candidate policy version, start/expiry, outcome | Bounded dynamic searches; no universal initial/expanded kilometre radius |
| `dispatch.provider_offers` | `id`, `booking_id`, `round_id`, `provider_org_id`, expiry UTC, status, responded actor, final outcome, version | Distinct from quotations; stale offers reject; no patient identifying/contact data in unassigned payload |
| `dispatch.quotation_rounds` | `id`, `booking_id`, deadline, policy version, state | One logical booking per need, many eligible providers invited |
| `dispatch.quotation_invitations` | `id`, `booking_id`, `round_id`, `provider_org_id`, deadline, state, inbox reference | **UNIQUE (`booking_id`, `provider_org_id`, `round_id`)**; one invitation per organisation, regardless of fleet count |
| `dispatch.quotation_headers` | `id`, `booking_id`, `provider_org_id`, `invitation_id`, current revision ref, state | No cross-provider visibility; no assignment reservation just because quoted |
| `dispatch.quotation_revisions` | `id`, `quotation_id`, `revision_no`, `currency`, total amount, pickup slot, expiry, terms snapshot/hash, category, created_at, superseded_at | **UNIQUE (`quotation_id`, `revision_no`)**; immutable issued revision, selected version cannot change silently |
| `dispatch.quotation_items` | `revision_id`, item number, description/code, amount, basis/inclusion | **UNIQUE (`revision_id`, `item_no`)**; itemisation and allowed tariff checks |
| `dispatch.quotation_selections` | `id`, `booking_id`, `revision_id`, requester, agreed-at, selected terms hash, final-confirmation deadline, status | **At most one pending active selection per booking**; selected quote is not confirmed booking |
| `dispatch.assignments` | `id`, `booking_id`, `provider_org_id`, `vehicle_id`, status, `generation`, committed_at, released_at?, authorised nomination/readiness refs | **At most one active assignment per booking**; history kept for replacement; provider/vehicle/crew must pass S3 checks |
| `dispatch.assignment_crew` | `assignment_id`, `crew_id`, operational role, readiness ref | `UNIQUE (assignment_id, crew_id)`; vehicle and all crew each get exclusive Core resource claims/reservations |
| `dispatch.trip_milestones` | `id`, `booking_id`, `assignment_id`, stage, actor, `occurred_at_utc`, `recorded_at_utc`, attestation source, receiver/department as needed, command ID | Crew-issued event only; no GPS-created patient-onboard/handover; dedupe by actor-scoped command ID |
| `dispatch.operational_exceptions` | `id`, `booking_id`, `assignment_id?`, kind, opened/closed time, actor, detail code, resolution status | Replacement, late readiness, unsafe diversion, routing/GPS uncertainty; no false resolution |

**Quote state machine:** invitation status separate from quote status separate from selection status. Selecting an immutable `quotation_revision` cannot mutate its price. On final confirmation success, mark winner and close competitors in the *same Core transaction* as assignment where their rows are in S3. A failed final confirmation leaves booking unconfirmed and can offer a different still-valid quote **only after explicit requester selection**.

**Offers:** A provider's `ACCEPT` command is pending until S3 validates the nominated vehicle and crew and commits the winner. Lock the booking and all nominated resource keys; recheck expiry using the **database/server clock** under the same transaction. A losing candidate is `LOST_RACE` with no contact visibility or resource claim.

**Trip lifecycle:** `CONFIRMED` ≠ `EN_ROUTE_PICKUP`. Every stage change is an authorised, idempotent command, with previous/new booking state and an origin audit event. Arrival at hospital is not handover. A pre-onboard provider failure closes only that assignment and starts `REPLACEMENT_SEARCH` **on the same booking**, revoking that generation's contact/GPS access; after onboard use protected diversion/handover rather than a direct cancellation.

### 6.3A Booking pricing snapshots, not a payment ledger

| S3 record | Purpose and constraints |
|---|---|
| `booking.pricing_disclosures` | Per-booking/per-need **actually disclosed** preview state (`INDICATIVE_RANGE`, `INDICATIVE_SINGLE`, `FARE_PENDING`) at submit/review reconciliation when captured; snapshot as-of, eligible distinct-org count, min/max if complete, route/requirements fingerprint, pricing policy version; **not** a provider quote, market guarantee or reservation. Do not save every keystroke/preview request |
| `booking.provider_fare_snapshots` | Winner/assignment/booking ID, S2 provider/tariff version ref + terms hash, `PROVIDER_RATE_ESTIMATE`/`PROVIDER_QUOTE`/pending state, distance basis & integer metres, decimal line items and included flags, known/unknown extras, currency, legal rule version refs, generated/accepted times; committed with appropriate S3 booking event/outbox. Immutable prior revisions when terms change |
| `dispatch.quotation_revisions` and `dispatch.quotation_items` | Existing S3 immutable custom quote records must reference verified lawful basis and snapshot terms/version; cannot silently change a requester-accepted quote. **No duplicate payment or tax ledger** |

**Preview algorithm/data minimisation:** filter current S3 medically eligible covered/ready/road-feasible **distinct organisations in a bounded dispatch batch**, resolve only applicable S2 approved tariff versions, reuse one pickup→hospital road-route distance where justified, compute decimal provider totals and apply legal inclusion/total-cap checks. `INDICATIVE_RANGE` requires 2+ complete comparable candidates and *every invite-able candidate in that batch* priceable; 1 yields `INDICATIVE_SINGLE`; otherwise `FARE_PENDING`. Use `min`/`max` over a bounded eligible set **not** a national/all-Chennai scan or persisted distribution. No material unknown extras treated as zero; don't promise full total. This preview is a **read-only** operation and never locks/reserves vehicles; final provider price and S3 assignment are independently revalidated at commit. Since rate cards may be revised or eligibility change, version snapshots require invalidation/refresh.

**Indexes:** S2 composite active tariff scope on `(org_id, category, state, valid_from)` with appropriate range-overlap protections; slab unique `(rate_card_version_id, ordinal)`; regulatory rules indexed by verified jurisdiction/service/effective scope; S3 fare snapshots indexed by `(booking_id, recorded_at_utc DESC)` only for actual reads. Verify actual query plans and avoid indexes on every nullable price item. Numeric precision and default two-decimal half-up line rounding follow PRD unless law/tariff overrides. No billing engine, deposits or settlement.


### 6.4 GPS and user-visible freshness

| Table | Purpose / fields | Storage approach |
|---|---|---|
| `tracking.current_assignment_fix` | **One latest accepted fix per active assignment generation:** `assignment_id` PK, `device_id`, lon/lat point, accuracy metres, `captured_at_utc`, `received_at_utc`, `sequence_no`, source/status | Small indexed upsert; authorisation checks on current assignment; no long history scan for live tracking |
| `tracking.location_samples` | Optional limited, permitted historical fixes: `id`, assignment, captured/received times, point, accuracy, sequence, retention class | Append only when operationally required; short retention subject to legal/policy sign-off; partition **only when measured volume warrants** |
| `tracking.tracking_health` | Assignment, last accepted upload, gap/stale reason, last error class, updated time | Tiny operational state, not a copy of all GPS fixes |

**Update validation:** only the authenticated assigned device/crew and **current assignment generation** may publish; reject stale/out-of-order sequences, impossible jumps or inappropriate accuracy under reviewed policy. Keep device capture time and server receive time **separate**. On reconnect, old samples may be stored only under permitted history policy and can never replace a fresher live fix. A valid recent fix can support status displays, but cannot change the booking's clinical stage. No location data is collected from an unassigned driver for public tracking.

**Low data default:** location payload = assignment-scoped identifier, coordinate, accuracy, capture timestamp and monotonic sequence; **never full booking, contact, patient or route**. The client should aim for PRD's roughly 10–30-second updates when permitted; do not invent fixed permanent frequency/TTL. A websocket/map being visible is separate from the GPS-upload service.

### 6.5 Reliability primitives, notification inbox and audit source

| Table | Responsibility |
|---|---|
| `reliability.command_dedup` | Stable actor/operation/command idempotency and result; constrained TTL depending on operation and safety/legal needs |
| `reliability.outbox_events` | Durable unsent/published event with origin event ID, aggregate ID/version, event type, minimal redacted payload, created/next-attempt, retry state |
| `audit.source_events` | Append-only source business transition/important failed attempt, actor/role, correlation, occurred_at UTC, prior/new statuses, outcome, classification |
| `reliability.provider_inbox` | Durable organisation- or assignment-scoped invitation task; links offer/quote/confirmation action, recipient role, expiry, current server state |
| `reliability.push_attempts` | Attempt for specific inbox/event + device endpoint, queued/attempted/provider-accepted/device-ack if actually known, failure/retry; never equate push with read/accept |
| `reliability.worker_jobs` | Due time, job type/entity ID, lease owner/until, attempt count, version, last error code, state; idempotent handlers |

**Atomic source evidence:** for each successful state-changing S3 command, write business record, source audit event and outbox row inside the same transaction. W1 claims due jobs/outbox with bounded batches, `FOR UPDATE SKIP LOCKED`, short leases and retry/backoff. This avoids duplicate work among workers but does **not** deliver exactly-once external push; dedupe inbox actions and event projections using stable IDs. Dead-letter failures remain visible for operations. W1 may access S3 only, never S1/S2/S4 databases.

**Other services:** S1 and S2 also have their own journal/outbox in their own databases. S4 receives events idempotently. Avoid storing entire medical narratives, phone numbers or GPS trails in generic events or push payloads.

## 7. S4 `operations_db` — Admin queries, past events and cases

| Table | Contents | Read strategy |
|---|---|---|
| `audit.ingested_events` | `origin_service`, `origin_event_id`, aggregate id/version, booking/incident ID if provided, actor role/ref, UTC source time, ingest time, event type, outcome, prior/new state, classification, safe minimal detail | Unique (`origin_service`, `origin_event_id`) for idempotent ingestion; timeline indexes `(booking_id, occurred_at_utc DESC, origin_service DESC, origin_event_id DESC)` etc. |
| `audit.projection_checkpoints` | Source, last safe consumed position/version, lag, last updated | Shows truthful `asOfUtc`/lag; supports replay after S4 outage |
| `ops.booking_summaries` | Minimal booking ID, creator-ref masked, provider, current status/projection version, region, created/updated, active exception flag, last sync | Indexed filtered Admin registry; **projection** is not authoritative S3 state |
| `ops.provider_operational_summaries` | Org ID, verification/readiness summary, latest source version, last sync | No patient identifiers required |
| `ops.live_exceptions` | Booking/resource ref, exception kind, urgency category, first seen, last seen, resolved state | Small active queue; no clinical diagnosis |
| `ops.notification_summaries` | Linked invitation/event, inbox persisted, push attempted, externally accepted, device acknowledged/read **only if proven**, response time | Explicit distinction between attempted push, read and provider action |
| `ops.daily_metrics` | Date, region, requests, confirmed, no-provider, replacements, quotes, stale-GPS counts, calculated from committed source events | Derived aggregate; date/region key; never count platform payments or successful calls |
| `casework.complaints` | Case ID, reporter, booking/provider refs, category, restricted evidence refs, state, created time | Scoped access; no unrestricted patient data |
| `casework.investigation_actions` | Case, actor, role/purpose, action, reason, outcome, created | Audit every decision and privileged evidence view |
| `audit.admin_access_events` | Admin, role, purpose, target/classification, allow/deny outcome, source time | Security-protected, append-only; record **reads** of sensitive data |
| `reliability.outbox_events` / `audit.source_events` | S4's own complaint/admin decisions and delivery to downstream projections | Same local commit; no circular self-event processing |

**Fast history strategy:** Admin opens `Bookings registry` via narrow `ops.booking_summaries` page, selects one booking, then loads only 20–50 indexed event rows using a cursor. The booking's **current authoritative status** comes from S3 when needed, with S4's source/lag clearly labelled. Do not fetch years of history into Angular or join S1–S4 DBs directly. Histories are derived searchable copies; source records persist at S1/S2/S3 even if S4 is offline.

**OpenSearch decision:** **Not required at MVP.** PostgreSQL partial/composite indexes and materialised/summary projections are the primary approach. If measured full-text/aggregate scale later justifies OpenSearch, feed it as an asynchronously rebuildable **S4 search index**. Never make OpenSearch the source of audit evidence or booking confirmation.

## 8. Indexing policy — fast enough without excessive write amplification

Indexes improve selected reads but make each insert/update more expensive. The set below is the **initial proposed index set**; benchmark under realistic data skew and remove unused indexes. FK columns are not automatically indexed by PostgreSQL: add them where joins/deletes/query paths warrant.

| DB/table | Suggested index | Supporting query |
|---|---|---|
| S1 `users` | Unique `phone_lookup_hmac`; `(state, created_at_utc)` only if Admin list warrants | OTP account lookup; restricted account list |
| S1 `auth_sessions` | `(user_id, revoked_at, expires_at)` partial active | Session management/revocation |
| S2 `vehicles` | `(org_id, state, id)` | Own fleet list |
| S2 `crew_credentials`/documents | `(verification_state, expires_at)` partial active | Credential expiry review |
| S2 hospital directory | GiST geographic index, trigram/full-text only after query study | Nearby/list/search |
| S3 `bookings` | `(creator_user_id, created_at_utc DESC, id DESC)`; `(status, updated_at_utc)` partial open | My Bookings, live pending work |
| S3 `transport_needs` | Unique `(incident_id, ordinal)` | One incident, multiple distinct patients |
| S3 `idempotency_results` | Unique `(creator_user_id, operation, idempotency_key)` | Network retries cannot duplicate booking |
| S3 `provider_offers` | `(booking_id, expires_at)` partial pending; `(provider_org_id, status, expires_at)` | Offer search and provider inbox |
| S3 `quotation_invitations` | Unique `(booking_id, provider_org_id, round_id)` | No invitation flood for a multi-vehicle org |
| S3 `quotation_selections` | Unique `(booking_id)` **WHERE pending/finalising** | One active selected quote |
| S3 `assignments` | Unique `(booking_id)` **WHERE active** | One active assignment per booking |
| S3 `resource_commitments` | GiST exclusion `(resource_key, service_window)` for held/committed | Future vehicle/crew conflict control |
| S3 `live_resource_claims` | Primary key `resource_key` | Exactly one current owner for a resource |
| S3 `eligibility_gates` | Unique `(resource_kind, resource_id)`; partial `(gate_state, expires_at)` | Current eligibility/revocation |
| S3 `coverage_windows` | GiST coverage plus selective category/status index | Dynamic candidate search |
| S3 `current_assignment_fix` | Primary key assignment | O(1)-style point lookup for active display (index lookup, not guarantee of constant measured latency) |
| S3 `location_samples` | `(assignment_id, captured_at_utc DESC)`; optional BRIN on received time if large | Restricted trip history |
| S3 `outbox_events`, `worker_jobs` | Partial `(next_attempt_at, id)` WHERE pending | Efficient due-job claims |
| S4 `ingested_events` | Unique `(origin_service, origin_event_id)`; `(booking_id, occurred_at_utc DESC, origin_service DESC, origin_event_id DESC)`; `(actor_id, occurred_at_utc DESC)` if audit cases require | Searchable booking/user histories |
| S4 `booking_summaries` | `(status, updated_at_utc DESC, booking_id DESC)`; `(region_id, created_at_utc DESC)` where required | Filtered Admin lists |
| S4 `complaints` | `(state, created_at_utc DESC)` | Case queue |

**Important edge:** do **not** partition the `resource_commitments` table by date: PostgreSQL partitioned unique/exclusion constraints must include partition keys, and a naive date partition can let a reservation spanning partitions evade global overlap protection. Keep this **one unpartitioned protected allocation table**. Consider time partitioning only for append-only GPS/event history when benchmarked; design partition-compatible keys and deduplication first. Avoid `SELECT *` and deeply nested tracked entity includes in mobile endpoints.

## 9. Referential integrity, constraints and transaction examples

The following SQL is **illustrative design DDL**, not a ready-to-deploy full migration. Match schema names, PostgreSQL/provider versions, allocation lifecycle and actor validations in reviewed migrations.

### 9.1 No overlapping future vehicle/crew commitments

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- In S3 only. Identifiers and column types illustrative.
CREATE TABLE fleet_ops.resource_commitments (
    id uuid PRIMARY KEY,
    assignment_id uuid NOT NULL REFERENCES dispatch.assignments(id),
    resource_key text NOT NULL, -- e.g. 'vehicle:<uuid>' or 'crew:<uuid>'
    service_window tstzrange NOT NULL,
    state text NOT NULL CHECK (state IN ('HELD','COMMITTED','RELEASED')),
    created_at_utc timestamptz NOT NULL DEFAULT now(),
    CHECK (NOT isempty(service_window)),
    EXCLUDE USING gist (
        resource_key WITH =,
        service_window WITH &&
    ) WHERE (state IN ('HELD', 'COMMITTED'))
);
```

**Semantics:** two different bookings may not hold overlapping committed intervals for the same vehicle or crew. `HELD` is a short-lived internal hold, **not** a public booking confirmation. Assigning multiple people needs one commitment **per vehicle and per crew member**. Use a controlled upper bound for service windows, explicit buffer policy, release transactions and protected operational live claims for overruns. The worker cannot silently release a resource while a patient remains onboard.

### 9.2 Only one active booking assignment and quotation selection

```sql
CREATE UNIQUE INDEX ux_assignments_one_active_per_booking
ON dispatch.assignments (booking_id)
WHERE status = 'ACTIVE';

CREATE UNIQUE INDEX ux_quote_selection_one_pending
ON dispatch.quotation_selections (booking_id)
WHERE status IN ('PENDING_PROVIDER', 'FINALISING');

CREATE UNIQUE INDEX ux_quote_invitation_one_org_per_round
ON dispatch.quotation_invitations (booking_id, provider_org_id, round_id);
```

Use a separate historical `CLOSED`, `WITHDRAWN`, `REPLACED` or `RELEASED` state; do not delete past assignments merely to satisfy uniqueness. Final booking status and the active assignment must agree; enforce via one transaction and nightly consistency audit/exception alerts (cross-row invariants generally need procedural validation, not only one CHECK constraint).

### 9.3 Confirmation transaction sequence (reviewed S3 application service)

```text
BEGIN transaction
  1. Verify current S1 role/grant, booking actor and expected booking version.
  2. SELECT booking FOR UPDATE; validate state, offer/quote version and DB-time expiry.
  3. Lock nominated S3 eligibility/readiness/resource rows in deterministic order.
  4. Validate S2 evidence versions/expiry, S3 block flags, crew qualification,
     shift, coverage, service time/ETA and post-trip readiness policy.
  5. Insert/claim each required resource and protected time window;
     catch unique/exclusion conflict as RESOURCE_CONFLICT.
  6. Insert active assignment; update booking to CONFIRMED and bump version.
  7. Mark winner/close competing offers or quotes; append origin audit and outbox.
COMMIT
  8. Only now serve CONFIRMED to caller; W1 delivers related notifications later.
```

Keep the transaction short: **no external SMS, map routing, phone call or object-storage upload inside DB locks**. Perform nonauthoritative candidate route calculations beforehand, then revalidate necessary time-bound facts and commitment safety. Fail closed on unknown medical eligibility. Use bounded lock timeouts and carefully retry **entire transactions** on deadlock/serialization errors with the same command idempotency key; never return confirmed on an unknown commit outcome without reconciliation.

## 10. High-performance query patterns and algorithms

### 10.1 O(log N)-style index access for hot lookups (illustrative complexity)

- Identity phone lookup: keyed HMAC + unique B-tree → logarithmic search; no scan of decrypted phone values.
- My Bookings: `(creator_user_id, created_at DESC, id DESC)` plus **keyset cursor**, scoped server-side; no increasing `OFFSET` cost or full-history fetch.
- Latest trip location: a **single `current_assignment_fix` row** by assignment ID, rather than `MAX(timestamp)` over historical GPS records.
- Admin timeline: `(booking_id, occurred_at DESC, event_id DESC)` index + cursor + minimal fields; fetch detail/evidence only on explicit opening.
- Workers: due-job partial index + short `SKIP LOCKED` leases; jobs idempotent and bounded, no tight polling loops.

Complexity labels describe index/algorithmic scaling, **not guaranteed response times**; PostgreSQL's actual plans depend on cache, selectivity, join cost and I/O. Verify with `EXPLAIN (ANALYZE, BUFFERS)` and realistic skew.

### 10.2 Dynamic candidate matching without false medical downgrades

1. Filter **verified capability and requirement minimum**; unknown/clinician-imposed needs stay distinct and never auto-upgrade/downgrade by inference.
2. Filter S3 eligibility gate/version/expiry, crew shift, vehicle readiness and non-conflicting resource constraints.
3. Apply provider-declared pickup coverage via **GiST spatial prefilter + exact coverage check** and operational hours; do **not** set universal 15 km/30 km thresholds.
4. Rank plausible candidates with stable, safety-aware criteria, then calculate **road-route ETA** for a bounded shortlist through the routing adapter. PostGIS great-circle distance is not travel time.
5. Persist bounded dispatch offers/quote invitations, dedupe per provider organisation as required and respect server deadlines.
6. Immediately before actual assignment, repeat the consistency-critical eligibility and resource checks; do not trust a cached rank or a past GPS coordinate.

Algorithm choices: spatial R-tree-like GiST candidate index, B-tree equality/range filters, bounded **top-K** routing shortlist, stable deterministic candidate ranking/tie-breaking, unique de-duplication keys, indexed temporal overlap control, versioned optimistic concurrency plus DB locks. The choice of K, GPS freshness and ETA bounds requires field tests; a higher K is not automatically safer or faster.

### 10.3 Example of pickup-based hospital candidate query (S2)

```sql
-- User-confirmed pickup from PUB-07; ST_MakePoint takes lon,lat.
-- Geographic radius is an example *query bound*, NOT a universal dispatch radius.
SELECT h.id, h.name, h.public_address,
       ST_Distance(h.location_geog, ST_SetSRID(ST_MakePoint(@lon, @lat),4326)::geography)
           AS straight_line_metres
FROM registry.hospital_directory h
WHERE h.listing_state IN ('VERIFIED', 'LISTED_UNVERIFIED')
  AND ST_DWithin(h.location_geog,
                ST_SetSRID(ST_MakePoint(@lon, @lat),4326)::geography,
                @candidate_limit_metres)
ORDER BY h.location_geog <-> ST_SetSRID(ST_MakePoint(@lon, @lat),4326)::geography
LIMIT @page_size;
```

This is illustrative SQL: actual geography operator compatibility/query plan and directory storage columns must be benchmarked; a distance cap for **hospital suggestion UI** is a configurable bounding choice, **not** ambulance matching eligibility. Display the returned value only as **straight-line proximity**, not road distance. Road-route distance/ETA requires a separate validated routing adapter. Manual hospital/address and emergency **unknown destination** options remain available even if this query yields zero rows. Do not request hospital photos/reviews merely to populate a selection list.

### 10.4 Minimal keyset Admin event timeline (S4)

```sql
SELECT e.origin_service, e.origin_event_id, e.event_type,
       e.outcome, e.occurred_at_utc, e.actor_role,
       e.previous_state, e.new_state
FROM audit.ingested_events e
WHERE e.booking_id = @booking_id
  AND (@last_timestamp IS NULL OR
       (e.occurred_at_utc, e.origin_service, e.origin_event_id) <
       (@last_timestamp, @last_source, @last_event_id))
ORDER BY e.occurred_at_utc DESC, e.origin_service DESC, e.origin_event_id DESC
LIMIT @page_size;
```

Cursor tuples and indexes must use matching types and an unambiguous cross-service total order `(occurred_at_utc, origin_service, origin_event_id)`; origin event IDs are unique **within their source**, not assumed globally unique. Never use `OFFSET 1000000` to page through old audit events or return patient/phone fields in list rows.

### 10.5 Minimal EF Core queries (conceptual C#)

```csharp
// Public active booking card: no patient reports, phone or full provider entities.
var cards = await db.Bookings
    .AsNoTracking()
    .Where(b => b.CreatorUserId == authenticatedUserId)
    .OrderByDescending(b => b.CreatedAtUtc)
    .ThenByDescending(b => b.Id)
    .Select(b => new BookingCardDto(
        b.Id, b.Status, b.StateVersion, b.CreatedAtUtc))
    .Take(20)
    .ToListAsync(cancellationToken);
```

For page 2, add a keyset predicate using the last `(CreatedAtUtc, Id)` pair; never load all past bookings and paginate in memory. Use separate small DTOs for `BookingCard`, `BookingDetail`, `ProviderOffer`, `QuotationSummary`, `TripStatus`, `AdminEventRow`. Do not return the entire EF graph or include optional clinical text just because a table has it. Keep queries read-only with `AsNoTracking`, use compiled queries only if profiling shows material gains; do not pretend compiled queries remove network cost.

**EF Core vs SQL:** use EF Core LINQ by default, purpose-built parameterised SQL for row locks, exclusion-constraint migrations and specialised PostGIS/aggregates. Views may simplify reporting but **ordinary views do not automatically make queries fast**. Use S4 summary tables/projections for repeated aggregate dashboards. Do not put all business logic into stored procedures and do not trust EF optimistic concurrency without database-enforced uniqueness for assignments.

## 11. API payload and low-bandwidth implications (database contracts, not full API design)

| Screen/job | Query source | **Only data needed** | Explicitly exclude |
|---|---|---|---|
| Signed-out Home, Government Help | **No DB/API** | Localised bundled static copy and verified number rules | User/account request, maps, provider catalogue |
| Login | S1 | Challenge ID, expiry/cooldown, verification outcome and session metadata | OTP contents in logs/responses, unrelated user profile |
| Public My Bookings | S3 | Booking ID, user-safe status, requested time, minimal provider label if assigned, version/cursor | Full patient/contacts, all offers/quotes, location history |
| PUB-08 nearby hospitals | S2 directory / vendor adapter | Name, permitted location/address, clearly labelled proximity/route source | Photos, reviews, bed/acceptance claims, unrelated fields |
| Provider offers | S3 | Offer ID, coarse pickup area, required capability, valid ETA source, expiry/version | Patient name, requester phone, exact unassigned GPS |
| Quote comparison | S3 | Quote/version, provider label, itemised fare/terms, expiry and requested capability | Other providers' internal notes, payment status |
| Active trip view | S3 | Assignment ID/generation, booking state/version, last allowed fix, age/accuracy and authorised call actions on demand | Entire route history, medical document bundle |
| Driver GPS upload | S3 | Assignment, sequence, point, accuracy, captured time | Patient, provider documents, full booking/route graph |
| Admin booking list | S4 | ID, state, region, safe provider label, event count/last sync | Full evidence/PII, all audit events |
| Admin selected timeline | S4 | Event ID/type, actor role, source and time, result, minimal prior/new states | Unrelated user events, raw logs, photos, full phone numbers |

**Small responses by design:** default bounds and cursor pagination, minimal field-select projections, no `SELECT *`, no generic JSON blobs containing all related entities, stable `version`/`lastChangedAtUtc` for `ETag`/conditional GET and delta refresh where safe. Long lists require server paging. Real-time event payloads should be `resourceId + version + eventType`, then one narrow authoritative refresh only when needed; avoid SignalR plus polling plus push-triggered duplicate GETs. Mobile/cache permissions and HTTP compression security are specified in Architecture §8A.

**APK/AAB and website size are separate build requirements:** database indexes or stored procedures cannot shrink APK. Development plan must require release-build bundle analysis, Angular route/component lazy loading, tree-shaken production builds, compressed app assets, minimal font/icon sets, native Maps SDK instantiated only when needed, no unused analytics/animation SDKs, separate Public/Provider manifests and test on budget Android. Web/Admin should use code-splitting and measured transfer size. Local UI/offline emergency dialler must work without downloading fonts/translations/maps at runtime.

## 12. Data minimisation, access and retention

- **Phone/contact:** encrypted-at-rest sensitive values; keyed HMAC equality lookup; reveal only to authorised current assignment generation and appropriate role, after server confirmation. On assignment change revoke all new in-app access for old provider. Device telephone history cannot be remotely erased.
- **Medical data:** avoid full health records, diagnoses or report uploads in general booking tables. Store only minimum observed/clinician-declared transport requirements and source for safe matching. Privileged reads audited.
- **GPS:** only current assignment; one latest fix plus short approved optional history; role- and generation-scoped retrieval. Last stored fix always labelled with captured/received times; never infer handover. Do not store general background traces from unassigned devices.
- **Evidence:** verification/complaint files in private object storage with metadata reference, access logs, content scanning and malware controls; never inline PDFs or base64 in API/DB rows.
- **Audit:** source journal append-only, S4 copy replayable. Protect from ordinary admin edits; design tamper-evidence/backups/retention as security controls, not assume an insert-only policy is tamper-proof.
- **Data rights:** retention/deletion, medical transport records, event masking, complaint preservation, backup expiry, DPDP applicability and lawful basis are **open legal/operational decisions**. No invented fixed number of days. Use per-data-class retention configuration and audited purge processes after sign-off.
- **Tenancy:** every provider-owned read/write filters validated `org_id` and current role/delegation. Do not rely on UI hiding. Admin purpose/role checks and reads audited, with restricted exact location access.
- **Operational security:** use TLS, least privilege, dedicated migration role, encrypted backups, secret rotation, tested restore, no verbose SQL parameter logs containing patient/phone data, no public evidence objects. Rate-limit search and OTP without restricting native emergency calling.

## 13. Partitioning, scaling and caching: measured, not automatic

1. **Start with ordinary indexed PostgreSQL tables** for S1/S2/S3 operational data and S4 summaries; do not partition everything. Too many indexes, triggers or partitions can increase write latency.
2. When benchmarked event/GPS volumes require it, consider **time partitioning** for append-only `tracking.location_samples` and S4 ingested event *copies*, provided unique event identity is secured separately in a nonpartitioned dedup registry or partition-aware key. PostgreSQL partitioned UNIQUE/EXCLUDE constraints have partition-key limitations; keep critical global uniqueness in nonpartitioned tables.
3. Keep `resource_commitments`, active assignments and idempotency keys **unpartitioned** for their global collision/uniqueness invariants. Do not expire an ongoing trip just because a partition or TTL window expires.
4. For high-volume Admin reporting, add selectively maintained `ops.daily_metrics`, short read-model rows and appropriate indexes before considering a search cluster; expose ingestion lag.
5. Query-plan evaluation uses realistic rural/urban skew, hot providers, many expired offers, future scheduled conflicts and older audit histories; use PgBouncer/pooling only after connection load profiling, and account for session features/transaction pooling compatibility.
6. **No required Redis in MVP.** A safe short-lived server in-memory reference cache is permissible for public, versioned non-sensitive data but must not authorise stale assignments or permission grants; cache invalidation/versioning must be explicit.
7. Keep images/maps outside normal SQL responses; ensure PostGIS and external routing are not confused with caching entire Google Maps datasets against vendor terms.

## 14. Measurement plan and release test gates

No database technology guarantees **zero performance lag**; commit to measured, realistic targets. The PRD proposes **p95 server processing below 2 seconds for ordinary API calls (external maps/network delays excluded)**. Architecture v2.1 proposes **≤500 KB p95 first-party booking journey** and **≤1 MB/hour p95 first-party driver GPS upload**, both preliminary and excluding third-party map traffic. These are not pass/fail guarantees until validated and approved.

**Proposed engineering investigation budgets, not yet agreed SLAs:** seek p95 DB execution ~100–250 ms on indexed common point/list reads and ~300–500 ms on conflict-safe commit under pilot-like concurrency; final targets depend on realistic measured traffic, cold cache, hosting/IO and patient-safety checks. Reject any tuning that compromises transaction correctness, freshness or clinical suitability. Track both p95 and p99, pool wait and queue lag.

| Test / dataset | Expected safety result | Performance evidence to capture |
|---|---|---|
| Same user retries incident with 3 patient needs, lost HTTP ACK | One incident, exactly three needs/bookings; same result on retry | Response count/bytes; idempotency lookup latency |
| Two providers accept same offer simultaneously | Exactly one active assignment; loser `LOST_RACE` | p95/p99 DB lock wait and conflicts |
| Same vehicle nominated for two active/scheduled bookings | No overlapping committed resource reservations | Exclusion violations handled, no partial commits |
| Same crew on two assignments | At most one active/overlap-safe crew claim | Unique constraint/claim contention |
| Provider/vehicle suspension races confirmation | S3 block-first wins or prior valid assignment flagged; no unsafe new commit | Lock order, timeout and replay |
| Quote selected when revision/expiry changes | Reject stale selection; no false booking | Version/expiry query timings |
| 10+ provider orgs, multi-vehicle fleet | One invitation per organisation per round; push retries not duplicated invitation | Index/worker throughput |
| Rural provider beyond nearby defaults | Eligible distant candidate considered if road-feasible; no fixed km cut-off | Geo filter, routing calls, query plan |
| GPS 10–30 s during active assignment, offline/reconnect | Honest freshness; old samples never become current | Per hour cellular bytes, inserts/upserts, latest read |
| Admin 100k–10m synthetic events, filtered by booking/actor/date | Correct authorised events and projection lag labels | `EXPLAIN ANALYZE`, p95 page read time/bytes, index size |
| S4 down, origin S3 continues; replays later | No lost authoritative events; idempotent S4 ingest | Outbox lag, projector catch-up and storage growth |
| Weak-network, cancelled client request, retries | No new booking or duplicate side effects | Actual device/API data/attempts, reconnect correctness |
| Encrypted/contact role access and old assignment retry | Denied after revocation; allowed sensitive reads audited | Query scopes, leakage tests |
| Native emergency access with all DBs offline | Local 112/applicable 108 native dialler accessible | No first-party network dependency |
| Android release build / admin web first load | UI shell quick, no unnecessary SDK/map downloads | APK/AAB download/install size, cold start, per-screen bytes (mobile build team) |

**Test infrastructure:** PostgreSQL/PostGIS integration tests in dedicated isolated test databases or a separately installed test instance, real migration tests (up/down in staging where safe), concurrency stress using independent DB connections, database backup+restore drills, EF SQL logging with **redacted parameters**, k6/Locust-equivalent API load tests, Android TrafficStats/proxy-level data metering and real low-end device field tests. Do not record any row as `Testing Passed` until tests have actually run and been reviewed.

## 15. Database migration, deployment and operational practices

- Four separately versioned migration streams owned by S1/S2/S3/S4. W1 uses S3 schema and **does not own migrations**. Avoid auto-running migrations on every API replica in production; perform controlled release migration with rollback/forward fix plan.
- Expand/migrate/contract schema changes across staggered deployments: add nullable columns/dual-compatible reads first, backfill in batches, then enforce `NOT NULL`/new constraints after consistency checks.
- Create PostGIS/`btree_gist` extensions via approved DB migration/DBA step in the appropriate database. Generate/inspect SQL for EF Core migrations, particularly GiST/exclusion/partial unique indexes; run migration validation in fresh disposable databases on a dedicated test instance (never against another project's database).
- Limit connection pools per service and total cluster capacity; configure DB statement/lock timeouts consciously. Never hold a transaction waiting on third-party SMS/maps APIs.
- Record backups, PITR, restore-test evidence, replication posture and RTO/RPO as pilot deployment decisions, not invented guarantees. Protect keys separately from backups.
- Alert for long transactions, deadlocks, conflicting reservations, missing assignment for `CONFIRMED`, failed outbox jobs, S4 projection lag, credential expiry, stale GPS and unusual API traffic/data volume.
- Preserve migration and retention/audit evidence in source control and CI; include anonymised synthetic seed datasets, not actual patient/driver records.

## 16. Traceability to existing 107 tasks (not new tasks)

| Responsibility / key DB area | Existing task owners / consumers |
|---|---|
| OTP/session and org grants (S1) | `PUB-04-01`, `PUB-04-02`, `PUB-04-03`, `PRO-01-01`, `PRO-19`, `ADM-01`, `ADM-16` |
| Provider/hospital directory and verification (S2) | `PRO-02-01`, `PRO-04-01`, `PRO-04-02`, `PRO-05-01`, `ADM-06-01`, `ADM-07-01`, `ADM-15` |
| Incident, needs, combined capture (S3) | `PUB-08-01`, `PUB-08-02`, `PUB-09-01`, `PUB-09-02`, `PUB-10-01`, `PUB-14-02` |
| Availability, eligibility, matching (S3) | `PUB-15-02`, `PRO-05-02`, `PRO-06-02`, `ADM-08-01`, `ADM-08-02` |
| Dispatch/invitations/quotes (S3) | `PUB-16-02`, `PUB-17-02`, `PUB-18-02`, `PRO-08`, `PRO-11-02`, `PRO-12` |
| Atomic resource assignment (S3) | **`PRO-10-02`** (primary shared-logic owner), `PRO-10-01`, `PUB-20` consume |
| Notifications and outbox (W1/S3) | **`PRO-21-02`** (shared-logic owner), `ADM-13-01` consumes |
| GPS and manual trip state (S3) | `PRO-22-01`, `PRO-22-02`, `PRO-15-02`, `PUB-21-01`, `PUB-21-02` |
| Authoritative events and Admin reads (S4) | **`ADM-05-02`** (ledger owner), `ADM-05-01`, `ADM-04`, `ADM-14-01`, `ADM-17` consume |

Task identity, three six-column tables and all existing status cells remain unchanged. This document is a new engineering proposal; no database exists yet and no development, testing or review task is now complete.

## 17. Open decisions requiring explicit review or pilot proof

| Decision | Why it matters | Proposed direction, **not accepted default** |
|---|---|---|
| PostgreSQL/PostGIS vs SQL Server, supported version | Exclusion ranges/geo performance, tooling, operational cost | Prefer PostgreSQL/PostGIS; test real transactions and migration tooling |
| Vehicle/crew occupancy time-window and buffer policy | Scheduled collisions vs unpredictable emergency trip overruns | Combined future exclusion windows + live claims; define corridor-specific buffers/incident handling with operations |
| Exact verified clinical category/equipment/crew taxonomy | Unsafe downgrade or incorrect staffing | Clinician/operator-reviewed capability code tables and eligibility checks; no invented medical classifications |
| Pilot coverage, routing source, ETA bounds, search expansion | Rural routes and provider willingness vary | S3 versioned configuration; validate roads and real supply |
| OTP frequency, session expiry, contact data & key management | Identity security/privacy and abuse resistance | Compliance/security review before production secrets or retention |
| Encryption, medical/location retention, archival and DPDP applicability | Sensitive personal data, legal audit obligations | Privacy/legal review; no hard-coded arbitrary retention periods |
| Driver GPS freshness, accuracy and batching | Safety, battery, cellular consumption | Field test 10–30 s target when permitted and proper stale thresholds |
| Provider readiness attestation validity / roster policy | Assignment safety and crew behaviour | Validity window and personnel rules set by pilot operations |
| Mobile/website transfer and APK size budgets | User explicitly requires low internet and quick rendering | Measure release APK/AAB, startup, full booking and tracking; thresholds after POC |
| Pilot volume, SLOs, hosting/availability/backup targets | Cannot assert zero lag or choose expensive tech by guess | Establish realistic traffic and measured p95/p99, cost ceiling |
| OpenSearch/Redis use | Unnecessary default complexity vs actual search/latency | Omit P0; introduce only on measured need |

## 18. Supporting engineering documentation and trace references

**Authoritative internal:** `PRD.md` §§6–9, 16–17, 23; `Workflow.md` §§2–3, 6–16; `UI_UX_Screen_Specification.md` §4.3A, §6–9; `PROJECT_STATUS.md`; `SYSTEM_ARCHITECTURE.md` v2.1 §§3–8A, 10–17. If these files are updated later, review schema assumptions rather than silently overwriting business rules.

**Technical references (not product authority):**
- PostgreSQL range/exclusion constraints: https://www.postgresql.org/docs/current/rangetypes.html
- PostgreSQL partitioning limitation: https://www.postgresql.org/docs/current/ddl-partitioning.html
- PostgreSQL queue consumers and `SKIP LOCKED`: https://www.postgresql.org/docs/current/sql-select.html
- PostgreSQL `EXPLAIN`: https://www.postgresql.org/docs/current/sql-explain.html
- PostGIS `ST_DWithin`: https://postgis.net/docs/ST_DWithin.html
- Npgsql + NetTopologySuite PostGIS: https://www.npgsql.org/efcore/mapping/nts.html
- EF Core efficient querying: https://learn.microsoft.com/en-us/ef/core/performance/efficient-querying

**Next deliverable:** `API_CONTRACTS.md` derived from *these* ownership boundaries, narrow DTOs, idempotency/version rules, visibility matrix and performance budgets. This file is not an API contract nor a runnable complete SQL schema; implementation requires review, migration DDL, real concurrency tests, performance benchmarks and approval.
