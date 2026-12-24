# PUB-06 to PUB-16 frontend implementation (24 December 2026)

Public app UI and API adapters. No backend exists yet: nothing here creates a real booking, and no sample hospitals, providers, fares or confirmations ship. No Stitch/Figma frames were supplied, so these screens follow the PUB-04/05 style and still need design approval.

## Flow

| Path | Steps |
|---|---|
| Accident, home emergency | booking-for → pickup → details → review |
| Hospital transfer or scheduled transport, booked by a person | booking-for → pickup → timing → details → review |
| On behalf of a hospital (any journey) | booking-for → hospital → duty-contact → timing → transfer → review |

After the server acknowledges a request: `/private/request/:incidentId` (PUB-15/16). A step cannot be opened before the earlier ones are complete.

## Where things are

- `apps/public-mobile/src/app/booking/` — steps, draft, API adapter, safe submission. `request/` — provider list and progress.
- New shared controls: `AnNumberStepperComponent`, `AnOptionListComponent`, `AnFieldComponent`. New colours are tokens in `_tokens.scss`; the new files contain no raw colour values.

## Decisions to confirm

1. The combined PUB-08 page is also used for home emergencies and person-booked transfers/scheduled trips. The specification defines it only for road accidents.
2. Timing comes before patient details, because "Destination not known yet" is allowed only for immediate requests.
3. Extra patients start as "I'm not sure". The count is limited to 999 as a technical safety limit.
4. Only BLS and ALS are listed; anything else is free text until the clinical taxonomy is approved.
5. Planned times are India time (`Asia/Kolkata`).
6. Status is refreshed every 10 seconds while the page is visible. SignalR is not used.

## Safe submission (PUB-14-02)

One idempotency key per request. A 5xx, timeout, dropped connection or unreadable reply is "unknown": details lock, and the app calls reconcile with the same key instead of sending again. Only the random key is saved on the device, so Private Home can check an unclear request after a restart. All other booking details stay in memory and are dropped at sign-out.

## Contract points the backend must confirm

These are used by the app but are missing from, or not exact in, `API_CONTRACTS.md`:

- URL prefixes `/api/coordination/v1` and `/api/registry/v1` (same pattern as the existing `/api/accounts/v1`; the contract shows `/api/v1`).
- `journeyMode` values: `IMMEDIATE_HOME_EMERGENCY`, `HOSPITAL_TRANSFER_IMMEDIATE`, `HOSPITAL_TRANSFER_SCHEDULED`, `HOSPITAL_ASSISTED_IMMEDIATE`, `SCHEDULED_TRANSPORT`.
- `requirementSource: REQUESTER_OBSERVED`; `locationSource: USER_CONFIRMED_GPS | USER_CONFIRMED_MANUAL | USER_CONFIRMED_DIRECTORY`.
- A pickup without coordinates when only an address was typed.
- Hospital fields `pickupHospitalName`, `creatorDesignation`, `backupContact`, and `receivingAcceptance.contact/reportedAtUtc/reference`.
- `POST requests/reconcile` with `{ operation: "CREATE_INCIDENT_REQUEST", idempotencyKey }` returning `state: COMMITTED | PENDING | NOT_FOUND`.
- `409 POSSIBLE_DUPLICATE` with optional `existingIncidentId`; resubmission sends `distinctPatientConfirmed: true`.
- `GET bookings/{id}/offers` for the requester: `offerId, organisationId, providerLabel, status, inboxPersisted`.
- Discovery cards: `organisationId, providerLabel, capability, approximateArea, readinessVerified, eta { minutes, source: ROAD_ROUTE, updatedAtUtc }`.
- Hospital results `{ items: [{ hospitalId, name, address, point, verified, distanceM, distanceKind }] }`. Single fare: `amount`.

## Not done

- Map, draggable pin and place search (PUB-07) and the provider map (PUB-15-01): no map vendor is chosen. GPS, typed address and list view work without one.
- Backend for every step, including PUB-15-02 matching and PUB-16-02 dispatch rounds.
- PUB-17 onwards. A confirmed booking shows a status message only; there is no retry-search or cancel button yet.
- Android location permission and device tests, because no Android project exists.
- Tamil wording was written with the feature and needs review by a fluent speaker.

## Tests

Playwright covers every path above, GPS denial, count editing, pickup change, double tap, lost reply, retry, offline, restart, duplicate warning, fare states, offer filtering, late replies and session expiry, plus English/Tamil layouts at 320, 390 and 1440 px with automated WCAG A/AA checks. All server replies are test-only interceptions.
