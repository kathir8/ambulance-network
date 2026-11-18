# Ambulance Network — API Contracts (P0/MVP)

> **Pricing-policy sync (11 November 2026):** Aligned with `PRD.md` §10.2A, including itemised fare calculation, PUB-14 pre-assignment price states and provider-version/legal-scope validation. The calculation is specified by the PRD; regulatory applicability and engineering sign-offs remain pending.

> **Version:** 1.0 — technical contract proposal, 10 November 2026  
> **Status:** **For product/engineering/security review. Not approved, implemented, benchmarked, or an OpenAPI-generated implementation.**  
> **Authoritative product requirements:** `PRD.md`, `Workflow.md`, `UI_UX_Screen_Specification.md`, `PROJECT_STATUS.md` (10 November 2026 versions).  
> **Engineering baselines:** `SYSTEM_ARCHITECTURE.md` v2.1 and `DATABASE_DESIGN.md` v1.0.  
> **Scope:** P0 public mobile, provider mobile (owner/coordinator/crew), Admin Web, S1–S4 APIs and W1 coordination worker.  
> **Priority:** clinical suitability and truthful assignment > security/transaction correctness > low latency/low mobile data > operability/cost.  
> **Important:** Routes, DTO fields, examples and preliminary budgets below are **proposed contracts**, not existing services or approved pilot values. Contract acceptance requires stakeholder sign-off and executable verification.

## 0. Executive contract decisions

1. **Keep four domain APIs and one S3-owned worker**; do not create an API/microservice per page, patient, GPS packet, notification, payment or search query. The public and provider apps use Angular + Ionic + Capacitor as the *candidate* mobile stack, Admin Web uses Angular; framework selection remains subject to device proof.
2. **No network API for official emergency calling.** Signed-out 112 and locally applicable 108 native-dialler actions, their essential text and verified built-in fallback must function independently of S1–S4, login, OTP, Maps and data connectivity. Opening the dialler is **not** a government booking or verified call outcome.
3. **One incident may create several patient transport needs/bookings** in one idempotent S3 submission; one booking corresponds to one transport need. A shared PUB-08 page does not merge distinct patient requirements. Uncertain medical needs remain unknown; never infer ALS/BLS from count.
4. **S3 is the sole confirmation authority.** A provider's `ACCEPT`, sent notification, quote, selected quote, or pending readiness is not confirmation. Only the S3 transaction that exclusively commits a valid vehicle and crew may produce `CONFIRMED`.
5. **Requests and responses are screen/job-specific.** No generic ORM entity serialization, `Include` graph dumping, `/everything`, `includeAll=true`, redundant wrappers or routine transfer of images, full medical narratives, documents and location histories.
6. **State-changing commands have durable identity and explicit concurrency control.** Use `Idempotency-Key` and current resource version/ETag as appropriate; reconcile unknown HTTP outcomes by key and authoritative state; never double-submit.
7. **Background traffic is deliberately quiet.** No permanent WebSocket on signed-out screens; no duplicate SignalR + polling + push-refresh loops; subscribed live views receive small versioned updates; devices use push plus one authoritative reconciliation when resumed.
8. **Maps/Places and road-routing are external, conditional integrations.** Use confirmed pickup coordinates, local/manual alternatives, vendor field masks and source-labelled distance. No app-controlled offline bulk cache of restricted third-party Maps data.
9. **GPS is assignment-generation scoped.** Tiny authorised uploads; current accepted fix is read separately from limited optional history; accuracy/time/stale must be shown; 10–30-second reporting is an existing PRD target when device/connectivity permits, not an unconditional guarantee.
10. **Audits contain only backend-observed truths.** S4's historical/read models are eventually consistent and label lag; current state is sourced from S3 when needed. Neither connected phone calls nor external payments are platform-observed facts.
11. **No mandatory paid performance platform**: PostgreSQL/PostGIS, EF Core/Npgsql and self-hosted SignalR remain candidates. Do not introduce OpenSearch, Kafka, Redis, cloud telephony or a managed queue merely to reduce latency.
12. **Zero lag and guaranteed APK/MB limits are impossible to assert from an API document.** Set explicit initial budgets, measure on-device cellular bytes (including third-party traffic), p50/p95/p99, and optimise only after preserving safety tests.

## 1. Source mapping and API authority

| Owner | Authoritative data / commands | Required consumers | Forbidden shortcut |
|---|---|---|---|
| **S1 — Accounts & Access API** | OTP, sessions, account, admin MFA, org grants and revocation | Public, Provider, Admin; privileged internal checks | No S1 assignment, hospital employment inference or booking confirmation |
| **S2 — Provider & Directory API** | Provider/vehicle/crew *master*, evidence, verification, hospital listings, approved rate card versions | Provider, permitted Admin, S3 versioned facts | No live fleet reservation, no automatic verified staff membership |
| **S3 — Booking & Dispatch Core API** | Incident/need/booking, dispatch gate, live readiness and roster, offers/quotes, atomic reservation, trip, GPS, contacts, core audit/outbox | Public, Provider, scoped Admin, W1 | No distributed booking finalisation or optimistic UI-confirmation |
| **S4 — Operations & Audit API** | Searchable history/projections, complaints, admin audit/cases/reports | Permitted Admin, Public complaint submission | No S4-generated clinical handover or independent assignment decisions |
| **W1 — Coordination Worker** | Executes S3 durable jobs/inbox/push attempts/expiry/repair | Internal S3 DB / push adapter | No own public API/DB; cannot write S1/S2/S4 DB |

**Architecture rules:** Each runtime service has its own credentials, database, schema migrations and role permissions; other services reference identifiers through authenticated API/event contracts, not DB joins. API gateway is TLS termination/path routing, not another business owner. S2 verification **removals** call S3's block-first gate before committing revocation; positive approvals are not immediately bookable until validated by S3. S4 is never the source of final current booking authority.

### 1.1 Design assumptions, not settled policy

- Public API root `https://<pilot-domain>/api`; all paths start `/v1/` for externally exposed endpoints. Reverse proxy routes by `/v1/...`; clients need not know private service hostnames. Internal paths are on a **separate nonpublic listener/network**, not obtainable via public gateway.
- Example IDs are synthetic UUIDs; whether UUIDv7 or UUIDv4 becomes final is decided in the database implementation review. Do not infer temporal order from IDs.
- Currency is ISO 4217 (e.g., `INR`) and decimal fare value is a JSON string, **not a floating-point money representation**; fares are displayed only. Never record `paid`, `refund`, settlement or receipt status.
- `timeUtc` is ISO 8601 UTC; scheduled journeys additionally preserve intended time-zone/offset context. All authoritative expiries are evaluated using server/database time, not client clock.
- P0 pilot parameters (SMS provider, clinical taxonomy, operator response times, quote expiry, readiness TTL, GPS stale threshold, provider search limits, routing vendor, retention and security policies) are **unresolved**. This document provides fields and validation hooks, not invented policy values.

## 2. HTTP, serialization and request conventions

### 2.1 Transport

| Concern | Contract rule |
|---|---|
| HTTPS | TLS only; HSTS on applicable origins; prohibit credential-bearing URLs and query strings; optional HTTP/2 and connection reuse when supported by clients/proxies |
| Format | `application/json; charset=utf-8`, UTF-8, short camelCase property names with readable meaning; no unexplained one-letter keys in public contracts |
| Version | Stable `/v1`; compatible optional fields may be added; do not change meaning or reuse enum values; breaking schema requires new version and rollout plan |
| Compression | Consider Brotli/gzip for sufficiently large *eligible* JSON only after benchmark; don't compress secrets mixed with attacker-controlled data; avoid already-compressed images; never compress tiny responses blindly |
| Responses | Prefer single typed resource/summary DTO; lists `{ "items": [...], "nextCursor": null }`; no mandatory `success: true` envelope or repeated descriptive labels in every row |
| Correlation | `X-Request-Id` returned; `traceparent` supported internally; never use phone, patient name or full medical notes as correlation keys |
| Authentication | Short-lived bearer access token or equivalent vetted session contract (S1); no tokens in URL, push payload or diagnostic logs; refresh-token rotation; account/role revocation enforced server-side |
| Language | `Accept-Language: ta-IN` / `en-IN` for human-safe messages, while machine-readable codes and dates remain stable; translation copy for offline emergency UI is locally bundled |
| Time | Store UTC; return offset-aware ISO timestamps; include explicit expiry/freshness/source fields for time-sensitive data |
| Input bounds | Strict length/array/page limits, positive integers, E.164 phone handling, coordinate bounds, schema validation and no over-posted fields; no arbitrary medical classification |
| HTTP cache | Public/versioned reference lists may use conditional GET/ETag where permitted; sensitive contacts, clinical notes, exact GPS and tokens use `Cache-Control: no-store` |
| API errors | `application/problem+json` (RFC 9457) with stable `code` and optional structured field errors; never stack traces or sensitive DB details |

**Response-shape discipline:** Omit fields the client should not see or cannot use; do not send placeholder `null` for every possible optional field. However, **the distinction between absent, unknown and explicitly cleared must be modelled and tested**, especially in PATCH operations. Unknown fields are rejected for sensitive commands; permissive loose DTO binding can bypass invariants. Only return textual `explanation` when UI genuinely needs it; localise common statuses in the app and map stable codes to copy.

### 2.2 Standard status semantics

| HTTP | Meaning in this system |
|---|---|
| `200 OK` | Authoritative read or accepted command result with small current representation |
| `201 Created` | Incident/bookings, quotation or persisted resource was **committed**, not an ambulance assignment unless expressly confirmed by S3 |
| `202 Accepted` | A **persisted** background job/operation is accepted for later processing; must return an operation/status reference; never imply delivery or confirmation |
| `204 No Content` | Successful simple update when client needs no body; avoid extra GET by returning tiny version when it matters |
| `304 Not Modified` | Revalidated non-sensitive conditional GET only; does not bypass authorisation checks |
| `400 Bad Request` | Syntactic invalid/malformed request |
| `401 Unauthorized` | Authentication missing, expired or invalid; signed-out official dialler unaffected |
| `403 Forbidden` | Actor is authenticated but lacks permission/current assignment/org scope; never leak another user's resource contents |
| `404 Not Found` | Missing or deliberately concealed inaccessible resource; avoids enumeration |
| `409 Conflict` | Idempotency key reused for different content, duplicate active need, resource already committed, `LOST_RACE`, business state conflict |
| `410 Gone` | An independently addressable resource irreversibly removed **when disclosure is permitted**; many expired offers instead return `409 OFFER_EXPIRED` to authorised actors |
| `412 Precondition Failed` | `If-Match`/version stale when using conditional mutation |
| `413 Payload Too Large` | Evidence size or payload limit exceeded |
| `422 Unprocessable Content` | Well-formed request violates a declared domain validation requirement (clinical floor, missing mandatory coordination, invalid schedule) |
| `428 Precondition Required` | Required current-version precondition omitted |
| `429 Too Many Requests` | Safe rate/abuse throttle; `Retry-After` when meaningful; NEVER affects local government dialler |
| `503 Service Unavailable` | Dependent critical authority unavailable; command not asserted successful; retry only using same command ID after reconciliation |

