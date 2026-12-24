# Ambulance Network — PROJECT_STATUS

> **Status:** Active P0 implementation tracker — initial baseline
> **Updated:** 10 November 2026
> **Authoritative sources:** `PRD.md`, `Workflow.md`, `UI_UX_Screen_Specification.md` (all in the Ambulance Project).
> **Scope:** Public Mobile App, Provider Mobile App and Admin Web — P0/MVP only. P1/P2 features are excluded until approved.

## Progress summary

**Overall MVP progress:** **107 tracked tasks** across **70 parent screen IDs** — Design Approved: **2 / 107**; Design In Progress: **5 / 107** (shared PUB-08 accident-page draft); Development Implemented: **0 / 107**; Testing Passed: **0 / 107**; Code Review Approved: **0 / 107**. The 70 IDs are a requirements inventory, **not a requirement to show 70 separate navigation pages**.

- Public Mobile App: **47 tasks**, covering all 30 P0 screen IDs.
- Provider Mobile App: **35 tasks**, covering all 23 P0 screen IDs.
- Admin Web: **25 tasks**, covering all 17 P0 screen IDs.
- Design System Foundations v1.0: Figma page, variables, text styles and reusable components **created**; final example-label polish and applying shared styles to the two existing screens remain pending. This is a shared design deliverable, not an extra application screen or a falsely completed development task.

## Tracking rules

1. **Exactly six columns per app grid:** ID, Description, Design, Development, Testing, Review. `Review` means **code review**; design sign-off is recorded in `Design`.
2. **Status first; optional comment only when needed.** Examples: `In Progress — number-entry UI complete; service integration pending` or `Changes Required — retry safeguard missing`. Use a bare status where it fully explains the state. Do not maintain routine commentary.
3. **No `Blocked` status.** Unresolved dependencies should be described concisely in the relevant `In Progress` or `Changes Required` cell when that information materially changes the understanding of progress.
4. **Allowed statuses:** Design = `Not Started`, `In Progress`, `Ready for Review`, `Changes Required`, `Approved`; Development = `Not Started`, `In Progress`, `Changes Required`, `Implemented`; Testing = `Not Started`, `In Progress`, `Passed`, `Failed`; Review = `Not Started`, `In Review`, `Changes Required`, `Approved`.
5. **Task sizing and UI composition:** Keep one meaningful responsibility and a testable boundary per row. Split a parent screen (`PUB-04-01`, `PUB-04-02`) only for independently substantial design/logic/testing; do not split trivial controls or combine independent workflows merely to reduce row count. **Several task IDs may intentionally share one page/frame** when that reduces taps without losing separate requirements, tests or approvals; do not count task IDs as distinct navigable pages.
6. **Source ID traceability:** A task ID without a suffix is a full manageable screen; a two-digit suffix belongs to the corresponding parent screen. Do not change or reuse IDs. When splitting later, migrate existing evidence/status to the correct child task instead of silently marking new tasks complete.
7. **Implementation sequence:** Each grid is listed in a practical screen/feature order. Design, Development, Testing and Code Review should follow the same task identity and dependency order. Cross-app prerequisites (provider verification, dispatch, GPS, audit and notifications) must be integrated before an end-to-end test can pass; do not claim cross-app completion early.
8. **Single owner for shared logic:** Critical shared backend responsibilities are assigned to the most relevant task (e.g., `PUB-14-02` idempotency, `PUB-15-02` matching, `PRO-10-02` atomic assignment, `PRO-21-02` notification reliability, `ADM-05-02` event ledger). Other screens consume these services rather than duplicating their implementation.
9. **Status evidence:** `Approved` design requires explicit sign-off; `Implemented` requires working implementation; `Passed` requires verified tests; `Approved` code review requires reviewed changes. A Figma screen, a successful button tap, or sent push alone is not proof of backend completion.
10. **P0 safety rules apply to every relevant row:** official emergency calling without OTP, no false booking confirmation, no medical category downgrade, assignment-scoped personal data/GPS, manually attested handover, and no platform-managed payment/receipts/call-outcome claims.

### Composite-screen mapping (10 November 2026)