**Important distinction:** Network timeout, `502`, `503` or lost response **does not prove a command failed**. If a request could have reached the server, return `CONFIRMATION_UNKNOWN` in the app and reconcile by persisted operation identity. Do not automatically mint a new booking ID, new key, new offer or new quote.

### 2.3 Stable error payload

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
X-Request-Id: 01-example
```
```json
{
  "type": "https://<pilot-domain>/problems/resource-conflict",
  "title": "Resource unavailable",
  "status": 409,
  "code": "RESOURCE_CONFLICT",
  "requestId": "01-example",
  "retryable": false
}
```

`type` is a **proposed future documentation URL**; no currently hosted URL is claimed. `detail` may be safely added when useful, never contains patient/phone/OTP/SQL internals. Invalid form values can return `errors: { "patients[0].requirements": ["REQUIRED_SOURCE"] }` using stable codes; the client handles localised display. Client must not interpret HTTP errors as permission to invent booked or clinically verified status.

### 2.4 Idempotency + concurrency contract

- Every externally invoked `POST` that creates a booking, accepts an offer, submits/revises/selects a quote, nominates an assignment, changes an operational milestone, cancels, changes a duty contact, revokes/suspends, submits an investigation outcome or otherwise has non-repeatable side effects uses an `Idempotency-Key` (random, high entropy) and authenticated actor+operation scope. Client **persists the same key for retriable uncertain work**. Server stores payload fingerprint and durable outcome/operation status in its owning database.
- A repeated same actor+operation+key+payload returns the **same logical result** (replay may include latest safe state in a separately identified field). Same key, different payload => `409 IDEMPOTENCY_PAYLOAD_MISMATCH`; an expired dedupe window is not permission to create a duplicate booking without business reconciliation. Retention windows are policy-controlled, not invented here.
- Existing mutable resources require a current server `version` and, for selected routes, `If-Match: "booking-18"` or `If-Match: "quote-4"` (quoted examples only). Server replies `412 STALE_VERSION` or `428` when absent; stale UI states are refreshed. Conditional header values must be issued by the matching resource endpoint, not guessed by client.
- Atomic cross-row guards in S3 remain decisive **even if every UI version matched**. A valid `If-Match` does not prevent another ambulance from being concurrently booked; uniqueness/overlap locks and database transactions do.
- External side effects (push/SMS/route calls) occur **outside** S3 commit locks. S3 writes its source audit+outbox transactionally with state, then W1 performs permitted retries. Non-final operations have a distinct server state and expiry.

### 2.4A Stable domain error codes and recovery ownership

| `code` | Common HTTP | Meaning / client recovery |
|---|---|---|
| `OTP_INVALID`, `OTP_EXPIRED`, `OTP_RATE_LIMITED` | 422 / 429 | Do not create private booking; preserve signed-out official calling; prevent enumeration |
| `SESSION_EXPIRED`, `ROLE_REVOKED` | 401 / 403 | Reauthenticate or show restricted role state; drop forbidden private subscriptions |
| `PICKUP_CONFIRMATION_REQUIRED` | 422 | Reconfirm PUB-07 pickup, don't substitute device location silently |
| `CLINICAL_REQUIREMENT_UNRESOLVED` | 422 or valid unresolved booking state | Requires explicit safe review/appropriate policy, **not** an inferred ALS/BLS category; if request accepted server uses a truthful pending state |
| `IDEMPOTENCY_PAYLOAD_MISMATCH` | 409 | Same key with different body is not a new booking; re-open existing command context |
| `STALE_VERSION` | 412 | Refresh small authoritative resource, do not blindly repeat altered command |
| `OFFER_EXPIRED`, `QUOTE_EXPIRED`, `QUOTE_VERSION_SUPERSEDED` | 409 | Refresh inbox/quote list; never honour a stale push or stale price |
| `LOST_RACE`, `RESOURCE_CONFLICT`, `ELIGIBILITY_BLOCKED` | 409 | No assignment committed to this actor; no patient contact disclosure; provider can select another eligible resource if allowed |
| `READINESS_REQUIRED`, `INSUFFICIENT_CAPABILITY` | 409 / 422 | Do not confirm until genuinely ready and compatible; no silent downgrade |
| `ASSIGNMENT_ACCESS_REVOKED`, `GENERATION_MISMATCH` | 403 / 409 | Stop old GPS/contact access and discard superseded private state |
| `INVALID_TRIP_TRANSITION`, `PATIENT_ONBOARD_PROTECTED` | 409 | Display correct guarded milestone/journey-change path; no instant terminal cancel |
| `ROUTING_UNAVAILABLE`, `DEPENDENCY_UNAVAILABLE` | 503 when service-critical | No fabricated road ETA or confirmed assignment; show honest recovery/help |
| `CURSOR_EXPIRED` | 400 | Reset bounded list to first page with current filters, no unbounded history fetch |

Codes are stable machine identifiers; actual HTTP status for a specific state is finalised in per-service OpenAPI and contract tests. A rejected operation must not be presented as completed merely because an optimistic client animation happened.

### 2.5 Canonical list, search and update conventions

- List responses: `{ "items": [ ... ], "nextCursor": "opaque-or-null" }`. Opaque cursors are signed/context-bound to filter+sort+scope; small configurable page caps. Cursor expiry produces a specific `CURSOR_EXPIRED` recovery rather than silently changing account/filters. Stable total ordering with time + unique ID. No unbounded offsets, no giant all-record downloads.
- Search: validated `q`, `limit`, date ranges, status/region IDs and optional `cursor`; cap complexity, reject arbitrary SQL/orderBy and prohibit unrestricted wildcard searches on personal identifiers. Privacy-safe operator scopes are applied on the server *before* paging.
- PATCH: only explicit allowlisted fields. Use `If-Match`/expected version and auditable before/after transitions. `null` means clear only for explicitly nullable and authorised fields; absent means unchanged. Do not use JSON Patch across clinical/dispatch boundary where arbitrary operations could bypass validation.
- Payload budgets are evaluated on **compressed and actual transferred bytes**, separately tracking HTTP+TLS and third-party SDK traffic; JSON length alone is insufficient.

## 3. Shared DTO vocabulary and minimal read models

| Type | Minimal fields (optional only when relevant) | Notes |
|---|---|---|
| `GeoPoint` | `{ "lat": 12.93, "lon": 80.21 }` | WGS84 numeric; validate -90..90 and -180..180; coordinate source/age belongs in pickup or GPS DTO |
| `ConfirmedPickup` | `point`, `addressText?`, `landmark?`, `confirmedAtUtc`, `locationSource`, `accuracyM?` | The source confirmed in PUB-07; no implicit client-GPS substitution |
| `DestinationChoice` | `kind: KNOWN_PLACE \| MANUAL \| UNKNOWN`, `placeRef?`, `point?`, `label?` | UNKNOWN allowed in immediate emergencies; scheduled exceptions governed by policy |
| `NeedInput` | `clientNeedKey`, `observedSituation?`, `requirementSource`, `category?`, `equipmentCodes?`, `crewCodes?`, `clinicianNote?` | One entry per **distinct patient need**; `UNSURE` is explicit and does not request automatic BLS/ALS |
| `BookingCard` | `bookingId`, `status`, `version`, `createdAtUtc`, `pickupLabel?`, `assignedProviderLabel?` | No phone, reports or full quote/offer graph |
| `BookingStatus` | `bookingId`, `status`, `version`, `updatedAtUtc`, `assignmentId?`, `nextAction?` | Server-owned; `CONFIRMED` only after valid commit |
| `OfferCard` | `offerId`, `bookingRef`, `requiredCapability`, `pickupArea`, `expiresAtUtc`, `version`, `status`, `eta?` | No patient identity, exact hidden contacts or broad precise GPS |
| `QuoteSummary` | `quoteId`, `revisionId`, `providerLabel`, `currency`, `total`, `expiresAtUtc`, `capability`, `status`, `version` | Quote items/terms lazy-loaded for opened comparison; latest valid revision only selectable |
| `TripStatus` | `bookingId`, `assignmentId`, `generation`, `stage`, `version`, `lastFix?`, `lastSyncUtc` | Coordinates only if current role may view; stale explicitly labelled |
| `AuditRow` | `originService`, `eventId`, `occurredAtUtc`, `eventType`, `outcome`, `actorRole`, `prevState?`, `nextState?` | Minimal timeline, no raw medical notes or phone fields |

**Reference data:** Stable capability codes and region/feature labels are served by a *small versioned dictionary* when necessary and bundled locally where safe. Do not return hundreds of categories or unrelated hospital records at startup. Source-specific verification details must not be inferred from display labels.

## 4. S1 — Accounts & Access API

### 4.1 Public / provider identity endpoints

| Method + route | Used for | Narrow input | Narrow output / side effect |
|---|---|---|---|
| `POST /v1/auth/otp/challenges` | `PUB-04-01` | `phoneE164`, `purpose` | `challengeId`, `expiresAtUtc`, `resendAfterUtc`, `state`; generic response to prevent phone enumeration; SMS queued/attempted, not proven delivered |
| `POST /v1/auth/otp/challenges/{id}/verify` | `PUB-04-02` | `code`, request idempotency where appropriate | Verified session/access-token or secure session reference, `expiresAtUtc`, minimal actor/role flags; never echo OTP |
| `POST /v1/auth/otp/challenges/{id}/resend` | OTP retry | Challenge reference | Updated cooldown/expiry if permitted; throttled 429 if needed; no new account on mere resend |
| `POST /v1/auth/sessions/refresh` | `PUB-04-03`, `PRO-01` | Rotating refresh credential in protected storage/channel | New short-lived session/access metadata; old refresh invalidated |
| `POST /v1/auth/sessions/revoke` | Logout/revoke | Session reference | `204` and server-side revocation; clear private cached data |
| `GET /v1/me` | Public profile shell | None | `userId`, masked verified phone, locale, account state, `sessionVersion` |
| `PATCH /v1/me/preferences` | Language/preferences | allowlisted locale fields, current version | New version; don't replicate medical/booking details |
| `GET /v1/me/organisation-grants` | Provider role picker | None | Only own active org IDs, short labels, roles and grant version; **not** proof of provider verification |
| `POST /v1/admin/auth/mfa/challenges` | Admin login safeguard | Authenticated pre-MFA session + allowed factor reference | MFA challenge reference and expiry, no factor secrets |
| `POST /v1/admin/auth/mfa/verify` | Admin login safeguard | MFA challenge response (vendor-specific details TBD) | Admin-authorised session/scope; only after proper authentication and MFA policy |
| `GET /v1/admin/users/{id}/grants` | Permitted grants review | User ID, admin purpose | Narrow current grants; no raw OTP or unrelated profile |
| `POST /v1/admin/grants` / `POST /v1/admin/grants/{id}/revoke` | `ADM-16` Admin only | Target user/org/role/scope, reason, idempotency | New grant/version or revoked outcome; audit + publish revocation |
| `GET/POST /v1/organisations/{orgId}/grants` | `PRO-19` owner-managed team | Own org membership scope, new coordinator rights and reason | Own org only; current delegation guard; never grants another provider access |
| `POST /v1/organisations/{orgId}/grants/{grantId}/revoke` | `PRO-19` owner revocation | Current grant/version, reason, key | Scoped revocation and immediate change of future action authority |

**Provider sign-in:** A verified *person* can authenticate in S1 even when an S2 provider organisation is still pending review; the client shows a restricted pending/needs-changes screen, **not** an available fleet or offers. Admin MFA is separate from OTP-only public use. Current delegated scope must be rechecked on privileged commands; cached JWT grants cannot override a revocation. Exact token issuance/refresh transport and MFA factor are security decisions to specify before implementation.

### 4.2 Small example — OTP challenge

```http
POST /v1/auth/otp/challenges
Content-Type: application/json
```
```json
{ "phoneE164": "+919000000001", "purpose": "PRIVATE_SIGN_IN" }
```
```json
{ "challengeId": "00000000-0000-4000-8000-000000000001", "expiresAtUtc": "2026-11-10T18:00:00Z", "resendAfterUtc": "2026-11-10T17:59:00Z", "state": "PENDING" }
```

*Fictional demonstration data, not a real phone number/challenge or final expiry policy.* Whether an account exists must not be disclosed to an unauthenticated caller. Server-side rate limits apply to phone, device and risk signals with safeguards for legitimate repeat emergency use; these do **not** block the native government dialler. No OTP in logs, analytics, push or Admin views.

## 5. S2 — Provider & Directory API

### 5.1 Provider self-service, verified master data and hospital search

| Method + route | Task/actor | Minimal input | Output and guard |
|---|---|---|---|
| `POST /v1/providers` | `PRO-02-01` owner | Legal/display name, base and applicable service info | Created org ID + verification status; **not** dispatch-eligible |
| `GET /v1/providers/{orgId}/overview` | Own provider home | None | Org label, verification state, counts of approved/pending resources; no evidence blobs |
| `PATCH /v1/providers/{orgId}` | Owner profile/coverage master | Allowlisted fields + version | Updated master version; reduced eligibility follows S3 block-first protocol |
| `GET /v1/providers/{orgId}/vehicles` | `PRO-03` | `limit`, `cursor`, state | Small own-fleet cards: ID, label, capability verification state, expiry warning; **live readiness comes separately from S3** |
| `POST /v1/providers/{orgId}/vehicles` | `PRO-04-01` | Plate/identity, category claim, capacity, base | Master vehicle ID, `PENDING_VERIFICATION` |
| `PATCH /v1/providers/{orgId}/vehicles/{vehicleId}` | Owner vehicle edit | Allowlisted fields + `If-Match` | Version, verification change; cannot directly mark dispatch-ready |
| `GET /v1/providers/{orgId}/vehicles/{vehicleId}` | Vehicle detail | None | Identity, declared and verified capability references, document metadata status; never full document bytes |
| `GET/POST /v1/providers/{orgId}/crew` | `PRO-05-01` | Narrow crew roster filter / minimal crew registration | Own-organisation crew records/IDs and credential status; no unrelated patient data |
| `GET/POST /v1/providers/{orgId}/coverage` | `PRO-06-01` | Versioned pickup coverage policy/geometry with size checks | Own declared coverage/version; S3 separately authorises active coverage |
| `GET/POST /v1/providers/{orgId}/rate-cards` | `PRO-07` | Rate-card version/items, future-effective period | Approved/pending master version; fare only, no payment status |
| `POST /v1/hospitals/nearby-search` | `PUB-10-01`, authenticated | Body: confirmed pickup `{point:{lat,lon}}`, bounded `limit`, optional region | Small `hospitalId`, name, address/area, coordinate if permitted, `distanceM?`, `distanceKind`; no unverified bed status |
| `GET /v1/hospitals/search` | Pickup/destination search | Bounded `q`, optional confirmed-pickup bias and limit | Minimal name/address/place reference/verification label; manual entry remains possible |
| `GET /v1/hospitals/{id}` | Selected hospital detail | ID | Name, location and listing provenance only; no default receiving-hospital acceptance |
| `POST /v1/evidence/uploads` | S2 onboarding/verification evidence only | Purpose, content type/size/checksum | Short-lived authorised upload instruction/object reference; no base64 evidence through booking API |
| `POST /v1/evidence/uploads/{id}/finalise` | Owner/reviewer | Upload reference/checksum | Quarantine/scan/review state; never auto-verify clinical capability on upload |

**Location correctness:** The request body contains the **confirmed pickup** selected in PUB-07, even if the requester's phone is elsewhere. `distanceKind=STRAIGHT_LINE` is not road distance. Actual road distances/ETAs require a route adapter, sourced and labelled. Directory presence never proves hospital suitability, capacity, admission, bed availability, verified staff affiliation or destination acceptance. Search vendor provider is undecided; Google Places is a candidate and must follow licence/field-mask/session restrictions.

**Location privacy:** Use a POST search body for exact confirmed-pickup coordinates, preventing those coordinates from being embedded in normal URL/query access logs, browser history or referer headers. Authorise the request, use `Cache-Control: no-store`, and redact request body values from telemetry.

**Data efficiency:** Directory uses restricted fields and bounded result count. Use a small on-demand search result; only fetch selected-place details on selection. Debounce/cancel abandoned typing on the client and rate-limit server-side. Place IDs and third-party content must follow the chosen vendor's retention rules; **do not design an unlimited offline Google Places cache**. Rate-card versions and static app-owned reference data can be cached subject to authorisation and expiry.

### 5.2 Admin verification and revocation

| Method + route | Purpose | Guard/result |
|---|---|---|
| `GET /v1/admin/verification/cases` | `ADM-06-01`, `ADM-07-01` | Role-limited paged queue with status, entity refs, expiry, no files by default |
| `GET /v1/admin/verification/cases/{id}` | One case | Evidence metadata + authorised short-lived retrieval links on explicit access; audit sensitive reads |
| `POST /v1/admin/verification/cases/{id}/decision` | Approve / reject / needs-changes | Actor/MFA/current version, reason, evidence; emits approved version; no automatic S3 assignment |
| `POST /v1/admin/registry-resources/{id}/suspend` | `ADM-07-02` | **Internal S3 eligibility block must commit first**; then S2 stores suspension/audit; if S2 commit fails leave S3 BLOCKED and mark pending reconciliation |
| `POST /v1/admin/registry-resources/{id}/reinstate` | Approved reinstatement | S2 verification first, then S3 explicit permit/version check; never auto-unblock because a delayed event arrives |
| `GET/POST /v1/admin/hospitals` | `ADM-15` | Verified/unverified listing decisions and audit; does not grant hospital staff membership |

Admin commands can be exposed by their rightful owning API through a secure gateway or an S4 orchestration adapter **that forwards an authenticated command to that owner**; S4 must not change S2 or S3 tables. In-flight suspension vs assignment must serialize at S3 resource gate, with existing patient-onboard assignments escalated safely rather than silently erased.

## 6. S3 — Booking & Dispatch Core API

### 6.1 Capture, review, submit and retrieve

| Method + route | Main responsibility | Required/requested fields | Response and invariant |
|---|---|---|---|
| `GET /v1/reference/transport-capabilities` | PUB-09 guided options | version or `If-None-Match` | Minimal code/label/reference values, source-backed; not automatic triage guidance |
| `POST /v1/fare-estimates/preview` | PUB-14-01 pre-submission display | Confirmed pickup/destination + per-need category/requirements/timing; no PII | Per-need `INDICATIVE_RANGE`/`INDICATIVE_SINGLE`/`FARE_PENDING` as in §6.1A; no booking created |
| `POST /v1/incidents/requests` | **Authoritative multi-need submission** `PUB-14-02` | `journeyMode`, `pickup`, `patients[]`, `destination`, `schedule?`, `hospital?`, `contactSharingNoticeAccepted`, idempotency | `incidentId`, `bookings[]` with booking IDs + `SUBMITTED`; creates one booking per patient need atomically; **not `CONFIRMED`** |
| `POST /v1/requests/reconcile` | Unknown-response reconciliation | Auth actor + original operation + key in **request body**, not URL | Stored outcome/refs or pending/not found with truthful certainty; no duplicate request |
| `GET /v1/bookings` | `PUB-27-01` | `status?`, `limit`, `cursor` | Own `BookingCard` list; exact permission check; no patient notes/contacts |
| `GET /v1/bookings/{id}` | `PUB-27-02`, `PUB-14` | Booking ID | Role-scoped detail: own pickup, clinical-source summary, destination/unknown, fare display reference, state/version, current assignment ref if any |
| `GET /v1/bookings/{id}/status` | `PUB-16`, resume | None; optional conditional GET | Tiny authoritative `BookingStatus`; no full offers/locations/contacts |
| `GET /v1/incidents/{id}/bookings` | Multi-patient incident overview | Parent incident ID | Minimal child booking IDs and independent statuses, user-scoped |
| `POST /v1/bookings/{id}/retry-search` | `PUB-25` | Reason, `Idempotency-Key`, expected version | Same booking moves to permitted matching round; never auto-create another patient need |
| `POST /v1/bookings/{id}/cancellations` | `PUB-23-01` | Stage-aware reason, expected version, key | Pre-onboard cancellation result; **reject immediate cancellation after onboard** |
| `POST /v1/bookings/{id}/journey-change-requests` | `PUB-23-02` protected path | Declared issue/request, key | Audited request/exception for qualified crew/provider coordination; not automatic clinical diversion success |
| `POST /v1/bookings/{id}/contact-changes` | `PUB-22-02` hospital mode | New duty number + department, version, actor, consent/notice | Contact version updated by creator only while permitted; assigned team notified; previous access revoked |
| `GET /v1/bookings/{id}/contact-actions` | `PUB-22`, `PRO-14-02` | Current assignment ID/generation if relevant | Small authorised dial targets with role/label **only after confirmed active assignment**, `no-store`; no call outcome |
| `GET /v1/bookings/{id}/fare` | Provider-specific fare after submission | Booking ID | Server `priceState`, winning provider/rate version, itemised known/unresolved charges; pending if unknown, never paid status |

**One canonical create command:** `/v1/incidents/requests` handles both one and several patient needs; avoid a second competing `POST /v1/bookings` that could create duplicates. Its single transaction creates incident, `N` transport needs, `N` bookings, idempotency result, source audit and outbox in S3. If a transport need is not eligible for automatic provider matching because clinical information is unknown, the result must communicate the true unresolved state and expose official help, **not** automatically label it BLS or confirmed. Subsequent matching cannot invent clinical suitability.

### 6.1A P0 fare-preview and provider-price contracts — PRD §10.2A

**Before submission:** `POST /v1/fare-estimates/preview` (S3, authenticated, **read-only calculation**, `Cache-Control: no-store`) accepts only `journeyMode`, confirmed `pickup.point`, `destination` when known, `needs[]` with `clientNeedKey` and relevant source-backed category/equipment/crew codes, and `schedule?` if needed. **No** patient name, phone, full incident description, actual payment fields or all 1,000 provider rate cards. Coordinates belong in the POST body, not URL/query logs. Client calls on entering PUB-14 or fare-relevant change, not each keystroke. A failed preview does **not** prevent urgent `POST /v1/incidents/requests` or government calling.

**Compact fictional preview example (all 3 candidates fully comparable):**

```http
POST /v1/fare-estimates/preview
Content-Type: application/json
Authorization: Bearer <token>
```
```json
{
  "journeyMode": "IMMEDIATE_ACCIDENT",
  "pickup": { "point": { "lat": 12.692, "lon": 79.976 }, "locationSource": "USER_CONFIRMED_PIN" },
  "destination": { "kind": "KNOWN_PLACE", "point": { "lat": 12.75, "lon": 80.02 } },
  "needs": [{ "clientNeedKey": "patient-1", "requirementSource": "CLINICIAN_PRESCRIBED", "category": "BLS" }]
}
```
```json
{
  "needEstimates": [{
    "clientNeedKey": "patient-1", "priceState": "INDICATIVE_RANGE", "currency": "INR",
    "minAmount": "1200.00", "maxAmount": "1500.00", "pricedOrganisationCount": 3,
    "asOfUtc": "2026-11-11T06:00:00Z", "disclaimerCode": "ELIGIBLE_BATCH_ONLY_NOT_ASSIGNED"
  }]
}
```

Fictional sample coordinates and prices are **not** a certified exact 10-km route; server must obtain an actual routed distance for pricing. Eligibility is S3-controlled; the preview is **not** vehicle assignment or an immutable price promise. A current bounded candidate batch with one priced organisation returns `INDICATIVE_SINGLE` + its amount; any candidate with non-comparable/missing complete pricing, legal uncertainty, route failure, unknown relevant requirement or destination returns `FARE_PENDING` with `reasonCode`, not fabricated min/max. Do not expose the candidate provider identities/price list or unassigned precise fleet GPS to the requester. For multiple patients return one independent `needEstimates[]` item per need and no combined total by default. Use a signed/context-bound opaque preview reference only if necessary to reconcile what was actually displayed; it conveys no price agreement or booking authority.

**After commitment or quote:** `GET /v1/bookings/{id}/fare` returns `priceState=PROVIDER_RATE_ESTIMATE`, `PROVIDER_QUOTE`, `AGREED_TERMS` with winning provider/version, known line items, unresolved permitted extras, currency, source/terms hash and `asOfUtc`; or `FARE_PENDING` with an accurate reason. Never send other providers' tariffs, patient details, payment flags or other booking information in this DTO. All money JSON fields are decimal strings. Revalidate winning tariff/legal version at final assignment; stale quote revisions and material repricing need fresh disclosure/consent where feasible, never silent acceptance.

**Error/status rules:** `FARE_PENDING` is a **successful preview outcome**, not an emergency-booking failure. Version-sensitive commands may return `TARIFF_VERSION_STALE` (`409/412`), `PRICE_TERMS_CHANGED` (`409/412`), `QUOTE_VERSION_SUPERSEDED` (existing), or `REGULATORY_REVIEW_REQUIRED` (`422` where legally scoped operation needs approval). Never trust client-supplied min/max, pricing compliance claims or provider eligibility.

**Efficiency:** price only S3's bounded, deduplicated **eligible organisation** batch, reuse common pickup→destination road-distance work, receive only narrow/versioned S2 facts. Avoid 1,000 independent route lookups or dumping rate cards to Angular. Measure p95/p99, request bytes and accuracy. Full calculation and legal applicability are specified **once** in PRD §10.2A.


### 6.2 Example — one combined PUB-08 page, two distinct patient needs

```http
POST /v1/incidents/requests
Authorization: Bearer <access-token>
Idempotency-Key: 7d3a09d4-6f73-4e18-9682-8f37bfa92631
Content-Type: application/json
```
```json
{
  "journeyMode": "IMMEDIATE_ACCIDENT",
  "pickup": {
    "point": { "lat": 12.937, "lon": 80.209 },
    "landmark": "Example junction",
    "locationSource": "USER_CONFIRMED_PIN",
    "confirmedAtUtc": "2026-11-10T17:50:00Z"
  },
  "patients": [
    {
      "clientNeedKey": "patient-1",
      "observedSituation": "Injured in accident",
      "requirementSource": "UNSURE"
    },
    {
      "clientNeedKey": "patient-2",
      "requirementSource": "CLINICIAN_PRESCRIBED",
      "category": "ALS",
      "clinicianNote": "Ambulance capability stated by treating clinician"
    }
  ],
  "destination": { "kind": "UNKNOWN" },
  "contactSharingNoticeAccepted": true
}
```
```http
HTTP/1.1 201 Created
Location: /v1/incidents/00000000-0000-4000-8000-000000000200/bookings
```
```json
{
  "incidentId": "00000000-0000-4000-8000-000000000200",
  "bookings": [
    { "clientNeedKey": "patient-1", "bookingId": "00000000-0000-4000-8000-000000000201", "status": "SUBMITTED", "version": 1 },
    { "clientNeedKey": "patient-2", "bookingId": "00000000-0000-4000-8000-000000000202", "status": "SUBMITTED", "version": 1 }
  ]
}
```

**Validation:** The number entered in the PUB-08 UI must equal the deliberate count of distinct patient entries submitted; no dummy patient objects auto-filled as ALS/BLS. The client supplies a stable local key for each person, enabling reconciliation without patient names. S3 validates each requirement independently. Requester cannot assert confirmed destination acceptance merely by selecting a nearby hospital. `SUBMITTED` means **only that S3 persisted requests**, not that dispatch, notification or assignment succeeded. Fictional coordinates, IDs and text above are examples; clinical category nomenclature and attribution need verified pilot taxonomy.

### 6.2A Hospital-assisted variation — explicit creator, duty contact and receiving attestation

This is the **same** S3 create endpoint, with fields validated according to journey mode, not a second hospital booking API or staff portal. Sample fragment within `POST /v1/incidents/requests`:

```json
{
  "journeyMode": "HOSPITAL_ASSISTED_SCHEDULED",
  "hospital": {
    "pickupHospitalRef": "external-directory-ref-or-manual",
    "wardOrGate": "Emergency entrance",
    "dutyContact": { "phone": "+914400000000", "label": "Duty desk", "department": "Emergency" },
    "receivingAcceptance": { "status": "PENDING", "source": "CREATOR_REPORTED" }
  },
  "schedule": { "localDateTime": "2026-11-12T09:30:00", "timeZone": "Asia/Kolkata" }
}
```

*Fragment only: pickup, patient needs, destination, authentication and notice fields remain required as applicable. Phone/address values are fictional.* S1 identity from authentication is `creatorUserId`; it **must not be taken from request body**, and the duty contact is a separate user-entered phone number with disclosed assignment-scoped access. A `CONFIRMED` receiving-acceptance value, if later reported, must be labelled **creator/staff-reported**, not independently hospital-verified. An actual planned transfer must satisfy verified timing/destination policy; no user-selected hospital confers hospital-wide staff access.

### 6.3 Provider discovery, offers and inbox

| Method + route | Task | Minimal input/output | Rule |
|---|---|---|---|
| `GET /v1/bookings/{id}/discovery` | `PUB-15-01` | Eligible approximate provider cards, valid sourced ETA/updatedAt or explicit `null`, bounded cursor; optionally map view query | Do not expose exact unassigned fleet position, phones, clinician/private notes |
| `GET /v1/provider/inbox` | `PRO-08`, `PRO-21-01` | Own org scope, `type`, `limit`, cursor; rows: task ID, linked offer/quote invitation, expiry, coarse pickup, required category | Organisation/role-scoped; *persisted inbox*, not inferred push arrival |
| `GET /v1/provider/offers/{offerId}` | `PRO-09` | Versioned current offer summary, status, deadline, own-eligible candidate refs as needed | No patient name/requester/duty phone before assignment |
| `POST /v1/provider/offers/{offerId}/decline` | Decline | Reason code?, key, expected offer version | S3 marks declined then may continue same booking/round |
| `POST /v1/provider/offers/{offerId}/accept` | `PRO-10-01/02` **atomic assignment candidate** | Nominated verified `vehicleId`, crew IDs + current readiness references, key, offer version | S3 checks actor role, expiry, clinical floor, S3 gate, shift/current readiness, overlap and **commits** or returns `LOST_RACE`/conflict; never a pending confirmed result |
| `GET /v1/provider/assignments` | `PRO-13` | Own org/assigned crew, bounded date/status/cursor | Minimal assigned cards with current stage, no unrelated provider fleet |
| `GET /v1/provider/history` | `PRO-18` | Own org/assigned crew, `kind=TRIP\|QUOTE\|OFFER`, bounded period/cursor | Small historical cards; on-demand detail, no external payment records |
| `GET /v1/provider/assignments/{id}` | `PRO-14` | Assigned trip detail and current assignment generation | Only current authorised actors; contacts on separate guarded endpoint |
| `POST /v1/provider/resources/{resourceId}/readiness` | `PRO-06-02`, `PRO-16` | Readiness state/reason, attester ref, expected version, key | S3 records authorised readiness, not S2 document verification; never make unverified vehicle bookable |
| `GET/POST /v1/provider/crew-shifts` | `PRO-05-02` | Own org, bounded schedule windows, crew/vehicle refs | S3 live roster/current readiness; no overlapping crew availability promises |
| `GET/POST /v1/provider/coverage-windows` | Operational service areas | Own org, time and category scope | S3 dispatch-operational coverage; S2 remains master evidence owner |

**Accept result — only from S3 commit:**

```json
{
  "outcome": "ASSIGNED",
  "bookingId": "00000000-0000-4000-8000-000000000201",
  "status": "CONFIRMED",
  "bookingVersion": 9,
  "assignmentId": "00000000-0000-4000-8000-000000000301",
  "generation": 1
}
```

On a competing acceptance, use `409 LOST_RACE` with no assignment ID, contact or patient data. On an attempt where readiness cannot be established, return explicit failure/pending required action **without** `CONFIRMED`. Don't hold DB locks waiting for the driver to press a button; readiness attestations are submitted earlier/safely and revalidated during commit. Driver interaction while moving is prohibited by the workflow.

### 6.4 Scheduled rate-card and custom quotation flows

| Method + route | Task | Minimal request | Response / rule |
|---|---|---|---|
| `GET /v1/bookings/{id}/quotes` | `PUB-17/18` | Bounded list | Only valid/current provider `QuoteSummary` and statuses; current quote IDs/versions/expiry |
| `GET /v1/bookings/{id}/quotes/{quoteId}/revisions/{revisionId}` | Quote details | ID | Itemisation, capability, expiry, terms source/version/hash; no competitor internal notes |
| `GET /v1/provider/quotation-invitations/{id}` | `PRO-11` | Own org scope | Deadline, coarse necessary route, category and terms basis; no patient contact |
| `POST /v1/provider/quotation-invitations/{id}/decline` | Provider action | reason?, version, key | Invitation declines, remains distinct from dispatch-offer acceptance |
| `POST /v1/provider/quotation-invitations/{id}/quotes` | `PRO-11-01` | Itemised components, category/equipment/crew, pickup commitment, currency, amount, expiry, terms, key | Created quotation and immutable revision with validation; **no vehicle booking** |
| `POST /v1/provider/quotes/{quoteId}/revisions` | `PRO-11-02` | Current version + full revised items/terms, key | New revision, old revision remains historic; selection affected by changed terms and expiry |
| `POST /v1/bookings/{id}/quote-selections` | `PUB-18-02` | `revisionId`, expected booking/quote version, accepted terms hash, key | `AWAITING_PROVIDER_CONFIRMATION`, **not** `CONFIRMED`; separately triggers final-confirmation inbox/push |
| `GET /v1/provider/selected-quote-actions/{id}` | `PRO-12` | Own selected provider | Selected immutable quote revision, deadline, future slot and requirements; no other provider quote disclosure |
| `POST /v1/provider/selected-quote-actions/{id}/confirm` | Final scheduled reservation | Vehicle/crew, validated future readiness/shift slot, expected version, key | S3 exclusive future reservation; only on transaction success `CONFIRMED` (scheduled, **not en route**) |
| `POST /v1/provider/selected-quote-actions/{id}/decline` | Cannot commit | Reason, version, key | Selection fails; requester can choose a still-valid quote explicitly |
| `POST /v1/bookings/{id}/rate-card-terms/accept` | Approved rate-card path | Approved fare/version/terms and explicit requester agreement, key/version | User accepted commercial terms; provider still must commit specific future vehicle/crew and readiness before `CONFIRMED` |
| `POST /v1/provider/rate-card-assignments/{offerId}/confirm` | Approved rate-card final assignment | Eligible vehicle/crew and future slot, key/version | S3 commits future reservation only if all policy/price/role requirements met |

**Pricing rule:** Decimal monetary fields use strings such as `"amount":"7500.00","currency":"INR"`, including provider itemisation and permitted inclusions/exclusions. The API **must not** expose payments, `isPaid`, `upiTransactionId`, QR code generation, deposits collected, receipts, refunds or payout reconciliation. Prices are estimates/provider quotes/accepted terms for **direct** settlement outside the platform. Scheduled custom-quote invitation is unique per provider **organisation per round**, not one per ambulance; independent providers do not receive competitors' private quotes. Quotes are immutable by revision, and a requester selection locks **one** current version pending provider final confirmation. A selected quote **is not** an ambulance or a held resource; competing quotes close only after the winner's S3 assignment commits.

### 6.5 Trip milestones, active location and contacts

| Method + route | Task | Required data | Guard/output |
|---|---|---|---|
| `POST /v1/provider/assignments/{id}/milestones` | `PRO-15-01/02` | `milestone`, `expectedBookingVersion`, `generation`, `Idempotency-Key`, optional structured receiving details where relevant | Explicit authorised crew action, exact server transition + small `status/version`; GPS cannot submit a milestone |
| `GET /v1/bookings/{id}/trip-status` | `PUB-21` | none | Stage/version, assignment/generation, last accepted fix with captured/received times/accuracy and stale flag when permitted; no history |
| `GET /v1/provider/assignments/{id}/gps-status` | `PRO-22` | none | Last upload/acceptance timestamp, permission/account scope, backend stale/error state |
| `POST /v1/provider/assignments/{id}/location-fixes` | `PRO-22-01` | generation, sequence, lat/lon, accuracy metres, `capturedAtUtc` | Current assigned device/role only; `200` only on **validated, persisted** live-fix acceptance; `202` only if durably queued for future validation and **not yet considered fresh**; tiny ack and no patient/route/contact data |
| `POST /v1/provider/assignments/{id}/location-fix-batches` | `PRO-22-02` reconnect | Small bounded ordered fixes, original timestamps, generation | Valid permitted history may be accepted without making stale samples live; no automatic catch-up flood |
| `POST /v1/provider/assignments/{id}/withdrawals` | `PRO-17-01` | Reason, stage, key/version | Before onboard, closes that assignment and moves **same booking** toward replacement; after onboard protected path only |
| `POST /v1/provider/assignments/{id}/incidents` | `PRO-17-02` | Operational issue category, minimal notes, key | Opens protected clinical/provider incident workflow without auto-cancellation |
| `GET /v1/provider/assignments/{id}/call-targets` | `PRO-14-02` | Current assignment generation | Current assigned team only; primary duty contact in hospital mode, labelled backup/creator where authorised, no-store |

**GPS upload example:**

```http
POST /v1/provider/assignments/00000000-0000-4000-8000-000000000301/location-fixes
Authorization: Bearer <driver-token>
Content-Type: application/json
```
```json
{ "generation": 1, "seq": 105, "lat": 12.937, "lon": 80.209, "accuracyM": 12, "capturedAtUtc": "2026-11-10T18:02:00Z" }
```
```json
{ "accepted": true, "lastAcceptedSeq": 105 }
```

For GPS, `seq` is short and explicitly documented instead of verbose `sequenceNo`. A `200 accepted:true` requires validation and commit of the latest accepted fix; if S3 durably queues a fix for later assessment with `202`, respond with `state: PENDING_VALIDATION` and do **not** advance the server freshness clock or declare the new point live. The server associates the device/assignment from the authenticated token and route; **client cannot choose which other user's assignment it tracks**. Server records received time separately, checks current generation and rejects invalid physical jumps/suspect accuracy under reviewed thresholds. Expired or replaced assignment gets `403 ASSIGNMENT_ACCESS_REVOKED`/`409 GENERATION_MISMATCH`. Network recovery may batch only still-permitted samples with original capture times; never present those as the current location. No general history download in active-trip display.

**Trip transition list:** `CONFIRMED → EN_ROUTE_PICKUP → AT_PICKUP → PATIENT_ONBOARD → EN_ROUTE_DESTINATION → AT_DESTINATION → HANDOVER_COMPLETED → COMPLETED`, with separate documented exceptions and status guards. `AT_DESTINATION` never means handover. Only authorised crew, safely stopped, may attest receiving person/department/time where relevant. Pre-onboard provider failure emits an assignment closure and `REPLACEMENT_SEARCH`; `PROVIDER_CANCELLED` remains an event/reason, not an invented terminal booking state. After patient onboard, a normal one-tap cancel is forbidden.

### 6.6 Dispatch eligibility, policy and cross-service admin commands

| Route (S3) | Caller | Contract |
|---|---|---|
| `POST /internal/v1/dispatch-eligibility/blocks` | S2 verified service credential | Resource key, S2 evidence version, operation ID and reason; **commits gate BLOCKED first**, returns S3 block version; idempotent; no untrusted bypass |
| `POST /internal/v1/dispatch-eligibility/permits` | S2 after verified reinstatement | Current approved evidence hash/version, expiry, validation; S3 may permit only if still safe; no auto-unblock from delayed event |
| `GET /internal/v1/dispatch-eligibility/{resourceKind}/{resourceId}` | S2/S3 internal | Compact gate status/version; internal auth/audit |
| `GET /v1/admin/dispatch-policy` | Role+MFA approved Admin | Current pilot config/version; no other provider data |
| `PATCH /v1/admin/dispatch-policy` | `ADM-08-02` | Allowlisted configurable search/offer/ETA/freshness parameters, reason, expected version; auditable; **no fabricated global 15/30 km rule** |
| `GET /v1/admin/resources/status` | `ADM-12` | Bounded, role-scoped readiness/stale state and as-of; no default patient/location dump |
| `GET /v1/admin/bookings/{id}/current` | `ADM-03/05` | S3-authoritative current booking/assignment/readiness and GPS freshness; purpose/scoped access; redacted by default |

**Revocation race contract:** In a suspension operation, do not report fully suspended until S3 block has committed and S2 master status has been updated; if the latter fails, expose `BLOCKED_IN_DISPATCH_PENDING_REGISTRY_SYNC` as an *operational reconciliation state*, not a new booking status. Existing active assignments trigger explicit at-risk exception handling, not silent dismissal of an onboard patient. Stale allow events cannot reopen a blocked gate. Admin role revocations through S1 must prevent future privileged commands even if an old screen/token remains open; fail closed if current permission truth cannot be checked.

## 7. S4 — Operations & Audit API

| Method + route | Task | Request filter | Safe minimal response |
|---|---|---|---|
| `GET /v1/admin/operations/summary` | `ADM-02` | Pilot region, timeframe | Aggregated counts by committed state, `asOfUtc`, `lastSyncUtc` and `lagStatus`; no patient fields |
| `GET /v1/admin/operations/live` | `ADM-03-01/02` | Status/region/cursor | Paged small operational cards, exception flags, as-of lag; labels projection vs S3 truth |
| `GET /v1/admin/bookings` | `ADM-04` | Booking ID, region/status/date/provider, cursor | Paged `ops.booking_summaries`; mask sensitive refs, report projection freshness |
| `GET /v1/admin/bookings/{id}/events` | `ADM-05-01` | Cursor, limit | 20–50 small indexed event rows ordered by stable source/time/ID tuple, no evidence blobs |
| `GET /v1/admin/audit/events` | `ADM-05-02`, `ADM-14` | Bounded actor/event/outcome/date filters | Paged committed event history with source, UTC and ingestion-lag metadata |
| `GET /v1/admin/notifications` | `ADM-13-01` | Booking/invitation/date and cursor | Distinguish persisted inbox, push attempted, external accepted, device received/read **only if proven**, actual provider response |
| `GET /v1/admin/exceptions` | `ADM-13-02` | Active kind/severity/time | Paged notification timeout, stale GPS, cancelled/replacement, provider ineligible issues |
| `GET /v1/admin/security/access-events` | `ADM-14` | Narrow date/actor/purpose | Masked role-scoped access audit and denial events; record each sensitive read |
| `GET /v1/admin/risk-signals` | `ADM-11` | Region/date/type, page cursor | Evidence-linked repeat-cancellation or safety flags **for human review**; no automatic government emergency denial |
| `GET /v1/admin/pricing/oversight` | `ADM-09` | Organisation/quote/rate-card filters | Approved rate-card version references and provider-quote dispute metadata; no money ledger or payment outcome |
| `POST /v1/complaints` | `PUB-28`, `ADM-10` intake | Reporter inferred from auth, booking ref, issue type, limited description/evidence refs, key | Case ID/status; **not** automatic refund, financial outcome or independent clinical finding |
| `POST /v1/complaint-evidence/uploads` | Complaint attachment upload | Content type, size, digest, reason; S4 scoped actor | Short-lived private upload instruction, quarantine/scanning; separate from S2 verification uploads |
| `GET /v1/admin/complaints` | `ADM-10` | Filter/status/cursor | Queue cards, no evidence files by default |
| `GET /v1/admin/complaints/{id}` | Investigator | Case metadata and permitted evidence lookup on explicit request; audited access |
| `POST /v1/admin/complaints/{id}/actions` | `ADM-10-02` | Reason, outcome, current version, key | Audited investigation action/version; no rewrite of original source events |
| `POST /v1/provider/complaints/{id}/responses` | Permitted provider case response | Own organisation-linked case, response, actor, key/version | Audited case response; no access to other organisations or unnecessary patient evidence |
| `GET /v1/admin/reports/operations` | `ADM-17` | Bounded date/region/report type | Pre-aggregated metrics and `asOfUtc`, never entire event ledger/financial settlement |
| `POST /internal/v1/audit/ingest` | S4 internal projector adapter | Authenticated source event batch (stable source+event IDs), bounded size | Idempotent acceptance/checkpoint; not available via public gateway |

**Two read modes:** S4 historical search/operational projection is **eventually consistent** and always displays a source/as-of/lag indicator. A separate `GET /v1/admin/bookings/{id}/current` from **S3** gives authoritative current booking state when an admin needs certainty. Never present S4's delayed projection as proof that a provider has just been assigned, a call connected or a payment arrived. Cross-source event delivery may reorder; the source version/ID and ingestion time remain visible. Search/query access is tenant/role/purpose filtered and audited, with strict data retention and export policy pending review.

**No OpenSearch in P0:** PostgreSQL B-tree/GiST indexes, narrow S4 summary tables, keyset cursors, and limited audited event queries are sufficient as an initial design subject to load tests. No raw cross-service joins from Admin, no `SELECT *` histories, no broad identifiable user-search endpoints without authorised purpose.

## 8. Real-time and push contract

### 8.1 Interactive subscription

- **Candidate transports:** authenticated SignalR over WebSocket/other supported transport for active views, with REST reconciliation; exact hosted endpoint is a service-specific transport setting (e.g., S3 `/v1/realtime/hub`, S4 `/v1/admin/realtime/hub`). S3 owns authoritative booking/offer/assignment channels. S4 sends **projection update notifications**, not truth of a just-committed booking.
- Authorise every subscription by current account, organisation, booking and **assignment generation**. Recheck privileges on reconnect and significant revocations; remove former provider subscriptions promptly. Do not broadcast exact fleet locations globally. Only allow one relevant live feed per viewed scope/session, multiplex when appropriate.
- Canonical small event hint:

```json
{ "type": "BOOKING_CHANGED", "bookingId": "00000000-0000-4000-8000-000000000201", "version": 9 }
```

- Version hints are **not** confirmations by themselves: if newer than local version, fetch the relevant small authoritative status; if out of order/duplicate, ignore or reconcile. On version gap/socket restart/session resume, fetch one scoped snapshot before showing definitive state. For a map being actively viewed and authorised, a small accepted GPS-fix delta can carry position/timestamp/accuracy/sequence, bounded to active assignment, to avoid one REST GET for every fix.
- Background/signed-out clients do not hold a permanent connection. No high-frequency polling to compensate for absent websocket when app suspended. Keep server-appropriate ping/reconnect health settings; cannot disable keepalives simply to reduce bytes.

### 8.2 Notifications and durable inbox

1. W1 creates/uses a **durable organisation or assignment-scoped inbox** entry in S3 for *each distinct actionable* offer/quote/final-confirmation request. Outbox event and inbox state are separate from push delivery.
2. FCM/APNs push carries only opaque `taskId`, `type`, `version`, optionally non-sensitive `expiresAtUtc`; **no phone, patient name, medical notes, location history or full booking**.
3. Collapsible messages may be used only for **replaceable status-sync hints**, not as the sole record of a distinct offer/invitation; keep all actionable items in persistent inbox and require authoritative fetch upon tap. FCM does not guarantee ordering or delivery.
4. Notification evidence states are distinct: inbox persisted, push attempt started, external provider accepted, device acknowledged if actually known, opened/read if authenticated app recorded, provider responded, S3 booking confirmed. Do not invent intermediate success.
5. On resume or deep link: validate authenticated role and live deadline, then GET the specific current inbox/offered resource. Expired or revoked tasks cannot be acted on even if a push arrives later. Always communicate honest no-provider and call-112/locally-108 options on public failure screens.

### 8.3 Event envelope and source audit

```json
{
  "eventId": "00000000-0000-4000-8000-000000000401",
  "originService": "S3",
  "aggregateId": "00000000-0000-4000-8000-000000000201",
  "aggregateVersion": 9,
  "eventType": "BOOKING_CONFIRMED",
  "correlationId": "01-example",
  "actorRole": "PROVIDER_COORDINATOR",
  "occurredAtUtc": "2026-11-10T18:04:00Z",
  "outcome": "COMMITTED",
  "previousState": "AWAITING_ACCEPTANCE",
  "newState": "CONFIRMED",
  "payloadVersion": 1
}
```

Envelope includes actor/service reference, booking/incident/assignment where needed, classification and reason code when applicable; **not** full patient/contact/OTP/GPS trail. Write origin `audit.source_events` + outbox in the **same transaction** as business change. Publish at least once; S4 deduplicates by `(originService,eventId)`, processes aggregate versions safely and shows `ingestedAtUtc` and lag. Cross-service arrival order is not assumed. Audit of denied/failed sensitive accesses may use a separate truthful failure record; no falsely committed business outcome. W1 uses bounded due-job claims (`FOR UPDATE SKIP LOCKED` with leases), retries and dead-letter visibility; it does not invent exactly-once external push delivery.

## 9. Authorisation and sensitive-field visibility

| Data/action | Public creator (OTP) | Unassigned provider | Assigned owner/coordinator | Assigned driver/crew | Restricted Admin |
|---|---|---|---|---|---|
| Official 112/eligible 108 native dialler | **No OTP needed** | N/A | N/A | N/A | N/A |
| Own booking and quote status | Own only | Offer's permitted subset | Own assigned/organisation scope | Own assignment | Reason/role scoped |
| Pre-assignment invitation | No secret fleet details | **Coarse** pickup and required support | Own org | Only if delegated | Audited operational review |
| Exact pickup/destination and minimum patient transport instruction | Own booking | **Only minimum needed to decide/quote**, no unnecessary identifying detail | Current winner only | Current assigned trip only | Documented purpose only |
| Patient name/notes/report files | Avoid collecting except necessary | **Never** | Narrow minimum after assignment | Narrow minimum after assignment | Explicit privileged purpose |
| Creator/hospital duty phone | Own relevant supplied info | **Never** | Post-confirmed current assignment only | Post-confirmed assigned trip only | Explicit audited justification |
| Exact driver live fix | Current authorised assignment only | **Never** | Own active assigned work | Own current assignment | Restricted operational purpose + freshness |
| Provider verification evidence | No | Own org only | Own org where authorised | Only relevant operational state | Verified reviewer, audited file access |
| Final booking confirmation | Read server state | No authority from notification | **S3 transactional command only** | Read or readiness attestation | Observe only, cannot fake |
| Completion/handover | Read crew-reported state | No | Scope-limited authorised actions | Explicit assigned crew attestation | Observe/report incidents; no invented milestone |

**Every endpoint must implement object-level authorisation and field-level projection** based on server-owned membership/assignment-generation. UI hiding is not security. The original provider loses access after its assignment is withdrawn/replaced. Medical/legal policy determines retention, key management and evidence rights; no fixed retention or diagnosis assumptions are fabricated. Contact retrieval uses `Cache-Control: no-store` and is not part of pre-assignment push, searchable audit indexes or generic list rows. After logout/revocation close sockets, clear permitted private local data, and disallow refresh from stale permission grants. External phone call logs cannot be erased by the platform.

## 10. Low-bandwidth client/API operation by journey

| Journey/action | First load | Subsequent behaviour | Never download/send |
|---|---|---|---|
| Signed-out Home / Government Help | Local app strings + emergency number config bundled | No S1–S4 API; no maps or GPS required | Complete provider directory, images, login, analytics SDK to enable calling |
| Private Home after login | `GET /me` + at most one narrow active booking summary as needed | Prefetch only next likely lightweight screen; stop idle polling | Full fleet, historical trips, GPS traces, all quotes |
| PUB-07 pickup | GPS/locale and map only if used | Debounced Places, manual fallback, confirm pin; fetch selected-place detail once | Unneeded photos, reviews, street imagery, all nearby hospitals |
| PUB-08 shared capture | Locally rendered fields and reference codes | Nearby hospitals **on demand** using confirmed pickup; no API call on +/- count edit; no draft keystroke sync | Auto-classified ALS/BLS, repeat lookup on unrelated local state changes |
| PUB-14 submit | One compact, validated incident command | Same-key reconciliation if unknown; show authoritative status | Multiple POSTs per patient or duplicate retry with new key |
| Booking search | One small status snapshot then live only while viewed | Small version hints; resync on gap; official help always visible | Full provider GPS or repeated giant candidate arrays |
| Scheduled quotes | Current summaries first | Detail/itemisation for compared quotes; targeted live hints | All historical revisions/competitor-private notes in initial list |
| Assigned trip | One trip status snapshot and latest fix | Authorised live deltas; map only if opened; freshness on every marker | All route history or patient file in each tick |
| Driver GPS | Tiny location-only authenticated request | Approximately 10–30 s when viable, adaptive without hiding stale; small bounded recovery batch | Provider/booking entire graph, patient phone, photo, routing polyline |
| Admin Live/History | Small filtered summary or first event page | Server-side filter+keyset, subscribed deltas while page open | All bookings/years of events/attachments in browser |

**No blind frontend networking:** Use request cancellation (`AbortController`/Angular/RxJS switchMap where suitable) for superseded search requests, prevent duplicate concurrent identical GETs, debounce text input, use safe coalescing and cancel unnecessary subscriptions. Do not cancel a submitted **command** and presume it was not processed; reconcile by idempotency. `GET` caching with ETag is reserved for permitted versioned reference/status data; avoid caching phone, medical notes or exact live location. Query data must be fetched **only for the active screen/role** and not merely because a shared Angular service was instantiated.

**What this document cannot shrink:** Downloaded APK/AAB/installed WebView runtime, bundled font/icon libraries, Google native Maps SDK, Angular chunks and initial Admin HTML/JS are **build/dependency concerns**. The technical implementation plan must specify bundle analysis, tree shaking, feature lazy loading, reduced icon/fonts/assets, release AAB/APK measurement and low-end Android cold-start tests. API minimisation reduces *runtime network transfer* but does not automatically reduce package size.

## 11. Performance budgets and measurement gates

**All numbers here are proposals to verify, not guarantees or currently achieved results.** Safety/freshness, version checks, eligibility and reliable notification authority take precedence over shaved bytes. A 10-second push from an unreliable app is not safer because its response is small.

| Metric | Initial engineering goal / evidence | Measurement scope |
|---|---|---|
| Normal private booking through server acknowledgement | **≤ 500 KB p95** combined first-party API request/response traffic (Architecture v2.1 proposal) | Excludes Maps/Places/OTP delivery; capture true transferred bytes, retries, compression and TLS overhead where measurable |
| Active driver location upload | **≤ 1 MB/hour p95** first-party upload/response traffic during a permitted trip (Architecture proposal) | Excludes map tiles; include request overhead and reconnect batches, not JSON body alone |
| Ordinary API server processing | **p95 < 2 seconds** (PRD planning target) | Distinguish internal processing from mobile network/routing/SMS and cold starts |
| Indexed hot query | Investigate **~100–250 ms p95** S3/S4 DB point/list reads (Database Design proposal) | Benchmarked with realistic traffic, cold cache, regional skew and pool wait |
| Transactional assignment | Investigate **~300–500 ms p95** DB portion under pilot-like concurrency (Database Design proposal) | Lock wait and safe conflict outcomes; not a promise to confirm within 500 ms end to end |
| GPS freshness | Aim for existing **~10–30 s** active-trip reporting where device/network permit | Source capture time, server received time, last accepted, stale threshold and battery |
| Maps / Places | **No made-up MB limit** before device/vendor POC | Total on-device cellular bytes for fresh map, revisit, repeated panning, search abandon and selection |
| Admin Web | Define small first-page bytes and responsive p95 queries via seeded-load evidence | 100k/1m/10m event seed, purpose-restricted filters, projector lag, reconnect bytes |
| App package / web initial JS | Budget to be **defined after release-build POC**, not asserted from API schema | Installed app/AAB download size, APK bytes, p50/p95 cold start, Admin JS transfer, memory use |

### 11.0A Illustrative **per-endpoint** payload investigation budgets

These are starting targets for **compressed first-party response bodies** on realistic pilot data; not hard API limits, measured achievements, or an excuse to omit necessary evidence. Real on-device traffic additionally includes request bodies, headers, TLS, retries, websockets and Maps/Places.

| Endpoint/view | Starting response-body budget to investigate | Restriction |
|---|---:|---|
| `GET /v1/me` | ~1 KB | Masked phone, account/locale/session version only |
| `GET /v1/bookings/{id}/status` | ~1 KB | Status/version/next action, not full booking/history |
| `GET /v1/bookings?limit=20` | ~8–12 KB | 20 short card rows; no medical/contact/location payload |
| `POST /v1/fare-estimates/preview` | Small per-need result; initial byte budget to be measured | No provider tariff catalogue, GPS, contact, full patient history or routing polyline |
| `POST /v1/hospitals/nearby-search` | ~8–12 KB for bounded nearby set | Plain text/address, provenance and correct distance kind; no photos/reviews |
| `GET /v1/provider/inbox?limit=20` | ~8–12 KB | Coarse offer/invitation summaries, server expiry/source |
| `GET /v1/bookings/{id}/trip-status` | ~2 KB | One current authorised fix; age/accuracy and source |
| `POST /v1/provider/assignments/{id}/location-fixes` | ~0.25 KB response | Small validation ack, not full updated trip |
| `GET /v1/admin/bookings/{id}/events?limit=20` | ~12–20 KB | Indexed 20-row timeline with source/time; no evidence files |

If a legitimate itemised provider quote, clinical requirement, phone consent or correct state requires more bytes, **correctness wins**. Compare payload sizes using serialised real DTO fixtures and real transferred bytes, adjust budgets after POC, and alert on unexplained growth. Pagination and lazy details prevent a single very large list response; they are not arbitrary truncation of clinically required inputs.

### 11.1 Cost-effective measurement implementation

- API telemetry: endpoint route template (not raw URL with sensitive values), response status, bytes in/out, time to first byte, DB time, external routing latency, retry/idempotency replay rate, pool wait, p95/p99. Aggregate without phone/clinical/raw GPS field values.
- Mobile: actual Android cellular counters / controlled network proxy per app build, separate first-party HTTP, Places/Maps SDK, FCM where measurable, assets/updates and test phone's OS/background traffic. Include no-map vs map-on journey and an hour of tracking with screen locked and device power management.
- Admin: bundle/network waterfall, connection count, stale feed recovery, paged event search, projected lag, CPU/memory, returned row/byte count and LCP/interaction responsiveness.
- Backend: PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` for real parameter distributions, indexed keyset reads, clinical/road feasibility shortlist cost, producer/worker backlog, S4 event lag and `RESOURCE_CONFLICT`/`LOST_RACE` concurrent stress. Baseline before tuning.
- Test no first-party dependency for signed-out dialler; offline/2G-like latency/weak 4G; request ACK loss; stale offer/quote versions; suspended eligibility race; background GPS/permission revoked; offline batches; S4 replay; retention/authorisation; no-provider government fallback.
- Performance experiments must compare real transfer *and* correctness. Reject optimisations that increase missed offers, hide stale GPS, reveal PII, delay urgent official help, double-book vehicles or mask uncertain submission.

### 11.2 Data structures and algorithm choices, with evidence rules

| Hot operation | Suitable structure/algorithm | Why / caveat |
|---|---|---|
| Phone identity lookup | Unique keyed HMAC + PostgreSQL B-tree | Efficient equality lookup without plaintext phone scanning; secret management essential |
| Booking list / audit history | Composite B-tree + **keyset cursor** | Avoid giant `OFFSET`; enforce stable ordering and server-scoped filters |
| Verified regional candidate discovery | PostGIS GiST geographic prefilter + exact coverage/capability/readiness predicates + **bounded top-K road routing** | Road ETA from routing adapter, not straight-line; clinical/coverage conditions never dropped for speed |
| Active assignment location | Single latest fix keyed by assignment generation | O(1)-style indexed row retrieval, not a history scan or literal latency guarantee |
| Active vehicle/crew exclusivity | Unique current claims + `tstzrange`/GiST exclusion protected reservations + deterministic lock order | Avoid assignment race; transaction is source of truth |
| Due notification jobs | Partial indexed `(nextAttempt, id)` + bounded `SKIP LOCKED` leases | At-least-once delivery, idempotent handlers; no exactly-once FCM claim |
| Live updates | Server version/monotonic aggregate sequence + scoped delta | Ignore stale duplicates and fetch only on missing version; separate event time from ingestion time |
| Autocomplete | Client debounce/cancel + narrow server-side search and provider field masks | Do not call external vendor for every keystroke or return business metadata not displayed |
| Admin summary | S4 incrementally projected, purpose-filtered narrow rows | Current state may lag; authoritative S3 read when required |