**`PUB-08 — Patient & Ambulance Details`** is **one shared Road Accident capture page**, not five separate navigation pages. Its independent task responsibilities are `PUB-08-01` (patient count/incident), `PUB-08-02` (multiple distinct patient needs), `PUB-09-01` (medical needs/source), `PUB-09-02` (clinical uncertainty/safeguards) and `PUB-10-01` (known/unknown destination, nearby hospitals based on confirmed pickup). **These five existing task rows remain unchanged in identity**, and their Design statuses reflect a partial composite prototype, **not** approval. `PUB-07-01/02` still confirm the pickup location, `PUB-10-02` still covers immediate/scheduled timing, and `PUB-14` still handles review and safe submission. Any future combination must also preserve independent validation, dependencies and test traceability.

### Initial design baseline

`PUB-02` and `PUB-03` are marked **Design: Approved** because their first two Figma screens were explicitly reviewed and approved. A shared PUB-08 Stitch prototype has been reviewed and is now **Design: In Progress** across its five contributing tasks; missing clinical/unknown/manual/location-source behaviours remain outstanding. All other Design rows and every Development, Testing and Review stage remain **Not Started**. If a future change materially affects those approved designs, record the new design review status then.

**Figma:** [Ambulance Network — Public App & Design System](https://www.figma.com/design/YAvh5GQmBsElVF7uO3M4Pf) · [First two approved screens](https://www.figma.com/design/YAvh5GQmBsElVF7uO3M4Pf?node-id=2-2) · [Foundations board](https://www.figma.com/design/YAvh5GQmBsElVF7uO3M4Pf?node-id=13-2) · [Components board](https://www.figma.com/design/YAvh5GQmBsElVF7uO3M4Pf?node-id=14-2).

## 1. Public Mobile App

| ID | Description | Design | Development | Testing | Review |
|---|---|---|---|---|---|
| PUB-01 | App entry: splash, English/Tamil choice and always-accessible government emergency help | Not Started | Not Started | Not Started | Not Started |
| PUB-02 | Signed-out Home: Government Help and Private Ambulance actions with correct navigation | Approved | Not Started | Not Started | Not Started |
| PUB-03 | Government Emergency Help: applicable 112/108/conditional 102, native dialler and phone-network fallback | Approved | Not Started | Not Started | Not Started |
| PUB-04-01 | Private login: mobile number entry, validation, consent and OTP request | Not Started | In Progress — Stitch UI implemented; S1/SMS integration pending | In Progress — frontend checks passed; live SMS pending | Not Started |
| PUB-04-02 | OTP verification: code validation, resend cooldown, expiry and retry limits | Not Started | In Progress — UI and API adapter implemented; S1 integration pending | In Progress — mocked flows and accessibility passed | Not Started |
| PUB-04-03 | Authenticated session: secure creation, reauthentication, expiry and return to intended private journey | Not Started | In Progress — reauthentication UI implemented; secure backend/session refresh pending | In Progress — frontend expiry flow passed; full session security pending | Not Started |
| PUB-05 | Private Home: journey selection and active-booking shortcut; urgent official-help entry stays visible | Not Started | In Progress — frontend implemented; live auth/bookings integration pending | In Progress — browser flows checked; backend/native acceptance pending | Not Started |
| PUB-06 | Booking-for selection: self/other patient or hospital-assisted mode without implying verified hospital employment | Not Started | In Progress — UI implemented; design review pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-07-01 | Pickup entry: consented GPS, search and manual village/address/landmark fallback | Not Started | In Progress — GPS and manual address implemented; place search pending map vendor | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-07-02 | Pickup accuracy: map pin, location age/accuracy, precise pickup confirmation and permission-denied state | Not Started | In Progress — accuracy, age, confirmation and denied state implemented; map pin pending vendor | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-08-01 | Incident details: observed situation, patient count and known/unknown destination indication | In Progress — Composite form drafted; numeric-keypad editing and complete validation pending | In Progress — UI implemented; backend pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-08-02 | Multiple-patient handling: distinct patient needs and separate justified request paths for one incident | In Progress — Multi-patient controls drafted; distinct patient needs and safe count changes pending | In Progress — UI implemented; backend pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-09-01 | Guided medical needs: observed concerns versus clinician-prescribed category, source, crew and equipment | In Progress — ALS/BLS controls drafted; requirement source, unknown, crew/equipment pending | In Progress — UI implemented; approved clinical taxonomy pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-09-02 | Clinical suitability safeguards: unknown needs, urgent guidance and no silent BLS/ALS capability downgrade | In Progress — Clinical safety and uncertainty states not yet fully represented | In Progress — UI safeguards implemented; server enforcement pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-10-01 | Destination selection: known destination, search/manual entry and permitted emergency unknown state | In Progress — Hospital list/search drafted; confirmed-pickup lookup, manual/unknown states pending | In Progress — UI and hospital lookup adapter implemented; S2 pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-10-02 | Journey timing: immediate versus scheduled pickup, date/time validation and local-time presentation | Not Started | In Progress — UI implemented; backend pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-11 | Hospital pickup: directory/manual hospital selection with truthful listing labels, ward and gate details | Not Started | In Progress — UI and directory adapter implemented; S2 pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-12 | Hospital duty contact: required primary phone, department, optional backup and separate creator identity | Not Started | In Progress — UI implemented; backend pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-13-01 | Hospital transfer details: referring clinician instructions, destination and transport requirements | Not Started | In Progress — UI implemented; backend pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-13-02 | Receiving-hospital acceptance: Confirmed/Pending/Unknown self-attestation and source disclosure | Not Started | In Progress — UI implemented; backend pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-14-01 | Request review: pickup, patient, capability, contacts, schedule and estimate/off-platform fare disclosure | Not Started | In Progress — UI and fare adapter implemented; S3 pricing pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-14-02 | Request submission: one server-acknowledged booking, idempotency key and safe duplicate-tap handling | Not Started | In Progress — client idempotency and reconciliation implemented; S3 pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-14-03 | Possible duplicate warning: same patient/incident safeguards without blocking legitimate distinct patients | Not Started | In Progress — warning UI implemented; server detection pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-15-01 | Eligible-provider map/list: approximate unassigned locations, capability, readiness and estimated road ETA | Not Started | In Progress — list UI implemented; map vendor and S3 pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-15-02 | Dynamic provider discovery: coverage, operating hours, crew/equipment and feasible road ETA; no fixed rural radius | Not Started | Not Started | Not Started | Not Started |
| PUB-16-01 | Immediate request progress: submitted, matching, awaiting acceptance and truthful not-confirmed states | Not Started | In Progress — progress UI implemented; S3 pending | In Progress — frontend browser tests passed; backend/native pending | Not Started |
| PUB-16-02 | Dispatch offer orchestration: bounded rounds, declines, timeouts, expansion and single-booking reconciliation | Not Started | Not Started | Not Started | Not Started |
| PUB-17-01 | Scheduled quotation waiting: request status, deadlines, zero-quote state and no false reservation | Not Started | Not Started | Not Started | Not Started |
| PUB-17-02 | Quotation invitations: distinct eligible provider organisations, one persisted invitation each and push attempt | Not Started | Not Started | Not Started | Not Started |
| PUB-18-01 | Quote comparison: multiple providers, itemised fare, category, inclusions, conditions and expiry | Not Started | Not Started | Not Started | Not Started |
| PUB-18-02 | Select quote: one valid current quote/version, explicit agreement and no premature booking confirmation | Not Started | Not Started | Not Started | Not Started |
| PUB-19 | Selected-quote pending: final provider confirmation state, decline/timeout and return to valid quotes | Not Started | Not Started | Not Started | Not Started |
| PUB-20 | Confirmed booking: show committed provider/vehicle/crew, trip stage, planned pickup or sourced ETA | Not Started | Not Started | Not Started | Not Started |
| PUB-21-01 | Active trip map: assigned-only GPS marker, freshness/accuracy, valid ETA and stale/offline fallback | Not Started | Not Started | Not Started | Not Started |
| PUB-21-02 | Trip timeline: crew-backed pickup, onboard, destination arrival, handover and completion distinctions | Not Started | Not Started | Not Started | Not Started |
| PUB-22-01 | Native two-way calls: authorised requester-to-assigned provider/driver numbers after confirmation | Not Started | Not Started | Not Started | Not Started |
| PUB-22-02 | Hospital duty-contact change: creator-authorised edit, notification, audit and updated assignment-scoped access | Not Started | Not Started | Not Started | Not Started |
| PUB-23-01 | Pre-onboard cancellation: reason, stage-aware policy, single-booking withdrawal and provider notification | Not Started | Not Started | Not Started | Not Started |
| PUB-23-02 | After-onboard journey-change path: contact crew and protected diversion rather than instant cancellation | Not Started | Not Started | Not Started | Not Started |
| PUB-24 | Provider failure/replacement: show invalidated assignment, same-booking rematch and no capability downgrade | Not Started | Not Started | Not Started | Not Started |
| PUB-25 | No private provider confirmed: honest outcome, direct 112/applicable 108 calling and safe private retry | Not Started | Not Started | Not Started | Not Started |
| PUB-26 | Connectivity recovery: distinguish Not Sent/Confirmation Unknown/Acknowledged; reconcile without a second booking | Not Started | Not Started | Not Started | Not Started |
| PUB-27-01 | My Bookings: authenticated active/history list, search, empty states and no-provider/cancelled outcomes | Not Started | Not Started | Not Started | Not Started |
| PUB-27-02 | Booking detail: server milestones, selected quotes/fare history and permission-scoped contact visibility | Not Started | Not Started | Not Started | Not Started |
| PUB-28 | Report issue: category, minimal explanation/evidence, privacy notice and admin case submission | Not Started | Not Started | Not Started | Not Started |
| PUB-29 | Account: verified phone, logout, language, privacy, permissions and always-accessible official help | Not Started | Not Started | Not Started | Not Started |
| PUB-30 | Quote revision alerts: old/new terms, expiry/withdrawal, fresh consent and stale-version prevention | Not Started | Not Started | Not Started | Not Started |

## 2. Provider Mobile App

| ID | Description | Design | Development | Testing | Review |
|---|---|---|---|---|---|
| PRO-01-01 | Provider sign-in: authenticated owner/coordinator/crew role and approved-organisation entry | Not Started | Not Started | Not Started | Not Started |
| PRO-01-02 | Provider access guards: pending, suspended, expired or revoked role; safe reauthentication and restricted navigation | Not Started | Not Started | Not Started | Not Started |
| PRO-02-01 | Business onboarding: provider identity, legal/contact details, operating base and claimed service coverage | Not Started | Not Started | Not Started | Not Started |
| PRO-02-02 | Provider documents and approval status: submit evidence, see needs-changes/expiry and prevent unverified activation | Not Started | Not Started | Not Started | Not Started |
| PRO-03 | Fleet list: scoped vehicles, verified capability, readiness, assignment state and practical filters | Not Started | Not Started | Not Started | Not Started |
| PRO-04-01 | Vehicle registration: ambulance identity, classification, patient capacity and operating-base details | Not Started | Not Started | Not Started | Not Started |
| PRO-04-02 | Equipment and vehicle evidence: required capability, permits/insurance, expiry and eligibility status | Not Started | Not Started | Not Started | Not Started |
| PRO-05-01 | Crew records: linked members, roles, qualifications and verification evidence | Not Started | Not Started | Not Started | Not Started |
| PRO-05-02 | Crew scheduling: shifts, vehicle pairing, eligible staffing and current readiness checks | Not Started | Not Started | Not Started | Not Started |
| PRO-06-01 | Operating coverage: provider-declared pickup area, supported operating hours and organisation service rules | Not Started | Not Started | Not Started | Not Started |
| PRO-06-02 | Vehicle availability: manual reasons plus automatic Reserved/Assigned/On Trip and readiness-gated reactivation | Not Started | Not Started | Not Started | Not Started |
| PRO-07 | Rate card: permitted fares, breakdown, effective dates, version history and tariff validation | Not Started | Not Started | Not Started | Not Started |
| PRO-08 | Requests inbox: distinguish immediate dispatch offers from scheduled quote invitations with actionable deadlines | Not Started | Not Started | Not Started | Not Started |
| PRO-09 | Immediate offer response: limited pre-assignment data, expiry, authorised accept/decline and stale-offer errors | Not Started | Not Started | Not Started | Not Started |
| PRO-10-01 | Assignment nomination: eligible vehicle/crew, shift checks and driver or verified fleet readiness acknowledgement | Not Started | Not Started | Not Started | Not Started |
| PRO-10-02 | Atomic assignment confirmation: prevent double-booking, overlapping resources, lost races and false confirmation | Not Started | Not Started | Not Started | Not Started |
| PRO-11-01 | Scheduled quote composer: itemised rate, capability, planned pickup, terms and expiry validation | Not Started | Not Started | Not Started | Not Started |
| PRO-11-02 | Quotation lifecycle: submit, decline, revise/version, expiry and audit history without competitors’ prices | Not Started | Not Started | Not Started | Not Started |
| PRO-12 | Selected-quote final action: specific future vehicle/crew reservation, readiness recheck and decline/timeout handling | Not Started | Not Started | Not Started | Not Started |
| PRO-13 | Active assignments: own-organisation/assigned-driver list, status, scheduling and location freshness | Not Started | Not Started | Not Started | Not Started |
| PRO-14-01 | Assigned trip detail: pickup/ward/gate, known destination, safe navigation handoff and minimum trip instructions | Not Started | Not Started | Not Started | Not Started |
| PRO-14-02 | Assigned contact actions: native calls to duty contact/creator/backup as authorised; live updates and revocation | Not Started | Not Started | Not Started | Not Started |
| PRO-15-01 | Trip progression: start pickup leg, arrive pickup, patient onboard, destination leg and arrive destination | Not Started | Not Started | Not Started | Not Started |
| PRO-15-02 | Manual handover and completion: crew attestation, receiving details when appropriate and no GPS auto-handover | Not Started | Not Started | Not Started | Not Started |
| PRO-16 | Post-trip readiness: cleaning, restocking, staff/vehicle availability evidence before returning to Available | Not Started | Not Started | Not Started | Not Started |
| PRO-17-01 | Pre-onboard breakdown/cancellation: record reason/stage, close assignment and trigger safe same-booking replacement | Not Started | Not Started | Not Started | Not Started |
| PRO-17-02 | Patient onboard incident: protected diversion/escalation/handover path instead of unilateral instant cancellation | Not Started | Not Started | Not Started | Not Started |
| PRO-18 | Trip and quotation history: scoped requests, offers, assignment events and fares without payment records | Not Started | Not Started | Not Started | Not Started |
| PRO-19 | Organisation permissions: owner-managed coordinator invitation, delegated fleet scope, revocation and audit | Not Started | Not Started | Not Started | Not Started |
| PRO-20 | Coordinator overview: own-fleet readiness, incoming offers, allocations, active trips and exception indicators | Not Started | Not Started | Not Started | Not Started |
| PRO-21-01 | Notifications inbox: persistent provider alerts, current deep-link validation and closed/expired invitation states | Not Started | Not Started | Not Started | Not Started |
| PRO-21-02 | Notification delivery infrastructure: outbox, push attempts, safe retries and distinct read/response/confirmed evidence | Not Started | Not Started | Not Started | Not Started |
| PRO-22-01 | Driver GPS capture: permission, assignment-linked position updates, accuracy and last-upload status | Not Started | Not Started | Not Started | Not Started |
| PRO-22-02 | Driver GPS lifecycle: background/weak-network handling, stale reporting and sharing stop when assignment ends | Not Started | Not Started | Not Started | Not Started |
| PRO-23 | Provider profile: role/contact, account state, privacy/support, logout and safe driver-use guidance | Not Started | Not Started | Not Started | Not Started |

## 3. Admin Web

| ID | Description | Design | Development | Testing | Review |
|---|---|---|---|---|---|
| ADM-01 | Secure admin login: MFA, session protection and least-privilege access to permitted portal routes | Not Started | Not Started | Not Started | Not Started |
| ADM-02 | Operations overview: authoritative active-request, assigned, quote, no-provider and verified-readiness metrics | Not Started | Not Started | Not Started | Not Started |
| ADM-03-01 | Live Operations board: current request/offer/quote/assignment/trip states, filters and safe drill-down | Not Started | Not Started | Not Started | Not Started |
| ADM-03-02 | Live feed reliability: timestamped last-sync, stale GPS indicators, disconnect warning and server reconciliation | Not Started | Not Started | Not Started | Not Started |
| ADM-04 | Bookings registry: permissioned search and filters by ID, period, provider, status and region | Not Started | Not Started | Not Started | Not Started |
| ADM-05-01 | Per-booking event timeline: offers, quotes, readiness, assignment, contact edits, milestones and failures | Not Started | Not Started | Not Started | Not Started |
| ADM-05-02 | Trusted event/audit ledger: immutable IDs, actor/role, UTC time, correlation, previous/new states and outcomes | Not Started | Not Started | Not Started | Not Started |
| ADM-06-01 | Provider verification queue: business/document examination and reasoned approve/reject/needs-changes decisions | Not Started | Not Started | Not Started | Not Started |
| ADM-06-02 | Verification expiry/review: revalidation, credential expiry alerts and approved/suspended state control | Not Started | Not Started | Not Started | Not Started |
| ADM-07-01 | Fleet and crew capability verification: permits, staff credentials, equipment, expiry and eligibility evidence | Not Started | Not Started | Not Started | Not Started |
| ADM-07-02 | Vehicle/provider suspension: prevent future offers, retain audit and safely handle affected active assignments | Not Started | Not Started | Not Started | Not Started |
| ADM-08-01 | Pilot service setup: regions, provider pickup coverage, hours, supported ambulance categories and privileges | Not Started | Not Started | Not Started | Not Started |
| ADM-08-02 | Matching and timing controls: road ETA, bounded search expansion, offer/quote windows and GPS freshness thresholds | Not Started | Not Started | Not Started | Not Started |
| ADM-09 | Tariff and quotation oversight: approved rate-card versions, itemisation, changes/disputes; no payment ledger | Not Started | Not Started | Not Started | Not Started |
| ADM-10-01 | Complaint case handling: issue queue, booking/provider linkage, evidence intake and initial investigation | Not Started | Not Started | Not Started | Not Started |
| ADM-10-02 | Investigation resolution: restricted evidence, provider response, outcome notes and audit trail | Not Started | Not Started | Not Started | Not Started |
| ADM-11 | Cancellation/misuse review: event-backed signals, human decisions and no restrictions on official emergency calls | Not Started | Not Started | Not Started | Not Started |
| ADM-12 | GPS and fleet oversight: assigned-only positions, age/accuracy, unready vehicles and no fictional live ETA | Not Started | Not Started | Not Started | Not Started |
| ADM-13-01 | Notification audit: separate inbox persistence, push attempt, verified delivery/read, response and confirmation | Not Started | Not Started | Not Started | Not Started |
| ADM-13-02 | Operational exceptions: failed invitations, timed-out offers/quotes, stale GPS and replacement/no-provider cases | Not Started | Not Started | Not Started | Not Started |
| ADM-14-01 | Security audit explorer: privileged logins, admin changes, provider actions and successful/denied access events | Not Started | Not Started | Not Started | Not Started |
| ADM-14-02 | Sensitive-data safeguards: role-scoped masking, access audit, exports/retention and observability limitations | Not Started | Not Started | Not Started | Not Started |
| ADM-15 | Hospital directory verification: record review, approved listing and no implied staff-affiliation verification | Not Started | Not Started | Not Started | Not Started |
| ADM-16 | Admin user/role management: permission assignment, MFA enforcement, revocation and audited privilege changes | Not Started | Not Started | Not Started | Not Started |
| ADM-17 | Operational reports: server-committed request, assignment, cancellation, quote, no-provider and GPS metrics | Not Started | Not Started | Not Started | Not Started |

## Update discipline

Use the existing row and change **only the stage that has actually progressed**. A short comment is necessary only when a bare status hides a meaningful partial milestone, unresolved dependency, test failure or requested correction. Avoid historical diaries inside cells: current exact state wins. When a task is complete, a clean terminal status is generally enough.

If a new requirement introduces a substantial new scenario, first compare it against the PRD, Workflow and screen specification; update the authoritative source if needed, then add or split a task while preserving original parent traceability. If a task has insufficient verified operational inputs (such as pilot ETA thresholds, tariff constraints or emergency-number eligibility), retain a clear non-completed status and do not invent the missing rule.

### Release readiness is separate from task completion

Completing these task rows **does not automatically authorise launching** an emergency private-dispatch marketplace. Pilot provider coverage, credential/clinical-suitability verification, security/privacy checks, safe escalation and government-help fallbacks, local regulatory advice and field tests remain PRD go-live gates.