Do not use algorithmic complexity notation as a latency promise. Added caches, indexes, queues, partitions and microservices have write/operational cost; introduce only with measured benefit. Prefer one small, correct indexed request to several repeated service hops; keep external routing/SMS outside DB locks.

## 12. Security, abuse and privacy contract gates

1. **S1:** OTP codes never in logs/events or return payloads; rate-limit phone/device/IP patterns; session revocation; admin MFA; refresh-token rotation. A person selecting a hospital does not become hospital staff.
2. **S2:** Enforce owner org scope; evidence uploads private and scanned; regulatory/clinical approval is performed by authorised human reviewer, not implied from submitted documents.
3. **S3:** Every critical POST checks OTP-authenticated creator or currently authorised provider member; current resource/clinical gate+readiness+exclusive reservation; never trust client-supplied role, clinician status, confirmed booking status, fair ETA or patient diagnosis. Use audit/outbox; recheck current assignment generation on location/contact reads.
4. **S4:** Limit admin filters, views and exports by current MFA role and documented purpose; log privileged reads and denials. Event history is append-only at source; do not expose raw source journal to arbitrary dashboard users.
5. **All:** Validate input length and nested array sizes to prevent overlarge requests; reject client-provided `createdBy`, `providerVerified`, `isConfirmed`, `isPaid`, `gpsFresh`, `callConnected` or similar authority fields. Return stable error codes without secrets, log redacted correlation IDs, and enforce TLS/allowed origins/secure cookies or tokens as applicable.
6. **Reassignment:** Revoke prior provider's live contact/location/clinical access immediately on state change. Previously exposed native phone records cannot be remotely deleted; avoid claiming otherwise.
7. **Privacy and retention:** Configurable per-data-class retention, redaction and access review, but do not invent DPDP legal rules, evidence-retention periods or default staff entitlement. Legal/field/security sign-off required for production.
8. **Availability:** If S1/current grant or S3/core database truth is unavailable for an assignment, **fail closed** on new privileged commitment; continue to offer signed-out government dialler and truthful existing last-known state where possible.
9. **Client safety:** Never hold driver-attestation flow requiring tapping while moving; provider app may upload GPS via OS-permitted background service when assigned. Consent/permission denial is reflected accurately.

## 13. Required contract tests (executable acceptance checklist)

| ID | Test input / failure | Required observable API result |
|---|---|---|
| API-01 | All backends offline; app signed out | Official dialler 112 and locally eligible 108 still accessible; **zero** dependency on APIs/OTP |
| API-02 | Private request with no OTP session | `401`; no S3 booking; government dialler unaffected |
| API-03 | Multi-patient form with two needs and retried lost ACK | One incident, two separate bookings, identical parent-key result; no duplicate dispatch |
| API-04 | Added patient unknown clinical need | No automatic ALS/BLS inference; safe unknown state/source, no unsafe eligible provider assumption |
| API-05 | Hospital lookup from remote pickup pin | Returns hospitals relative to **confirmed pickup**, not device GPS; correct distance kind; unknown/manual fallback |
| API-06 | Two providers accept one offer at once | Exactly one S3 committed assignment; other `LOST_RACE`/no contact data |
| API-07 | Same vehicle/crew allocated to two bookings | Unique/exclusion conflict; at most one resource claim, no partial `CONFIRMED` |
| API-08 | Vehicle suspended during nomination | S3 gate serializes race; invalid new assignment blocked, existing active assignment flagged for safe operational handling |
| API-09 | Quote revised/expired while user selects | `STALE_VERSION`/`QUOTE_EXPIRED`; no new committed vehicle, no silently accepted amount |
| API-10 | User selects quote, selected provider declines | `AWAITING_PROVIDER_CONFIRMATION` then failed selection; other quote needs new explicit selection; no auto-confirm |
| API-11 | Provider pushes invitation while phone offline | Persist inbox, attempt/log push, expire by server clock; no invented device read/acceptance |
| API-12 | Driver upload after reassignment | Old generation rejected; new assigned team only gets current contact/GPS |
| API-13 | GPS upload older than latest | May enter permitted history but cannot replace current fix or appear fresh; no GPS-milestone handover |
| API-14 | Creator requests cancel after patient onboard | Protected journey-change response, not terminal cancellation nor freed vehicle |
| API-15 | Provider cancels before onboard | Same booking enters replacement search; original assignment inactive; no lower medical floor |
| API-16 | No eligible provider or replacement | `NO_PROVIDER`/`CLOSED_UNFULFILLED`; UI can offer official direct dialler; no fake booked vehicle |
| API-17 | S4 event ingestion down and resumed | S3 still commits origin audit/outbox; S4 replays idempotently and labels projection lag |
| API-18 | Admin opens restricted contact/evidence | Permission/purpose checked, response minimal, privileged read audited; nonprivileged 403/404 |
| API-19 | Admin asks whether cellular call connected or UPI paid | No such verified fields, actions or fabricated ledger/event |
| API-20 | Repeated location/Place text typing | Debounce/cancel prevents needless completed requests; actual bytes and billing captured, not a guarantee of fixed total |
| API-21 | 1h GPS background lock-screen run | Reports when OS permits, source/server times and stale truth maintained, first-party bytes measured toward proposed 1 MB/hour p95 |
| API-22 | Android/Admin release build | Actual APK/AAB, downloaded JS, first load, cellular MB and performance measured; no database-only claim of small APK |
| API-23 | User submits wrong `If-Match` and key reused with altered body | `412`/`409` stable codes; no corrupted/duplicated business change |
| API-24 | S1 role revoked during provider final confirmation | Revoked actor denied by current permission check; old UI/session claims cannot override revocation |
| API-25 | S2 blocks provider but fails writing registry change | S3 remains blocked; pending reconciliation visible; no new unsafe assignment |

| API-26 | Chengalpattu 10-km known BLS route, three fully comparable eligible provider tariffs ₹1,325/₹1,500/₹1,200 | Preview returns `INDICATIVE_RANGE` ₹1,200–₹1,500, count 3, as-of/caveat; no assignment |
| API-27 | One of three eligible providers has unpriced custom quote, or lawful variable fee is unknown | `FARE_PENDING`, no deceptive min/max or zero charge; urgent submit still available |
| API-28 | Flat/base+slabs, equipment included in base, regulatory total cap, date/region mismatch | Correct decimal line items and applicable legal checks; no double charge or historical universal COVID cap |
| API-29 | Preview used, search expands/reassigns; winner quote version changes | Old range withdrawn/labelled stale, winner-specific terms shown; stale selected price requires renewed explicit agreement |
| API-30 | Two patient needs, unrelated patient details and 1,000 registered providers | Per-need narrow price states, bounded route/rate-card work; no fake combined total and no bulk card data sent |

**Test environment:** No real emergency dispatch to unsuspecting people; use synthetic provider/patient accounts, staged SMS and controlled device GPS. Include consumer-driven schema compatibility tests, OpenAPI linting, access-control negative tests, response byte assertions, concurrency DB integration tests, and realistic network/recovery drills. Safety/privacy claims require independently observed outcomes.

## 14. Implementation sequencing and code-generation handoff

1. **Formal engineering sign-off:** Verify S1–S4 ownership, endpoint routes, role matrix, database schema compatibility, S2→S3 block-first call, authorisation flow, transport vendor constraints and open business policies. This document does not override PRD/Workflow.
2. **Publish machine-readable contract files:** One OpenAPI 3.1 document per S1–S4 owner; shared *generated client DTOs/event schemas only* in `backend/shared-contracts`; contract lint tests and Angular typed-client generation. No shared EF entities/DbContexts or runtime domain logic between services.
3. **S1/S2 foundation:** OTP, provider ownership and verification (including immediate revocation gate), hospital directory and versioned reference APIs; manual/fallback directory data remains truthful.
4. **S3 minimal vertical slice:** Single-patient request -> provider invitation -> readiness -> atomic assignment with idempotency/parallel races, then multi-patient incident command. Prove database enforcement before promising dispatch.
5. **W1 and S4:** Persisted inbox, push attempts, deadline/expiry/replay, current admin projection and indexed audit; event version and S4 lag verification.
6. **Scheduled quotation:** Multiple org invitations, separate immutable quote revisions, explicit one-version selection, provider final commit, safe failure/no-provider path.
7. **Hospital-assisted and trip:** Duty contact versus creator, restricted contacts, explicit crew milestones, GPS background/low-data testing, cancellation/replacement and offline reconciliation.
8. **Performance/security gate:** Seeded load, low-end Android APK/Maps/Places cellular tests, Admin data/bundle waterfall, auth/tenant/PII checks, database restore and outbox replay. Record achieved p95/p99 before changing pilot limits.

**Tracker discipline:** The existing `PROJECT_STATUS.md` stays at 107 tasks and **three grids with exactly six columns**. API design work alone does **not** mark any `Development: Implemented`, `Testing: Passed`, `Review: Approved`, or `Design: Approved`. A combined screen (such as PUB-08) covers multiple existing tasks without creating new microservices or extra task rows.

## 15. Task-to-contract traceability (existing IDs)

| Contract area | Primary existing task IDs / consumers |
|---|---|
| OTP, sessions, grants | `PUB-04-01`, `PUB-04-02`, `PUB-04-03`, `PRO-01-01`, `PRO-01-02`, `PRO-19`, `ADM-01`, `ADM-16` |
| Public pickup and combined accident capture | `PUB-07-01`, `PUB-07-02`, `PUB-08-01`, `PUB-08-02`, `PUB-09-01`, `PUB-09-02`, `PUB-10-01`, `PUB-14-01`, `PUB-14-02` |
| Hospital-assisted and duty contacts | `PUB-06`, `PUB-11`, `PUB-12`, `PUB-13-01`, `PUB-13-02`, `PUB-22-02`, `ADM-15` |
| Provider registry, verification, readiness | `PRO-02-01`, `PRO-02-02`, `PRO-03`, `PRO-04-01`, `PRO-04-02`, `PRO-05-01`, `PRO-05-02`, `PRO-06-01`, `PRO-06-02`, `PRO-16`, `ADM-06-01`, `ADM-07-01`, `ADM-07-02` |
| Dispatch, atomic assignment and pricing | `PUB-15-01`, `PUB-15-02`, `PUB-16-01`, `PUB-16-02`, `PRO-08`, `PRO-09`, `PRO-10-01`, **`PRO-10-02`**, `PRO-07`, `ADM-08-01`, `ADM-08-02` |
| Quotes, versioning, confirmation | `PUB-17-01`, `PUB-17-02`, `PUB-18-01`, `PUB-18-02`, `PUB-19`, `PUB-30`, `PRO-11-01`, `PRO-11-02`, `PRO-12`, `ADM-09` |
| Provider notification/outbox | `PRO-21-01`, **`PRO-21-02`**, `ADM-13-01`, `ADM-13-02` |
| Trip, GPS, calls and exceptions | `PUB-20`, `PUB-21-01`, `PUB-21-02`, `PUB-22-01`, `PUB-23-01`, `PUB-23-02`, `PUB-24`, `PUB-25`, `PUB-26`, `PRO-14-01`, `PRO-14-02`, `PRO-15-01`, `PRO-15-02`, `PRO-17-01`, `PRO-17-02`, `PRO-22-01`, `PRO-22-02` |
| Current Admin operations, audit and complaints | `ADM-02`, `ADM-03-01`, `ADM-03-02`, `ADM-04`, `ADM-05-01`, **`ADM-05-02`**, `ADM-10-01`, `ADM-10-02`, `ADM-11`, `ADM-12`, `ADM-14-01`, `ADM-14-02`, `ADM-17` |

## 16. Explicit open decisions (do not treat as completed)

| Decision | Reason / required evidence |
|---|---|
| Authentication implementation details | Access-token audience, refresh-token transport/storage, MFA factor, CSRF/CORS for Admin, current-grant revocation mechanism and expiry/throttle need a threat model |
| Clinical capability codes, sources and unknown needs | Approved medical/field review required; API does not decide treatment or substitute BLS for unknown/ALS |
| Pilot regions/government numbers, coverage/ETA bounds | Field/regulatory verification; 112 unconditional, 108 only where locally applicable; do not claim every numbered service works nationwide |
| Pricing/rate-card legal bounds and cancellation terms | Regional legal/provider approval; no payment settlement in P0 |
| Google Maps/Places versus alternate vendor | Actual map tile MB, API quota/cost, field-mask/session lifecycle, licence/caching terms and rural road accuracy; compare data/latency under pilot loads |
| Server ↔ native Places SDK integration | Whether location autocomplete is native-client or server proxy; restrict keys appropriately, avoid duplicate charges; maintain same app-visible safe source/selection contract |
| Background GPS and stale thresholds | Actual Android OEM, battery, permission, accuracy, sequence and 10–30-second target evidence; no invented universal threshold |
| Quote/invitation response deadlines and push receipt claims | Provider pilot testing and actual FCM/APNs response evidence; no hard-coded 30s/5m global promise |
| Data/privacy retention, evidence and key management | Legal/privacy/security approvals; no made-up record deletion periods, hospital staff privileges or data entitlement |
| Infrastructure sizing and performance SLO | Concurrency and traffic assumptions, real p95/p99, hosting cost, compression side-channel risk, backups and operator incident ownership |
| API request/response byte caps and mobile APK target | Measure realistic workloads and Maps/Places SDK contribution; approve practical caps without sacrificing clinical/booking correctness |
| Contract implementation/code generation | Selected .NET/Angular versions, OpenAPI 3.1 compatibility, validation generation, exact enum/code mappings, semantic versioning, contract-test pipeline |

## 17. References and change control

**Product sources (normative here):** `PRD.md` §§6–9, 12–13, 17, 21–24; `Workflow.md` §§2–3, 6–18, 20–21; `UI_UX_Screen_Specification.md` §§2–10, 13; `PROJECT_STATUS.md` (107 tasks, PUB-08 composite); `SYSTEM_ARCHITECTURE.md` v2.1 §§3–8A, 11–17; `DATABASE_DESIGN.md` v1.0 §§4–17. If these documents conflict, preserve PRD/Workflow semantics and raise the discrepancy rather than silently changing product policy. This contract is *a proposal for engineering sign-off*, not proof of implementation.

**External engineering references (supporting, not product policy):**

- RFC 9457 Problem Details for HTTP APIs: https://www.rfc-editor.org/rfc/rfc9457.html
- HTTP Semantics / conditional requests (RFC 9110): https://www.rfc-editor.org/rfc/rfc9110
- ASP.NET Core response compression: https://learn.microsoft.com/en-us/aspnet/core/performance/response-compression
- ASP.NET Core SignalR configuration: https://learn.microsoft.com/en-us/aspnet/core/signalr/configuration
- Google Places session tokens: https://developers.google.com/maps/documentation/places/web-service/place-session-tokens
- Google Places field masks and billing: https://developers.google.com/maps/documentation/places/web-service/usage-and-billing
- Google Maps Platform terms/caching: https://developers.google.com/maps/faq
- FCM collapsible versus non-collapsible: https://firebase.google.com/docs/cloud-messaging/customize-messages/collapsible-message-types
- PostgreSQL range/exclusion constraints: https://www.postgresql.org/docs/current/rangetypes.html
- EF Core efficient querying: https://learn.microsoft.com/en-us/ef/core/performance/efficient-querying

**Next engineering artifact:** `TECHNICAL_IMPLEMENTATION_PLAN.md` after contract review, together with actual per-service OpenAPI specs and integration/concurrency tests. **Do not** claim these APIs exist, that design is approved, or that the app meets low-data/latency goals until tests and sign-off demonstrate it.
