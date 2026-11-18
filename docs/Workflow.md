# Ambulance Network — Booking & Dispatch Workflow Specification

> **Pricing-policy sync (11 November 2026):** Aligned with `PRD.md` §10.2A, including itemised fare calculation, PUB-14 pre-assignment price states and provider-version/legal-scope validation. The calculation is specified by the PRD; regulatory applicability and engineering sign-offs remain pending.

> **PUB-16 public-list clarification (11 November 2026):** Declined, expired, withdrawn and lost-race offers are hidden from the active requester provider-response list, not deleted from the authoritative offer/event history. See §6.2.1.

> **Version:** 1.0  
> **Revision:** 08 November 2026 — Admin Live Operations & Audit History requirements added (P0); aligns with PRD FR-ADM-09 through FR-ADM-15.  
> **Date:** 08 November 2026  
> **Status:** Design baseline for review; **not** authorization for live emergency operation  
> **Source of truth:** `Ambulance_App_PRD_v1.0.md` (08 Nov 2026 dynamic-search revision)  
> **Deliverables:** User/provider/admin interactions, backend transitions, rules, exception paths, notification contracts, and test scenarios  
> **Implementation scope:** P0/MVP only, with P1 clearly marked

> **UI workflow clarification (10 November 2026):** One-page immediate accident capture (PUB-08 shared UI), pickup-based hospital lookup, editable patient count and clinically safe multi-patient handling; no change to booking/dispatch confirmation semantics.

## 1. Purpose and scope

This specification converts the approved PRD into executable *behaviour*: who takes an action, what the server checks, what changes in the database, what each participant sees, and what happens on failure.

**In scope:**

- Signed-out government emergency-call entry; OTP-authenticated **private** ambulance booking.
- Immediate accident/home emergency requests; routine and custom-quote scheduled trips.
- Hospital-assisted requests from the **Public App**, including duty contacts and receiving-hospital attestation.
- Solo providers and provider organisations with optional coordinators, multiple vehicles and qualified crew.
- Dynamic geographic discovery, provider offers, readiness, exclusive assignment, replacement and cancellations.
- Accurate location/tracking, manual clinical handover, one-tap **native-phone** calls following confirmation.
- Scheduled invitation/quotation notifications; duplicate and abuse controls; offline/reconnect recovery.
- Fare estimate/quote **display only**; direct off-platform payment by requester and provider.

**Outside MVP:** a separate hospital portal, platform-operated medical dispatcher, generative-AI triage, in-app voice calls/callback centre, government 108/112 dispatch integration, payment gateway, payment status/receipts/refunds, hospital bed integration, receiving-hospital ETA sharing for unverified parties, automatic diagnosis, and guaranteed ambulance arrival.

**Safety boundary:** The platform is a private ambulance coordination marketplace. It must never imply that a **private** booking is confirmed until a validated provider/vehicle/crew assignment exists. Official 112 and locally applicable 108 calling must remain accessible without login, and should be prominent for immediate threats. **If no private ambulance is confirmed (including after all offers expire, no provider responds, or replacement fails), the app must explicitly display a Government Emergency Help action with Call 112 and Call 108 where locally applicable.** A government dialler action opens the native calling experience; it does not mean our platform has booked or dispatched a government ambulance. No ordinary provider coordinator or platform admin is assumed to be clinically trained.

## 2. Glossary and domain ownership

| Term | Meaning | Who owns/controls it |
|---|---|---|
| Incident | An accident/emergency context that may involve multiple patients | Backend, created from requester input |
| Transport need | One distinct patient/transport requirement within an incident | Booking creator, with clinical input where available |
| Booking | The single logical request and lifecycle for a transport need | Authenticated requester; backend state |
| Provider organisation | Independent ambulance operator, company or hospital-owned fleet | Verified provider owner |
| Dispatch offer | Time-limited invitation to accept a near-term **assignment**, not a confirmed dispatch | Backend → eligible provider |
| Quotation invitation | Request for a **price proposal** for a scheduled custom-quote booking | Backend → provider organisation |
| Provider quotation | An independent, versioned fare proposal with expiry and included terms | Authorised provider owner/coordinator |
| Quotation selection | Requester's acceptance of one valid quote; **not a booking confirmation** | Authenticated requester |
| Assignment | Exclusive commitment of a particular eligible ambulance and crew to a booking | Backend transactional commit |
| Readiness attestation | Current vehicle/crew/equipment readiness, entered safely or from approved audited fleet process | Assigned crew / authorised fleet process |
| Pickup contact | Reachable number used for arrival coordination; for hospital mode, primary **duty desk/on-duty staff** number | Authenticated booking creator |
| Receiving hospital attestation | Declared acceptance obtained externally by an authorised person, not platform verification | Requester / referring clinical team |
| Trip milestone | Operational status explicitly recorded by authorised crew/provider | Assigned provider team; backend validated |
| Platform admin | Verification, tariff configuration, monitoring and incident review — **not** medical dispatch | Platform operations |

**Relationship rules:** One incident may contain several patient transport needs. Each need has one logical booking and ordinarily at most one **active assignment**. A booking may have many attempted offers, many competing quotes, and successive **historical** assignments when a provider withdraws; it cannot hold two active vehicles for the same need unless an explicitly modelled separate patient/need exists.

## 3. Non-negotiable invariants

| # | System invariant | Enforced by |
|---|---|---|
| INV-01 | Government emergency dialler actions work without platform login or active backend connection, if device calling is functional | Public app |
| INV-02 | Private discovery/request requires a valid mobile-OTP-authenticated session; never submit anonymously | API auth middleware |
| INV-03 | `SUBMITTED`, `SENT`, push-delivered, quote-received, quote-selected, and provider-tapped-Accept are **not** `CONFIRMED` | Server booking machine |
| INV-04 | Confirmation requires eligible provider, specific ambulance/crew, readiness and exclusive atomic assignment | Transaction and domain rules |
| INV-05 | Same idempotency key + creator + operation produces the same logical request/result | Persistent idempotency store |
| INV-06 | A vehicle/crew cannot be assigned to overlapping active bookings; one active assignment per transport need | Database constraint/locking |
| INV-07 | Clinician-specified medical capability cannot be silently downgraded to find supply | Eligibility engine and API validation |
| INV-08 | One provider organisation gets at most one quotation invitation per booking per invitation round, regardless of fleet size | Unique invitation key |
| INV-09 | A quote is not a reservation; one quote may be actively selected, but competitors remain valid until assignment succeeds | Quotation machine |
| INV-10 | Unassigned providers never see requester phone numbers or identifying patient details | Permission policy and minimal offer payloads |
| INV-11 | Location and ETA must disclose freshness; stale GPS cannot be shown as live | Tracking service/UI |
| INV-12 | Geofence/GPS arrival never asserts `HANDOVER_COMPLETED` | Explicit crew action |
| INV-13 | Cancelling after patient onboard cannot instantly terminate clinical custody or close the trip | Transition guard |
| INV-14 | App displays fare only; no in-app money movement, payment-status verification, receipt or refund | UI/API scope |
| INV-15 | Official emergency calling cannot be blocked due to prior cancellations or a marketplace risk flag | Public app/security |
| INV-16 | A pending/offline request cannot be labelled sent or confirmed without authoritative server acknowledgement | Client queue/status |
| INV-17 | On every final **NO_PROVIDER**, **CLOSED_UNFULFILLED**, or **replacement failed** outcome, show **Government Emergency Help** with one-tap native dialler actions for **112** and **108 (where applicable)**; never require OTP or imply a government booking | Public app/UI state tests |

## 4. Roles, channels, and responsibility

| Role | Channel | May initiate | May confirm/assign | May record trip milestones |
|---|---|---|---|---|
| Public/private requester | Public mobile app | Own private booking after OTP; official calls without OTP | Accepts quote/terms, **not** vehicle assignment | No (may report issues) |
| Hospital-assisted creator | Public app hospital mode | Hospital-based request; edits own primary duty contact | Accepts quote, **not** clinical capability or provider readiness | No |
| Provider owner / solo operator | Provider mobile app | Provider response and vehicle nomination | Yes, when authorised and all checks pass | Only authorised provider operations |
| Provider coordinator | Same provider mobile app | Handles organisation-specific offers, quotes, fleet allocation | Yes within delegated rights; must pass crew readiness | Manage own assigned trips within rights |
| Assigned driver/crew | Provider mobile app | Readiness + trip updates while safely stopped | Attests readiness; not owner-only pricing changes | Yes, for their assigned trip |
| Platform admin | Admin web | Verification, suspension, pricing controls and audit/complaints | **Not** normal trip dispatcher or clinical triage | May correct through audited incident process, not fake clinical handover |
| Receiving hospital | Outside platform in MVP (unless separately onboarded pilot privileges) | May confirm acceptance through existing process | Does **not** approve app booking automatically | No default platform access |

**Provider coordinator is optional *per provider*, but its permission and assignment flow are required MVP capabilities.** Provider organisation ≠ platform dispatch team.

## 5. High-level paths and phase separation

```mermaid
flowchart TD
    A[Open public app] --> B{Which service?}
    B --> G[Government emergency help]
    G --> H[Native dialler: 112 / locally applicable 108]
    B --> P[Private ambulance]
    P --> I{Valid OTP-authenticated session?}
    I -->|No| O[Mobile number and OTP sign-in]
    O -->|Failed| H
    O -->|Verified| T[Choose transport journey]
    I -->|Yes| T
    T --> E[Immediate request]
    T --> S[Scheduled transport]
    T --> HT[Hospital-assisted transfer]
    E --> M[Eligibility search and dispatch offers]
    S --> Q{Custom quote needed?}
    Q -->|Yes| C[Multiple provider quotation invitations]
    Q -->|No| M
    C --> V[Requester selects one valid quote]
    V --> F[Selected provider final vehicle/crew confirmation]
    F --> R[Atomic assignment]
    M --> R
    HT --> D[Collect hospital, duty contact, clinical requirements]
    D --> Q
    R --> X{Assignment committed?}
    X -->|No; search still viable| Y[Continue eligible provider search]
    X -->|No provider can be confirmed| N[No suitable private ambulance confirmed]
    N --> GH[Government Emergency Help: Call 112 / eligible 108]
    GH --> ND[Open native phone dialler; no platform dispatch confirmation]
    X -->|Yes| Z[Confirmed, coordinate and track trip]
    Z --> K[Pickup, onboard, destination, crew handover]
    K --> L[Completed and access narrowed]
```

The diagram is illustrative; *hospital-assisted* transfers can be either immediate or scheduled, and urgent transport must not be delayed for quotation comparison.

## 6. Workflow A — Immediate accident / home emergency (P0)

### 6.1 Signed-out entry and authentication

| Step | Actor/action | Backend check/write | Public-facing state | Exceptional behaviour |
|---|---|---|---|---|
| A-01 | User opens Public App | None needed for static government call actions | Two primary choices: **Government Ambulance / Emergency Help** and **Private Ambulance** | If internet is down, government calling option remains accessible when handset can call |
| A-02 | User selects Government Ambulance | No private request created | Tap-to-dial regional official number; no confirmation/tracking claim | Never imply connection to government dispatch/availability |
| A-03 | User chooses Private Ambulance | Check valid OTP-verified session | Login if required, otherwise private journey | OTP failure: private request unavailable, official call actions remain visible |
| A-04 | User confirms pickup, then completes one progressive PUB-08 page for patient count, observed situation, clinical-needs source and known/unknown destination | Validate confirmed pickup, editable integer patient count, separately justified patient needs and required/unknown capability; preserve minimal sensitive data | Continue to distinct request review with **emergency call option** | Nearby hospitals use confirmed pickup coordinates; manual/unknown destination permitted for emergencies; do not diagnose or auto-allocate ALS/BLS |
| A-05 | User confirms submission | Create one booking/transport need using stable idempotency key | **Request received** only after server acknowledgement | If no acknowledgement: **Confirmation unknown**, never assume booking failed/succeeded |

**Consent/contact:** Ordinary private booking uses creator's OTP-verified number for coordination; disclose that it becomes visible only to the finally assigned provider team. Requester phone is never put in broad offer or push payloads. No automatic callback service.

### 6.2 Matching, offer and dispatch

| Step | Actor/action | Backend check/write | Requester view | Provider view |
|---|---|---|---|---|
| A-06 | Server starts dynamic discovery | `SUBMITTED` → `MATCHING`; filter verified organisation/vehicle/crew/capability, operational hours, declared pickup coverage, current readiness and road-feasible ETA | **Finding a suitable ambulance** | No contact access yet |
| A-07 | Server issues a bounded set of offers | `MATCHING` → `AWAITING_ACCEPTANCE`; one logical booking, offer IDs + expiry, in-app inbox items and push attempts | **Waiting for provider response** | Owner/on-duty coordinator receives action to accept/decline; solo owner receives directly |
| A-08 | Provider reviews an offer | Confirm capability, willing to serve pickup, approximate ETA, available vehicle/crew, rate basis | No false promise | Accept/Decline; may propose only eligible resources; no sensitive identity/phone exposed |
| A-09 | Authorised owner/coordinator selects ambulance | Server validates org scope, equipment, clinical floor, shift/vehicle readiness and no existing reservation | Still **not confirmed** | Selected driver/crew required to attest safely, or authorised fleet-readiness record verified |
| A-10 | Server commits assignment | Atomic winner selection and vehicle/crew reservation, audited transition to `CONFIRMED`; close competing offers | **Confirmed** + provider, vehicle, contact actions, latest feasible ETA, track | Winner sees assignment; non-winners see withdrawn/lost; only winner gains contact data |
| A-11 | Driver starts pickup journey | Explicit authorised action `CONFIRMED` → `EN_ROUTE_PICKUP` | Ambulance on way with last location + timestamp | Assigned trip and safe GPS reporting |

**Timing rules:** Offer response deadline, batch size, road ETA feasibility and search expansion are **pilot configuration**, not hard-coded universal 15 km/30 km limits. Do not wait indefinitely for distant providers. Do not interpret provider push notification receipt as acceptance. If no verified suitable provider can be confirmed, show **No suitable private ambulance confirmed** plus a prominently visible **Government Emergency Help** action containing **Call 112** and **Call 108 (where applicable)**, along with truthful private-search retry options. No login, OTP, payment, or private-provider success is required for government calling.

#### 6.2.1 PUB-16 requester-facing active provider-response list

**UI visibility rule (11 November 2026):** The *Ambulance Providers* section on the shared immediate `PUB-15`/`PUB-16` experience is a transient view of **active server-confirmed offers**, not a record of every organisation ever considered or contacted. This applies to immediate accident, home emergency and immediate hospital-assisted dispatch; scheduled custom quotation invitations and comparison follow §§7–9 instead.

| Authoritative offer/booking condition | Public provider-response list behaviour | Authoritative history / next step |
|---|---|---|
| `CREATED` (inbox not yet persisted) | Do not show the organisation as contacted | Offer creation is not delivery |
| Current actionable, unexpired `SENT` offer with persisted inbox item | Show one organisation card, **“Request Sent”**, with a plain waiting-for-provider explanation | Push attempt is separate from inbox persistence and actual receipt |
| `DECLINED` | Remove provider card after confirmed update; **do not show “Provider Said No”** | Retain decline, actor, time and booking linkage; consider next eligible providers |
| `EXPIRED` | Remove provider card; **do not show “No Reply”** | Retain timeout and deadline evidence; continue safely or end search |
| `WITHDRAWN` or `LOST_RACE` | Remove provider card; show no internal closure/race jargon | Retain closing/winner/loser events; prevent extra assignment |
| Provider requests acceptance / starts resource nomination | Keep **“No ambulance confirmed yet”** until authoritative assignment commit; do not infer provider read or final acceptance | S3 validates current role, requirements, crew readiness and conflicts |
| `CONFIRMED` after S3 exclusive suitable vehicle+crew commit | Navigate to `PUB-20`; do not leave stale competing cards visible | Commit remains source of truth; assigned provider information becomes authorised |
| No active offers and server still `MATCHING` / valid search expansion | Hide the response list; show **“Finding Other Ambulances…”** | Same booking/transport need, bounded new eligible search |
| Final `NO_PROVIDER` / `CLOSED_UNFULFILLED` | Hide the list; show honest no-provider outcome and official 112/applicable 108 dialler access | Do not imply an ambulance or government dispatch was assigned |

**Count and refresh rules:** A count beside the list represents only **currently active visible provider organisations for that one booking**, never historical contacts, number of fleet vehicles or push attempts. Do not display a card solely due to a local optimistic event or stale push; reconcile each change from S3's authoritative offer/booking state. Network loss shows last-known/unverified state rather than false current availability. One incident containing multiple patients has independent booking statuses and provider lists. Removed public cards remain available in backend event history and permissioned Admin audit views. These are presentation rules; they do **not** change §15.2 offer transitions, dispatch batch rules or assignment semantics.

### 6.3 Immediate request: from pickup to handover

| Step | Authorised trigger | Booking transition | Required evidence/UI |
|---|---|---|---|
| A-12 | Assigned crew manually records pickup arrival; GPS may assist suggestion only | `EN_ROUTE_PICKUP` → `AT_PICKUP` | Timestamp, actor, optional coordinates; requester notified |
| A-13 | Crew confirms patient actually onboard | `AT_PICKUP` → `PATIENT_ONBOARD` | Actor/time and operational acknowledgement; no auto-inference from moving GPS |
| A-14 | Crew begins journey to appropriate destination | `PATIENT_ONBOARD` → `EN_ROUTE_DESTINATION` | Destination where known; must coordinate clinical destination choice outside app when needed |
| A-15 | Crew records arrival at destination | `EN_ROUTE_DESTINATION` → `AT_DESTINATION` | Arrival time; **not** proof of handover |
| A-16 | Crew confirms receiving handover | `AT_DESTINATION` → `HANDOVER_COMPLETED` | Time, actor, receiver/department when practicable; attestation source recorded |
| A-17 | Assigned provider closes trip | `HANDOVER_COMPLETED` → `COMPLETED` | Audit closure; sharing/calling access narrowed/ended |

If the patient cannot be handed over, keep the trip open at destination with a recorded operational exception; **never** force auto-completion based on arrival geofence. See §11 for cancellation/diversion.

### 6.4 Immediate emergency worked example (all times illustrative)

| Time | Event | Server status | Notification |
|---|---|---|---|
| 10:00:00 | OTP-logged-in person submits Hosur pickup | `SUBMITTED` | Server acknowledgement |
| 10:00:02 | 3 medically eligible providers receive offers | `AWAITING_ACCEPTANCE` | Offer inbox + push attempts |
| 10:00:18 | Provider A rejects | Still awaiting | Provider A rejection recorded |
| 10:00:20 | Coordinator B nominates vehicle, crew readiness verified | Transaction pending | No public confirmation yet |
| 10:00:21 | Assignment succeeds | `CONFIRMED` | Requester and winner; other offers close |
| 10:02 | Crew begins pickup approach | `EN_ROUTE_PICKUP` | Live tracking enabled |
| 10:15 | Crew reports pickup arrival | `AT_PICKUP` | Arrival notice |
| 10:20 | Patient onboard and journey begins | `PATIENT_ONBOARD` → `EN_ROUTE_DESTINATION` | Trip-status updates |
| 11:10 | Destination reached | `AT_DESTINATION` | Arrival, not handover |
| 11:20 | Receiving handover recorded | `HANDOVER_COMPLETED` → `COMPLETED` | Trip closure |

These are **not** promised response times or emergency SLAs.

### 6.5 No private provider confirmed — Government Emergency Help fallback (P0)

**Trigger:** A private ambulance request has been submitted but no eligible provider can be confirmed after the configured search/offer rounds, every invited provider rejects or times out, or a confirmed ambulance cancels and no suitable replacement is secured. A scheduled quotation request with no quotes also exposes emergency help, clearly labelled for **medical emergencies**, not as a scheduled transport substitute.

| Step | Trigger/actor | Public app behaviour | Backend behaviour |
|---|---|---|---|
| N-01 | Search/offers exhausted | Display **No suitable private ambulance confirmed**. Do not say an ambulance is on the way. | Persist authoritative `NO_PROVIDER` or `CLOSED_UNFULFILLED`, including reason and last attempt time. |
| N-02 | Same screen, immediately | Show prominent **Government Emergency Help** section with **Call 112** and **Call 108** where applicable to the user's region, with the native phone icon. **No OTP/login requirement to call.** | No government dispatch request is created; no external government integration assumed. |
| N-03 | User taps 112 or 108 | Open the handset's **native dialler** with selected number; disclose that the app cannot verify whether a call connects or an ambulance is assigned. | Do **not** mark private booking confirmed, dispatched or converted to a government booking. |
| N-04 | User wants to continue private search | Offer **Retry Private Search** only if operationally feasible, preserving the same incident/transport need and preventing duplicates; show honest status. | Re-evaluate availability/capability, record a new bounded search round under same logical booking (or explicit controlled resubmission where required). |
| N-05 | No network/internet | Keep emergency dialler actions accessible when cellular calling is available; otherwise state that calls/requests cannot be transmitted. | Do not claim success without acknowledgement. |

**Suggested screen wording:**

> **No private ambulance confirmed.** We could not arrange a suitable private ambulance for this request. **For a medical emergency, call government emergency services now.**
>
> **[Call 112]  [Call 108 — where available]**
>
> *These buttons open your phone dialler. This app does not book a government ambulance or know whether a vehicle has been dispatched.*
>
> **[Retry Private Ambulance Search]** (only when eligible; never portrayed as a substitute for emergency calling)

**Rules:** This fallback is mandatory for immediate emergency requests and for failed pre-pickup replacement searches. The official numbers are also accessible from the initial signed-out screen, and are never hidden because of account restrictions, an expired OTP, repeated cancellations, or a backend outage. Region-specific number availability and labelling must be configured/verified for launch; **112** is the integrated national emergency access number and **108** is displayed only where applicable. Do not promise a free private ambulance or guaranteed government availability.

### 6.6 Fare visibility during immediate request (PRD §10.2A)

- **Before submit (PUB-14):** S3 may return a per-need `INDICATIVE_RANGE` only when the **current bounded, verified, operationally eligible provider batch** is entirely priced under comparable complete lawful rate cards and pickup/destination/requirements/road route are known. Two or more distinct provider organisations yield min/max and provider count; exactly one yields `INDICATIVE_SINGLE`. Never average all registered providers or weight by fleet size. Eligibility does not imply acceptance. Unknown destination/category/extras, custom-quote candidate, stale tariff, routing failure or unpriced expansion yields `FARE_PENDING`; keep urgent **Submit Request** and 112/applicable 108 available.
- **After S3 assignment commit:** Display the **winning provider's** itemised current tariff-derived estimate or itemised disclosed terms, with known versus unresolved permitted charges; never substitute PUB-14's range as the actual assigned price. No provider acceptance is a clinical or price estimate from the platform if eligibility has not been committed.
- **No price/price change:** Price uncertainty or a dispute may require follow-up but cannot block an immediate emergency dispatch, post-onboard coordination, official calling or crew attestation. No instant quote-comparison loop, advance payment, paid status or platform collection. See PRD §10.2A for full calculation, regulatory checks and sample arithmetic.


## 7. Workflow B — Routine scheduled journey with approved rate card (P0)

For predictable non-emergency transport where the provider has a valid tariff and no specialised quotation is necessary:

1. OTP-authenticated requester selects **Scheduled** and enters planned pickup date/time, location, known destination, required medically appropriate transport capability and any prescribed support.
2. Backend creates one booking and filters providers by the **future service window** as well as coverage, fleet/capability and allowed rate cards. Current online availability alone is **not** proof a future shift is staffed.
3. App shows **Estimated fare** and its included/excluded charge basis. User can review permitted provider terms before committing to an offer.
4. A suitable provider owner/coordinator receives a scheduled assignment offer in app/push; they accept with an identified eligible vehicle/crew (or an approved future roster commitment). The backend ensures there is no overlap with existing scheduled assignments.
5. Requester explicitly accepts the applicable confirmed rate/terms when required; **both provider commitment and price agreement are needed**. Order of those two approvals may vary, but neither alone equals confirmation.
6. Transaction commits the future slot and booking becomes `CONFIRMED` (scheduled). Show **Scheduled / not yet dispatched** and no false live route until departure.
7. Before pickup, the provider runs a **day-of readiness recheck** for vehicle, crew and equipment; any failure creates an urgent operational exception and rebooking/replacement workflow. The requester is notified; never pretend the vehicle has departed.
8. Driver explicitly starts `EN_ROUTE_PICKUP`, then follows §6.3 trip milestones.
9. Provider collects cash/UPI/bank funds **directly outside app** as applicable. App displays fare/terms only and never marks payment paid, pending, refunded or receipted.

**Edge cases:** Out-of-date rate card → block quote/offer until reviewed. Scheduled ambulance conflicts → provider must nominate another eligible resource or decline. User changes pickup/date/clinical needs → reconfirm price and provider assignment; don't silently rewrite a confirmed commitment.

### 7.1 Pricing source, agreement and revised terms

- S2 rate card must be **operator-declared, Admin-reviewed, legally scope-checked, effective and versioned**, including base, included distance, slab charges, inclusions, permitted extras, lawful tax basis and declared chargeable route basis. A platform review is **not** a government-approved operator fare.
- S3 computes against the current, authoritative route/requirements and validates the entire disclosed amount against applicable regulatory inclusions/maxima. Only the specific provider/version's complete pricing may be accepted; a generic PUB-14 candidate range is not a scheduled commercial agreement.
- Preserve agreement to the exact provider/version/terms before provider final vehicle/crew confirmation. Material repricing, tariff supersession or new required extras must trigger fresh disclosure and, where required, renewed requester agreement; no quiet fee additions or implicit winning-provider substitution. No off-platform payment status is collected. Complex planned trips use Workflow C's itemised custom quotations instead.


## 8. Workflow C — Scheduled custom quotation, multiple providers (P0)

### 8.1 Quotation round and mandatory per-provider notice

| Step | Actor/action | Persisted outcome | Notifications/visibility |
|---|---|---|---|
| C-01 | User requests specialised, long-distance or exceptional scheduled transfer | Exactly one `Booking`; `MATCHING` → `AWAITING_QUOTES` | Requester sees **Awaiting quotations**, not confirmed |
| C-02 | Backend finds distinct medically eligible provider organisations | One `QuotationInvitation` per `(booking, organisation, round)` in bounded configurable batch | **Each** organisation gets actionable provider inbox entry + push attempt routed to on-duty authorised coordinator; otherwise owner/solo operator |
| C-03 | Provider/coordinator opens invitation | Server verifies same org, expiry, permissions, future coverage/capability | Provider sees route/requirements with minimal data, no patient name or requester phone |
| C-04 | Each provider quotes, declines or remains silent | Versioned `ProviderQuotation`, itemised fare, support, included terms, planned pickup, expiry or invitation decline/expiry | Requester receives new/revised-quote notification; competing providers cannot see one another's quotes |
| C-05 | Requester compares independent active quotes | No assignment yet; status `QUOTES_AVAILABLE` | Compare fare, inclusions, medically suitable capability, terms, date/time and expiry; quote counts can change |
| C-06 | Requester accepts **one** quote and terms | `QuotationSelection`; lock to one active selected quote/version; `AWAITING_PROVIDER_CONFIRMATION` | **Selected provider** gets separate actionable **Final confirmation required** inbox/push alert; other quotes remain active until winner commits |
| C-07 | Selected provider confirms specific vehicle, crew, future slot and readiness arrangement | Transaction validates quote still valid, provider authorisation, assignment exclusivity, capability and commitment | Requester stays **Awaiting provider final confirmation** during processing |
| C-08 | Assignment commits | Booking `CONFIRMED`; selected quote `CONFIRMED_WINNER`; others `CLOSED_NOT_SELECTED` | Requester + winner receive confirmation; all affected competing providers receive quote-closed/non-selection notice |
| C-09 | Planned pickup approaches | Day-of crew/equipment/vehicle recheck, then `EN_ROUTE_PICKUP` | Requester notified if at risk; normal tracking begins on actual dispatch |

**Each quotation is per *provider organisation*, not per vehicle.** Provider with 10 vehicles should not get 10 invitation records/alerts. A targeted provider can have multiple authorised staff device endpoints, but the **organisation-level invitation** remains unique; retry pushes must not create duplicate invites.

### 8.2 Quotation lifecycle and UI copy

- Invitation: `CREATED` → `SENT` / `VISIBLE_IN_INBOX` → `QUOTED` | `DECLINED` | `EXPIRED` | `CLOSED`.
- Quote: `SUBMITTED` → `ACTIVE` → optionally `REVISED` (prior version superseded) → `SELECTED_PENDING_PROVIDER_CONFIRMATION` → `CONFIRMED_WINNER` or `FAILED_SELECTION`; independent terminal exits: `WITHDRAWN`, `EXPIRED`, `CLOSED_NOT_SELECTED`.
- Notification attempt: `PENDING` → `ATTEMPTED` → delivery outcome where available. **Delivery attempt ≠ read ≠ provider action ≠ booking confirmation.**
- Status copy: **Quote received** (not selected); **Quote selected — waiting for provider confirmation**; **Booking confirmed — scheduled** (only after assignment commit).

### 8.3 Quotation failure cases

| Failure | Server action | Requester action/view | Provider action/view |
|---|---|---|---|
| No invited provider responds | Expire invitation round after configured deadline | **No quotations received**; retry/new search, visible **Government Emergency Help** with 112 and locally applicable 108 for an actual medical emergency | Expired inbox item |
| Push fails/phone offline | Keep invitation in authoritative inbox, retry alert safely | No invented provider acknowledgement | Open inbox on reconnect; may respond if not expired |
| Provider submits same quote twice | Idempotent upsert/version command returns current quote; no duplicate notification event | One current quote per provider | Existing quote shown |
| Quote expires while user is reading | Reject selection transaction | **Quotation expired; refresh offers** | Quote expired |
| Selected provider declines/times out | Mark selection `FAILED_SELECTION`; release temporary hold; do not mark booked | Choose another still-valid quote; availability reconfirmed | Failed selection notice |
| Selected vehicle already reserved elsewhere | Atomic commit fails; no duplicate reservation | Not confirmed; choose another eligible vehicle or provider | Conflicting-resource error |
| Another provider quote expires during final confirmation | Expire normally without closing booking | Fewer fallback quotes | Quote expiry visible |
| User tries selecting second quote while first is processing | Reject/serialize; one active selection per booking | **Please wait / cancel previous selection** | No double confirmation request |
| User withdraws scheduled booking before assignment | Cancel booking + all open invitations/selections/quotes | Cancelled and no ambulance assigned | Closure notifications |
| Provider revises fare after user selection | Selected version immutable; require a new explicit price agreement and availability recheck | **Revised quote — review again**, not auto-agreed | Revision action audited |
| Selected provider confirms after selection deadline | Reject stale final-confirmation attempt | Never show booked; choose valid alternative | Request expired |

**Example:** On a single Hosur–Bengaluru request, A, B and C may quote ₹8,000 / ₹7,500 / ₹8,500, respectively (fictional). User selects B; B alone is asked for final vehicle/crew confirmation. If B fails, A/C remain available only while their quotes are still valid and they reconfirm capacity. **Never auto-award to A** without the user selecting its fare and the provider confirming.

### 8.4 Why custom quotations are not emergency dispatch

An immediate medical emergency must not wait for three providers to price the journey. Use clinically appropriate verified **dispatch offers** and the permitted disclosed price/rate basis, with official 112/108 call actions always accessible. A quotation-only invitation cannot be used to claim a vehicle is en route.

## 9. Workflow D — Hospital-assisted request in Public App (P0)

**The requester uses the Public App, not a hospital portal.** A private booking always requires verified mobile OTP authentication, but selecting a hospital does **not** prove hospital employment.

### 9.1 Screen and backend journey

| Step | Public app action | Server/permission rule | Provider action/result |
|---|---|---|---|
| H-01 | Login using own mobile + OTP; select **On behalf of a hospital** | Keep authenticated `creatorUserId`; do not assign hospital staff rights based on selection | No offer yet |
| H-02 | Find pickup hospital in directory, or manually enter name, address, pin, ward, gate and landmark | Hospital directory `verified/unverified` is distinct from user/employee verification | Pickup location can be an unregistered hospital |
| H-03 | Enter **primary duty/pickup number** and department; optional backup | Save creator contact separately; validate format; label entered number `staff-reported/unverified` unless independently approved | Driver will later call primary duty contact, not automatically the booking creator |
| H-04 | Specify immediate or scheduled transfer, patient count and minimum required clinical support | Preserve clinician-declared vs user-declared source; don't diagnose/downgrade; separate patient needs | Eligible medical capabilities used for search |
| H-05 | Enter destination if known and **receiving-hospital acceptance**: Confirmed / Pending / Unknown | Record declaring party, method, time/reference where available; label as **user/staff attestation** absent verified integration | Do not imply bed/receiving acceptance is guaranteed |
| H-06 | Review contact-sharing notice, permitted price basis and request | Create one booking with idempotency key; same matching/dispatch or scheduled-quote engine as public flow | Provider gets minimum required offer/quote fields |
| H-07 | Await operator response/quote selection and final assignment | Same transactional rules as §6–8 | Coordinator or solo owner nominates eligible ambulance; crew readiness checked |
| H-08 | Booking confirmed; use **Call Driver** / **Call Provider** | Reveal only assigned team's contact; give driver/owner authorised **Call Primary Duty Contact** and labelled fallbacks | Native dialler calls; no VoIP, platform callback or call recording |
| H-09 | Track trip and optionally edit active pickup contact | Creator authorised to edit **contact**, not transfer account ownership | Assigned provider gets updated number and notification |
| H-10 | Provider crew manually records pickup, transport, destination and handover | `AT_DESTINATION` never auto-converts to handover | Crew records receiver/dept/time where practicable |

### 9.2 Hospital identity and permissions

- **Verified hospital directory entry** means the platform checked the organisation/location, **not** that the OTP user works there.
- **Unverified or unlisted hospital** may be used as a pickup point, without a badge claiming the user is an authorised employee.
- **Pilot-only verified staff privileges** require a separately approved organisation-member relationship; do not infer membership from hospital name, email format, mobile number or uploaded user claims.
- MVP allows the authenticated **creator to view/edit their own booking**. Access to all transfers at a hospital and cross-staff formal ownership transfer is **P1**, except when explicitly approved and fully implemented for a pilot partner.
- Minimise patient identifiers. A broad quote invitation must not contain patient name, medical report files or contact numbers.

### 9.3 Duty shift changes (P0 contact update; P1 formal owner transfer)

**Scenario:** Nurse A creates a booking at 17:00. The pickup is at 18:30, after a shift change at 18:00.

1. Nurse A (still authenticated **booking creator**) opens active booking → **Edit Pickup Contact**.
2. Enters Nurse B/duty desk number; app explains that the provider will use this as the **new primary contact**.
3. Server verifies `creatorUserId` + editable trip phase + valid contact format; writes an **audited new contact version**, keeping old history.
4. Server updates the call target for the assigned team and sends an in-app/push **Contact changed** event to driver and owner/coordinator. If assignment is not yet confirmed, keep the contact private until winner assignment.
5. Driver app refreshes contact from server; it must not rely on stale cached number. If the old number was already called/saved, our app **cannot erase external phone call logs**.
6. Booking ID, requester identity, fare and assigned vehicle do **not** change merely because contact changes.
7. If Nurse A is unavailable to edit and the hospital is not separately verified/onboarded, Nurse B **cannot take over** by simply claiming the hospital name. Existing authorised contacts coordinate by ordinary phone, or the service follows an approved incident process.

**P1:** Proper ownership transfer between Nurse A and Nurse B is allowed only with separately authenticated, verified hospital memberships and audited authorisation.

### 9.4 Unreachable duty contact

- Show **Pickup contact unreachable / contact issue reported**, based on provider reporting; do not claim phone call success because the dialler opened.
- Offer authorised backup or creator fallback if available and disclosed. Avoid automatically revealing unrelated staff numbers.
- Do **not** cancel an urgent request solely because a contact did not answer. Where safe pickup details are insufficient, provider must follow documented operational procedures and communicate accurate status.

### 9.5 Receiving hospital and handover

- For planned clinical transfers, requester/referring clinical team arranges destination acceptance using existing phone/hospital processes when no platform integration exists.
- Our UI should show **Acceptance: Staff-reported Confirmed / Pending / Unknown**, never **Platform verified** unless there is a trusted integrated/approved source.
- For urgent cases with destination unknown, do not block official emergency assistance on a form. Any subsequent destination update must be an authorised, clinically coordinated change.
- GPS proximity to receiving hospital may suggest arrival to the driver; only the authorised crew's explicit action creates `HANDOVER_COMPLETED` with a timestamp and appropriate receiver details.

## 10. Workflow E — Provider organisation, coordinator and driver (P0)

### 10.1 Organisation and vehicle onboarding

1. Provider owner submits identity, business/vehicle information, permits/insurance, vehicle category, equipment, crew qualification records, service/pickup coverage, hours and rate-card basis.
2. Admin verifies documents and relevant capability evidence; marks organisation/vehicle/crew active only when approved. **Self-declared ALS capability alone is insufficient.**
3. Owner adds one or more vehicles, crew members and optional coordinators. Access is limited to the owner organisation; coordinator permissions may be granted/revoked and are audited.
4. Owner/coordinator sets rosters and availability; assigned driver/crew or an approved audited fleet process confirms readiness at suitable times.
5. Vehicle becomes **eligible for search** only when all applicable checks are current (including location freshness/coverage); being registered is not the same as being bookable.

### 10.2 Solo provider vs coordinated fleet

| Decision point | Solo owner/driver | Provider with coordinator |
|---|---|---|
| Incoming dispatch offer | One assigned authorised owner/driver inbox | Owner/coordinator organisation inbox; routed to on-duty authorised user |
| Incoming custom quotation invitation | Owner can quote | Authorised coordinator/owner can quote |
| Choose vehicle | Own eligible vehicle | Coordinator nominates one from own verified eligible fleet |
| Crew readiness | Driver safely attests, or approved readiness process | Assigned crew safely attests, or approved audited fleet process |
| Final confirmation | Authorised acceptance + exclusive assignment | Coordinator selection + readiness + exclusive assignment |
| Price editing | Owner only | Owner or expressly delegated coordinator |
| Driver trip controls | Assigned driver/crew | Assigned driver/crew; coordinator sees authorised operational overview |

### 10.3 Availability lifecycle

| Vehicle/crew condition | New offer eligible? | Authoritative update |
|---|---|---|
| `AVAILABLE_READY` | Yes, if coverage/capability/current data match | Current valid readiness + server |
| `OFFER_PENDING` | May be tentatively held by policy, **not** booked | Server short-lived offer/hold control |
| `ASSIGNED_RESERVED` | No overlapping assignment | Atomic assignment transaction |
| `EN_ROUTE_PICKUP` / `ON_TRIP` | No | Assigned trip state |
| `REFUELING` / `CLEANING` / `RESTOCKING` / `REST` | No | Provider/crew status |
| `OFFLINE` or `STALE_LOCATION` | Not presented as reliably live/ready; eligibility per safe policy | Server freshness rules |
| `OUT_OF_SERVICE` / `SUSPENDED` | No | Provider/admin, audited |

After `COMPLETED`, vehicle returns to a **post-trip readiness check**; it is not automatically bookable at the moment the trip closes. A future scheduled commitment and a present-time on-trip assignment must be protected against conflicts in both directions.

### 10.4 Crew-safe interaction

- Do not require drivers to tap accept, choose quotes or record non-urgent notes while driving.
- Readiness and journey milestone interactions must be completed when safely stopped or through approved provider procedures; automatic location updates must follow platform/mobile permissions and must not be presented as clinical confirmation.
- Any reported medical/equipment mismatch or breakage makes the vehicle ineligible for the affected capability until reverified.

## 11. Cancellation, withdrawal, provider failure and diversion

### 11.1 Cancellation policy matrix

| When/why | Who may act | Backend transition | What each side sees |
|---|---|---|---|
| Request still searching / quotes open | Creator | Booking → `CANCELLED`; withdraw offers, expire/close invitations, release transient holds | Creator sees cancelled; invited providers see withdrawn/closed |
| Emergency booking confirmed, **before pickup** | Creator | `CONFIRMED` / `EN_ROUTE_PICKUP` / `AT_PICKUP` → `CANCELLED`, with reason and recorded stage | Provider immediately alerted; no requester cancellation fee in MVP |
| Provider withdraws **before patient onboard** | Assigned owner/coordinator/authorised provider | Close that assignment with cancellation reason; booking → `REPLACEMENT_SEARCH` | Requester told assigned ambulance is **no longer coming**; replacement not guaranteed |
| Selected scheduled quote fails final confirmation | Selected provider or timeout | Selection → `FAILED_SELECTION`; booking returns to `QUOTES_AVAILABLE` where viable | User chooses a **still-valid**, eligible quote; no auto-assignment to competitor |
| Scheduled non-emergency cancellation | Creator or agreed provider | Close planned commitment; preserve displayed accepted terms and actor | No gateway, automatic fee collection or refund handling in app |
| Patient is **already onboard** | Assigned clinical/operational team | **Do not** transition directly to `CANCELLED` | Manage clinically coordinated destination change/diversion/termination/handover with auditable outcome |
| Unexpected no-show / unsafe arrival | Authorised assigned provider + incident process | Specific operational exception, audited; possible subsequent cancellation/replacement | No invented completed handover or paid fee |

**Cancellation data:** Capture actor, stage, time, reason, prior status, vehicle/assignment, and available *reliable* dispatch evidence. A driver tapping **Departed** alone is not definitive proof of movement; preserve GPS/timestamps and resolve disputes honestly.

### 11.2 Replacement flow (before patient onboard)

```mermaid
flowchart TD
    A[Confirmed assigned provider becomes unavailable] --> B[Close that assignment with reason]
    B --> C[Notify requester: original ambulance no longer assigned]
    C --> D[REPLACEMENT_SEARCH on same booking]
    D --> E[Search equally or more clinically suitable eligible providers]
    E --> F{Valid replacement accepts and commits?}
    F -->|Yes| G[New historical assignment record; one active assignment]
    G --> H[Notify new provider/requester; refresh calling and tracking access]
    F -->|No| I[No suitable private replacement confirmed]
    I --> J[Show Government Emergency Help: Call 112 / eligible 108; honest retry/closure]
```

Do not treat a replacement as a brand-new patient booking; preserve the booking and incident linkage. Clear old provider's *in-app* contact/location access as soon as reassignment is committed (or assignment is revoked), and provide no access to patient details for unrelated new candidate providers. If the original provider cancelled while transporting a patient, **this flow is not sufficient**; use clinical procedures.

### 11.3 Patient already onboard — protected path

Suppose a family presses **Cancel** while the vehicle is between Hosur and Bengaluru. The app must not: (i) instantly close the trip, (ii) free the ambulance for a new job, (iii) erase tracking history, or (iv) direct crew to leave the patient.

Instead: show **Contact assigned crew/provider about a change**; the crew and relevant clinical personnel coordinate a safe destination change or handover. Record `CLINICAL_DIVERSION` or another properly defined operational exception, and end only after an appropriately documented handover/outcome. This is *not* medical decision-making by the app or a non-clinical coordinator.

### 11.4 Scheduled cancellation terms

The app can **display** permitted, previously agreed cancellation conditions. It does not charge, recover, debit, settle or refund anything. Requester and provider handle any lawful cash/UPI/bank arrangements independently; the system must not claim a fee was successfully collected. Emergency cancellation remains fee-free to the requester under the MVP policy.

## 12. Duplicate requests and misuse controls

### 12.1 Distinguish double-clicks from legitimate multi-patient emergencies

| Case | Required behaviour |
|---|---|
| Same client request retried after a timeout | Same idempotency key → **same booking**; never a second dispatch |
| Same account requests ambulance again for same patient/incident | Show active booking and ask to manage it; block duplicate active assignment without a safe distinct-need justification |
| One witness reports three injured patients | Create 3 distinct transport needs under 1 incident; separate suitable assignments permitted |
| Father and brother separately request for same patient | Flag probable duplicate using conservative indicators; **ask confirmation**, do not auto-merge/deny distinct patients |
| Two different patients at same building at same time | Must not be merged merely by location/time similarity |
| Provider attempts to assign the same ambulance to two patients | Reject overlapping resource reservation transaction; keep second request unconfirmed |
| A prior 108/direct-phone booking exists | Platform normally cannot discover this; prompt user to indicate other arrangements where practical |

### 12.2 Repeated cancellations

- Record cancellation reasons, timestamps and whether the provider reported departure, with reliable supporting events where available.
- Example **pilot-only review signal**: three post-dispatch cancellations in seven days; not a universal ban threshold or proof of abuse.
- Admin reviews context, including genuine reasons like other ambulance arrival, treatment change, provider delays and wrong pickup information.
- Any stricter checks for **non-emergency private** requests require reviewed policy and must not block official 112/108 access. Private booking already requires mobile OTP for all users.
- Never infer malicious intent from one household/shared phone, disability, connectivity issues or emergency recurrence alone.

## 13. Connectivity loss and recovery

| Network situation | Client behaviour | Server/client reconciliation |
|---|---|---|
| Internet down before private submission | Show **Not sent**; do not store a false server booking | Official phone dialler available where calling works |
| Request attempted; no acknowledgement arrives | Show **Confirmation unknown**, not definite failure | On reconnect lookup by idempotency key; retry the **same** key if safe |
| Server has booking but client timed out | Display authoritative existing booking and current state | No new booking/offer batch from duplicate client retry |
| Provider app offline after invitation created | Keep persisted inbox task; best-effort push retry | Expired invitation cannot be answered late |
| Driver GPS stops updating | Show **Last updated [time]**, disable confident live ETA | Preserve last known location as stale, not current position |
| Mobile data unavailable but phone calling works | Offer 112/locally eligible 108 and known authorised contact where already cached/accessible | Native phone call is not a platform dispatch confirmation |
| SMS available but internet unavailable | **No SMS dispatch** unless an actual monitored, contracted receiving endpoint exists | Cannot invent an SMS booking destination |
| All signals unavailable | Be explicit that nothing can be sent; show previously cached static help if present | No claim of ambulance assignment or receipt |

**Reauthentication:** On reconnect, session may be expired; require safe reauthentication for private booking details. Reconciliation must not duplicate the original booking or leak data to a different account.

## 14. Live tracking, contact and location visibility

### 14.1 Tracking data source and presentation

- MVP tracking input: **assigned driver/ambulance app device GPS** (subject to device permissions, background execution limitations, connectivity and operating system settings). No vehicle-installed tracker is assumed.
- Driver app sends `vehicle/assignment ID + coordinates + accuracy + capturedAt + receivedAt + source` after server authentication; reject impossible/out-of-order or unauthorised updates according to configured validation rules.
- Server stores only location data needed for the active trip/operational audit, with retention determined before launch. Public tracking view is gated to the **confirmed active assignment** and authorised requester.
- Display a vehicle marker on a map only when there is a sufficiently fresh, trusted fix. Always give freshness indicator. ETA is a **road-route estimate**, not guarantee; when routing fails/stale, display status/last update rather than fabricated minutes.
- Before a booking is confirmed, show candidate **approximate availability and estimated arrival** rather than exposing every unassigned ambulance's precise live position.
- Source truth for milestone state is authorised crew/server event; GPS can offer arrival suggestions but cannot mark **patient onboard**, **received by hospital**, or **handover complete**.

### 14.2 Who can see what?

| Audience | Location/trip access | Phone access |
|---|---|---|
| Authenticated booking creator | Own confirmed assigned ambulance current permitted status/location/ETA | Assigned driver and approved provider/coordinator while active |
| Assigned driver/crew | Pickup/destination and own trip details | Designated pickup contact, approved labelled backup/creator fallback |
| Assigned provider owner/coordinator | Own organisation's active assigned trips | Relevant requester/duty number only while assigned |
| Platform admin | Legitimate operational monitoring, least privilege and audit | Only as strictly needed for support/compliance |
| Unassigned provider/quote recipient | Capability, general pickup/destination context and timings necessary to quote | **No requester or hospital duty phone** |
| Hospital selected from directory | **No default access** based only on hospital name | None |
| Family or receiving hospital | P1 unless separately verified/authorised pilot feature | No default access |

**Access revocation:** When provider assignment is cancelled/replaced, remove former team's in-app call buttons and booking/location access promptly. On completion, end normal active-trip sharing. Numbers previously viewed or stored in external carrier call logs cannot be erased remotely; disclose this limitation in privacy controls.

### 14.3 Tracking UI sequence

1. `MATCHING`/`AWAITING_ACCEPTANCE`: search progress; **no assigned vehicle marker**.
2. `CONFIRMED`: assigned vehicle details, current available/last-known location, ETA **if reliable**, call actions.
3. `EN_ROUTE_PICKUP`: map tracks assigned vehicle to pickup; display last update timestamp.
4. `AT_PICKUP`: pickup milestone; do not infer patient onboard.
5. `PATIENT_ONBOARD`/`EN_ROUTE_DESTINATION`: trip progress and permitted location view, with privacy controls.
6. `AT_DESTINATION`: arrived; **Awaiting handover** as separate pending event.
7. `HANDOVER_COMPLETED`/`COMPLETED`: handover record and closure; no continued public live GPS tracking.

## 15. Formal lifecycle specification

### 15.1 Canonical booking states (proposed PRD refinement)

The PRD lists the following booking states. This document adopts them and **normalises `PROVIDER_CANCELLED` as an assignment outcome/event**, not as a terminal booking status. This avoids losing the original booking during replacement search.

| State | Entry condition | Authorised exit / next state | Guard |
|---|---|---|---|
| `DRAFT` | Form saved only on local/client or server as non-submitted draft | `SUBMITTED`, `ABANDONED` | No provider offer has been sent |
| `SUBMITTED` | Server validates and acknowledges authenticated request | `MATCHING`, `CANCELLED` | Same idempotency key maps to same booking |
| `MATCHING` | Eligibility search running | `AWAITING_ACCEPTANCE`, `AWAITING_QUOTES`, `NO_PROVIDER`, `CANCELLED` | No invented candidate; matching respects capability/coverage |
| `AWAITING_ACCEPTANCE` | One or more unexpired near-term dispatch offers exist | `CONFIRMED`, `MATCHING`, `NO_PROVIDER`, `CANCELLED` | Only fully validated assignment enters Confirmed |
| `AWAITING_QUOTES` | Scheduled quotation invitations open | `QUOTES_AVAILABLE`, `NO_PROVIDER`, `CANCELLED` | One distinct invitation per organisation per round |
| `QUOTES_AVAILABLE` | At least one active comparable quote | `AWAITING_PROVIDER_CONFIRMATION`, `AWAITING_QUOTES`, `NO_PROVIDER`, `CANCELLED` | Selected quote/version must still be valid |
| `AWAITING_PROVIDER_CONFIRMATION` | One quote selected and chosen provider asked to finalise | `CONFIRMED`, `QUOTES_AVAILABLE`, `NO_PROVIDER`, `CANCELLED` | Specific vehicle/crew and future slot eligible; exclusive commit |
| `CONFIRMED` | Assignment committed atomically | `EN_ROUTE_PICKUP`, `REPLACEMENT_SEARCH`, `CANCELLED` | No departure inferred; contact access now scoped to winner |
| `EN_ROUTE_PICKUP` | Assigned crew explicitly starts pickup leg | `AT_PICKUP`, `REPLACEMENT_SEARCH`, `CANCELLED` | Current assignment remains active |
| `AT_PICKUP` | Assigned crew confirms arrival | `PATIENT_ONBOARD`, `REPLACEMENT_SEARCH`, `CANCELLED` | Arrival alone does not imply patient onboard |
| `PATIENT_ONBOARD` | Assigned crew confirms patient has been received | `EN_ROUTE_DESTINATION`, `CLINICAL_DIVERSION` | **No direct `CANCELLED`** |
| `EN_ROUTE_DESTINATION` | Crew starts destination leg | `AT_DESTINATION`, `CLINICAL_DIVERSION` | Authorised destination known/confirmed operationally |
| `AT_DESTINATION` | Crew confirms arrival, not handover | `HANDOVER_COMPLETED`, `CLINICAL_DIVERSION` | No GPS automatic handover |
| `HANDOVER_COMPLETED` | Explicit crew attestation recorded | `COMPLETED` | Required handover evidence captured |
| `COMPLETED` | Trip formally closed | Terminal | Retire contact sharing and active tracking |
| `REPLACEMENT_SEARCH` | Pre-onboard assignment withdrew/failed | `AWAITING_ACCEPTANCE`, `NO_PROVIDER`, `CANCELLED` | Close failed assignment and preserve booking identity |
| `NO_PROVIDER` | All active attempts exhausted or controlled search stopped | `MATCHING` on explicit retry, `CLOSED_UNFULFILLED` | User told **no private ambulance confirmed** |
| `CANCELLED` | Pre-onboard booking cancelled by authorised actor | Terminal | All active offers/assignments closed, audited |
| `CLINICAL_DIVERSION` | Clinical/provider team coordinates safe change after onboard | `AT_DESTINATION`, `HANDOVER_COMPLETED`, documented incident outcome | No non-clinical automated resolution |
| `CLOSED_UNFULFILLED` | No ambulance committed, request closed | Terminal | No success or patient handover claim |
| `ABANDONED` | Draft was never sent/was discarded | Terminal | No active offers/assignment |

**Scheduled confirmation:** `CONFIRMED` for a future journey means a valid *future reservation/commitment*, **not** that the driver has departed or that today's GPS proves the assigned shift will remain ready tomorrow. Track planned pickup, readiness recheck status and exception flags as separate fields/events rather than inventing an `EN_ROUTE` state prematurely.

**Urgent provider failure:** `REPLACEMENT_SEARCH` is permitted from the pre-onboard active assignment states above. If the PRD's older `PROVIDER_CANCELLED` wording appears in UI/mockups, use it as the **reason/event on the failed assignment**, not the booking's final outcome. Any divergent database design must resolve this explicitly before implementation.

### 15.2 Dispatch offer transitions

| Transition | Allowed actor/trigger | Mandatory guard | Side effect |
|---|---|---|---|
| `CREATED` → `SENT` | Backend offer service | Provider eligible; request still open | Persist inbox item, attempt push |
| `SENT` → `ACCEPTED` | Authorised provider owner/coordinator | Offer unexpired, request open, nominated eligible resources/readiness verified, atomic win | One committed assignment; other offers withdrawn/lost |
| `SENT` → `DECLINED` | Authorised provider | Offer still actionable | Re-evaluate other candidates |
| `SENT` → `EXPIRED` | Deadline processing | Current time ≥ server deadline | Reject late accept; search or no-provider |
| `SENT` → `WITHDRAWN` | Request cancellation/other confirmed winner | Offer no longer needed | Non-winners informed |
| Accept attempted → `LOST_RACE` | Concurrent valid accept after another winner | Booking already has committed assignment | No second vehicle dispatch or contact disclosure |

**Provider taps Accept** is a command request, not an authoritative state transition until all transactional checks succeed. Provider app must wait for the server's definitive result.

### 15.3 Quotation invitation and selection transitions

| Entity | Permitted change | Guard / outcome |
|---|---|---|
| Invitation | `CREATED` → `SENT` / `VISIBLE_IN_INBOX` | Persist provider organisation, round and response deadline |
| Invitation | → `QUOTED`, `DECLINED`, `EXPIRED`, `CLOSED` | Authenticated own-organisation action or server deadline/booking closure |
| Quote | `SUBMITTED` → `ACTIVE` | Itemisation, tariff and future capability validation |
| Quote | `ACTIVE` → `REVISED` (old version superseded) | New version and expiry; user notified; historic accepted price retained |
| Quote | `ACTIVE` → `SELECTED_PENDING_PROVIDER_CONFIRMATION` | Selected by requester; exclusive selection lock and agreed version |
| Selection | → `CONFIRMED_WINNER` | Valid atomic vehicle+crew future reservation succeeds |
| Selection | → `FAILED_SELECTION` | Provider declines, resource conflict or deadline passes; booking unconfirmed |
| Competitor quote | `ACTIVE` → `CLOSED_NOT_SELECTED` | **Only after** another provider's assignment commits, or after booking itself is withdrawn |
| Quote | → `EXPIRED` or `WITHDRAWN` | Server deadline or permitted provider action; not selectable |

**Late notification warning:** A push can arrive after server expiry/closure. App action must re-query and respond with the authoritative status, not reactivate the expired offer or quote.

### 15.4 Booking-status message catalogue

| Server state | Recommended requester message | Must not say |
|---|---|---|
| `SUBMITTED` | Request received; not yet assigned | Ambulance booked |
| `MATCHING` | Searching for an available suitable ambulance | Driver is coming |
| `AWAITING_ACCEPTANCE` | Waiting for ambulance provider to accept | Confirmed |
| `AWAITING_QUOTES` | Collecting provider quotations | Booking confirmed |
| `QUOTES_AVAILABLE` | Compare quotations; no vehicle assigned yet | Ambulance reserved |
| `AWAITING_PROVIDER_CONFIRMATION` | Quotation selected; awaiting provider vehicle/crew confirmation | Vehicle dispatched |
| `CONFIRMED` (scheduled) | Scheduled ambulance confirmed; pickup planned for [time] | Ambulance already travelling |
| `CONFIRMED` (immediate) | Ambulance assigned; awaiting departure/updates | On the way if driver hasn't started |
| `EN_ROUTE_PICKUP` | Assigned ambulance travelling to pickup; ETA if fresh | Guaranteed arrival time |
| `AT_PICKUP` | Ambulance arrived at pickup | Patient onboard |
| `AT_DESTINATION` | Ambulance at destination; handover not yet confirmed | Handover completed |
| `REPLACEMENT_SEARCH` | Original ambulance unavailable; finding another; no replacement confirmed yet | Replacement booked |
| `NO_PROVIDER` | No suitable private ambulance confirmed. **Government Emergency Help: Call 112 / locally applicable 108**; optionally retry private search. | Request successful, government ambulance booked |
| `CLOSED_UNFULFILLED` | Request closed without a confirmed ambulance. **Government Emergency Help** remains visible for emergencies. | Completed trip, government vehicle dispatched |

## 16. Backend command, transaction and race-condition design

This section defines **behavioural contracts**, not final API routes/database syntax. The subsequent API/DB documents will implement them.

### 16.1 Essential commands

| Command | Main actor | Preconditions | Durable result |
|---|---|---|---|
| `CreateBooking` | OTP-authenticated requester | Valid request, contact notice, transport need, idempotency key | One `Booking` with requester and need |
| `MatchProviders` | Backend | Open request; clinical floor and geography known to reasonable degree | Candidate list/search audit |
| `IssueDispatchOffers` | Backend | Verified eligible providers, bounded response window | Distinct time-limited `ProviderOffer` records |
| `SubmitDispatchAcceptance` | Authorised owner/coordinator | Live offer + nominated suitable vehicle/crew | Commit or explicit conflict/expired failure |
| `InviteQuotationProviders` | Backend | Custom scheduled quote required | One invitation per provider org/round + notification |
| `SubmitProviderQuote` | Authorised owner/coordinator | Live invitation, valid tariff/terms | Versioned quote and requester notification |
| `SelectQuote` | Booking creator | Current valid quote and acceptance of terms | One active selected version + final-confirmation notice |
| `ConfirmScheduledAssignment` | Authorised selected provider | Live selection, eligible future resource and readiness arrangement | Exclusive scheduled assignment + booking confirmation |
| `StartPickup` / `RecordArrival` | Assigned provider crew | Assignment active + valid preceding state | Timestamped milestone and notification |
| `RecordPatientOnboard` | Assigned crew | `AT_PICKUP` + explicit acknowledgement | Patient custody state |
| `RecordHandover` | Assigned crew | `AT_DESTINATION`, appropriate receiving process | Explicit handover attestation |
| `CancelBooking` | Creator (pre-onboard), or authorised process | Eligible phase, reason, expected state version | Closed booking/notifications/hold release |
| `WithdrawAssignment` | Assigned provider with reason | Pre-onboard assignment, operational entitlement | `REPLACEMENT_SEARCH` and old assignment closure |
| `UpdateDutyContact` | Authenticated creator | Hospital mode, active/editable booking | Contact version + audit + assigned-team notice |
| `UpdateVehicleLocation` | Assigned authenticated device/crew | Location permission and active assignment | Trusted last fix with capture/receive timestamps |

### 16.2 Conceptual atomic confirmation transaction

When a provider attempts final acceptance/confirmation, the server must perform the following **as one consistency-protected operation** (actual DB isolation strategy to be decided during system design):

1. Revalidate requester booking state and that the **server-side** offer/selected quote is valid and unexpired.
2. Confirm actor is an authorised member of the **correct provider organisation**, with coordinator delegation where relevant.
3. Confirm organisation, ambulance, crew, equipment, documents, service coverage and relevant readiness/shift eligibility.
4. Check one-active-assignment-per-need and no overlapping assignments for nominated vehicle/crew, including future scheduled slots.
5. Insert/commit assignment and exclusive resource reservation, update booking to `CONFIRMED`, and mark quote/offer winner.
6. Persist audit and **outbox** events for requester, winner and losing invitations/offers. Only after transaction success may user-facing confirmation be emitted.
7. If any precondition fails, leave booking unconfirmed, return a precise error and reconcile other offers as needed. **Never** partly confirm on the client.

**Implementation note:** A lease/temporary hold during final confirmation may reduce races, but it must expire reliably and **cannot** be interpreted as the patient's ambulance already booked. Any future recurring/shift scheduling collision rules must be enforced server-side.

### 16.3 Race-condition table

| Race | Desired single authoritative outcome |
|---|---|
| Two providers accept the same immediate offer batch at once | One transaction wins; second receives `ASSIGNMENT_ALREADY_CONFIRMED`/`LOST_RACE`; never two active vehicles |
| One vehicle nominated for two different bookings | One reservation commits; other rejects resource conflict and searches alternative |
| User cancels as provider confirms | Serialised state version yields **either** cancel-before-confirmation **or** confirmed-then-cancel; both clients reconcile to server result |
| Quotation expires during selection | Selection rejected; no pending confirmation |
| User tries different quote while one selected | Only one active selection; user must explicitly release/resolve prior selection |
| Provider confirms quote at deadline boundary | Server clock/state check decides; late confirmation fails deterministically |
| Selected provider fails while other quotes remain | Return to `QUOTES_AVAILABLE` if any still valid; user reselects (never automatic award) |
| Provider cancels while driver starts departure | Server orders events; if cancellation wins, subsequent start is rejected and both apps show replacement/cancel status |
| Provider app resends milestone after timeout | Idempotent milestone/result; no duplicate state transitions/notifications |
| Driver GPS from previous assignment arrives late | Assignment-bound validation rejects/archives as stale; not shown as current new assignment location |
| Contact changed and old push delivered later | Provider UI fetches active contact version; old event cannot restore superseded number |
| Admin suspends vehicle during quote/assignment | New reservations blocked; existing assignment flagged for explicit safe handling and incident review |

### 16.4 Event ordering and recovery

- Every booking/offer/quote/assignment/contact change has a server version, actor, timestamp, immutable/auditable event and scoped recipient notifications.
- Each state-changing command uses expected booking/entity version or equivalent concurrency guard. Clients always reconcile when an outdated command is rejected.
- Notifications are **effects** of committed state changes: persist an outbox event in/with transaction; delivery workers send push as best effort; in-app inbox/state remains authoritative.
- Deduplicate notification attempts by a stable event ID. A failed push may retry, but must not send another provider invitation or re-execute assignment.
- Reconnect flow fetches current booking by secure identity + idempotency key/booking ID; user must not see another account's booking based only on a guessed ID.
- All time-sensitive validity tests use server timestamps, not device clock or local timezone assumptions. Pickup time is stored with explicit local zone/offset information for scheduled bookings.

## 17. Notification and communication matrix

| Event | Requester | Provider owner/coordinator | Assigned driver | Admin/audit |
|---|---|---|---|---|
| Private request acknowledged | In-app **Request received** | — | — | Created event |
| Immediate dispatch offer issued | **Searching** | In-app offer + push attempt | Only if authorised routing requires it | Offer/audit |
| Scheduled quotation invitation | **Awaiting quotes** | **Every invited organisation** gets actionable inbox invitation + push attempt to coordinator/owner | Not automatically each vehicle's driver | Invitation/attempt logged |
| Quote submitted or revised | In-app + best-effort push **New quotation** | Provider sees own submitted/current quote | — | Quote/version log |
| Quote selected | **Waiting for provider final confirmation** | Selected org gets **Final confirmation required** inbox + push attempt | Crew readiness requested through safe provider workflow | Selection log |
| Selected quote fails | Re-select still-valid quote or new search | Chosen provider sees failure | — | Failure event |
| Assignment commits | **Booking confirmed** and actual assigned contacts | Winner + closure notices to competing providers | Assigned job notification | Commit audit |
| Provider departure/pickup/onboard | Accurate trip progress | Own trip progress | Own active trip | Trip events |
| Provider pre-onboard cancellation | Original ambulance no longer assigned; replacement search only if available | Failed provider closure; new offers where eligible | Cancelled assignment disabled | Incident/audit |
| Duty contact changed | Creator sees updated number | Assigned org gets changed contact notification | Updated calling number (server sourced) | Contact history |
| Handover completed | Trip completion progress | Crew-reported handover | Crew can close | Handover attestation/audit |
| Quote/invitation expires | Quote expired, if relevant | Inbox closed; stale action unavailable | — | Deadline events |

**Notification operational rule:** *Attempted push* ≠ *received push* ≠ *opened task* ≠ *accepted request* ≠ *assigned ambulance*. If any provider phone is offline, the persisted inbox and server state remain correct. A provider cannot accept after the server deadline merely because a late push arrived.

**Calling scope:** Calls use the handset's **native dialler** after an actual private booking is confirmed. In ordinary bookings the requester's verified phone is the default contact. In hospital-assisted bookings the **duty contact is primary**, with separately disclosed authorised fallbacks. No platform callback request, automatic dialing, VoIP, masking or recording in MVP. Contact visibility ends in app after cancellation/reassignment/completion, recognising carrier call logs cannot be erased.

### 17.1 Admin Live Operations & Audit History (P0)

The Admin Web is an **oversight and investigation surface**, not a staffed emergency or clinical dispatcher. It consumes server-authoritative booking state and committed event history; it must not infer state from a provider push notification or from frontend screen navigation.

| Event / data | Live admin view | Recorded history | Truth boundary |
|---|---|---|---|
| Private booking/offer/quote/assignment | Current state and important exceptions | Submitted, invited, quoted, accepted/rejected, readiness, assignment, replacement, closure | Only committed server state confirms booking |
| Provider/vehicle readiness | Known available/busy/unavailable and last verification | Authorised status/crew readiness changes | Stale or self-declared readiness not confirmed |
| GPS tracking | Assignment-scoped position with last-updated time and stale warning | Minimum necessary permitted trip location/milestones | GPS arrival cannot confirm patient handover |
| Notifications | Inbox/attempt status and provider responses | Individual invitation, delivery attempt, verified acknowledgement, response | Sending push does not prove it was read or accepted |
| Native phone calling | No direct call status; optionally a recorded call-button tap | Optional dialler-launch event only | Connection, duration, audio and actual conversation are not known |
| Cash/UPI paid outside platform | **No payment-verification status** | No platform payment receipt or reconciliation | Provider and requester settle externally |
| Hospital receiving acceptance | Staff-reported status as labelled | Attesting actor/time when recorded | Not hospital-verified without independent authenticated integration |
| Admin changes/private-data access | Only authorised operations | Actor, role, purpose, outcome, server time, target | Least-privilege; no access to OTP values or unrelated patient data |

**Event envelope (conceptual):** `eventId`, `correlationId`, `bookingId` or `resourceId`, `eventType`, `actorId/actorRole` (or system), `occurredAtUtc`, `outcome`, `previousState`, `newState`, `reasonCode` and minimal references. The backend writes events as part of or reliably after the committed operation, using append-only/tamper-evident storage. Authentication outcomes are logged, **not OTP codes**. Access to restricted records is itself audited. Failed commands may generate separate security/exception events; they do not pretend that the requested business transition succeeded.

**Admin UI MVP:** Live Operations queue, booking-detail timeline, searchable/filterable event history, provider/offline/readiness exceptions, GPS freshness, notification-delivery truth and role-scoped data-access audit. The admin can investigate and perform authorised verification/suspension/configuration actions; there is **no** promise of a 24/7 monitored command centre or clinical dispatch.

## 18. Permissions, visibility and privacy checkpoints

1. **Before OTP:** only government emergency calling and public explanatory content. No private booking/search or private patient data.
2. **After OTP but before assignment:** authenticated creator may view own booking and quotes; non-selected providers see only the minimal information needed to assess/quote. Do not include patient identifiers or phone numbers in broad notification payloads.
3. **After confirmed assignment:** only winning provider owner/coordinator and assigned crew gain relevant requester/duty contact details and operational trip data; use least privilege.
4. **Hospital mode:** listing a hospital does not prove user employment, create hospital-wide permissions or grant access to unrelated patient transfers.
5. **Reassignment/cancellation:** revoke old provider team's active booking/location/contact access; redact what is not needed for their audit obligations.
6. **Post-trip:** stop routine live tracking and contact access, retain only limited legally/operationally justified records under a documented retention policy.
7. **Admin:** MFA and permission-scoped audit actions; admins cannot quietly edit historical handover or clinical capability to create a false success. Access to sensitive patient/location/contact records is role-limited, purpose-bound and audited; real call outcomes and off-platform payments are not knowable to the system.
8. **No-payment boundary:** exclude gateway tokens, receipts, settlement state and payment-collection status from the public/provider/admin APIs for MVP.

## 19. UI states/screens implied by the workflows

| Surface | Required screen/state | Critical content/actions |
|---|---|---|
| Public | Signed-out landing | Government Ambulance / Emergency Help, Private Ambulance |
| Public | OTP login | Phone, OTP/retry/error; official numbers always available |
| Public | Select booking mode | Immediate, scheduled, hospital-assisted |
| Public | Pickup and needs | Confirm pickup in PUB-07, then capture PUB-08 incident/patient count + PUB-09 medical-needs + PUB-10-01 known/unknown destination together on one PUB-08 mobile page; no diagnostic claim; preserve emergency help |
| Public | Scheduled quotation comparison | Provider quote versions, fare breakdown, expiry, capability; selection ≠ confirmation |
| Public | Searching / awaiting provider | Honest status; no driver location/contact before assignment |
| Public | Booking confirmed and trip tracking | Assigned vehicle, current update timestamp/ETA when reliable, call driver/provider |
| Public | No provider / cancelled / replacement | **No private ambulance confirmed** when applicable; prominent **Government Emergency Help** section with native **Call 112** and **Call 108 where locally applicable**; clear retry and no false government-dispatch claim |
| Public | Hospital duty contact | Hospital selection/manual pickup, duty number, department, backup, update contact |
| Provider | Incoming dispatch offers | Own eligible offers, expiry, Accept/Decline, readiness workflow |
| Provider | Quotation inbox | **New Quotation Request** per organisation, quote/decline/expire/revise |
| Provider | Final scheduled confirmation | Selected quote + specific vehicle/crew + future slot verification |
| Provider | Fleet/coordinator view | Own vehicles, statuses, assignments, delegated permissions |
| Provider | Driver active trip | Safe milestone actions; pickup contact; GPS status; incident report |
| Admin | Verification and configuration | Provider credentials, tariffs, service coverage, dynamic search and timeouts |
| Admin | Audit and exceptions | Booking/quote/offer events, failure reasons, abuse flags, complaints |
| Admin | Live Operations | Current server-committed booking/offer/assignment states, active trips, stale GPS labels, provider readiness, unresolved failure flags |
| Admin | Per-booking event timeline | Actor/time/state changes, notification attempt versus acceptance, cancellations/replacements, handover evidence |
| Admin | Scoped audit search and data-access review | Filters by booking/provider/event/outcome, privileged-change history, restricted data-access audit; no native-call outcome or off-platform payment-verification claim |

### 19.1 Consolidated immediate accident-capture UI — no extra backend service

For the immediate **Road Accident** branch, `PUB-08 — Patient & Ambulance Details` is a **single mobile page** containing the distinct responsibilities `PUB-08-01`, `PUB-08-02`, `PUB-09-01`, `PUB-09-02` and `PUB-10-01`. A UI section/substate is not a new navigation page; the same validated draft continues to `PUB-14` review. `PUB-07` still establishes the exact pickup, and `PUB-10-02` retains separate scheduled-journey time validation. This UI consolidation does **not** collapse independent patient transport needs, bypass verification, skip the request-review/commit step, or change backend event/assignment boundaries.

- A count value can be directly edited with the mobile numeric keypad and incremented/decremented. Validate an integer of at least one; never infer ALS/BLS for extra patients from the new count.
- Nearby hospitals depend on the **confirmed pickup coordinates**; if the user changes pickup, invalidate/reload results. Unknown/manual destination must still work in an emergency. Never present fictional road distance, hospital acceptance or suitability.
- When multiple patients need transport, collect or retain each distinct person's known/unknown needs and a separate justified request/assignment identity when required. ALS/BLS quantity controls are **declarations needing clinical/operational validation**, not automatic one-vehicle-per-patient assignment or platform triage.
- Provide clear source-of-requirement (`clinician-prescribed`, `requester-observed`, `not sure`), unknown need, urgent official-help and no-silent-downgrade states, without forcing extra pages where inline disclosure suffices.
- Mock Stitch data is visual only. The production flow must resolve real pickup, listings/route data, clinical eligibility and submit outcomes through their authoritative services.

## 20. Acceptance and QA scenarios

All following are **required tests** for a live private-booking MVP where the relevant feature is enabled. Test plans should implement deterministic server-side mocks and device/network exercises; they must not simulate fake real emergency dispatch with unsuspecting public users.

| Test ID | Scenario | Expected result | PRD trace |
|---|---|---|---|
| WF-01 | Logged-out user taps official government call | Native dialler accessible; no OTP/backend requirement | FR-ID-01/03 |
| WF-02 | Logged-out user taps Private Ambulance | OTP sign-in required before discovery/request | FR-ID-02/04 |
| WF-03 | OTP fails | No private request created; official dialler still available | FR-ID-04 |
| WF-04 | Double-tap submit under network timeout | Exactly one booking; retry returns same result | FR-DSP-01, FR-DUP-01 |
| WF-05 | Near BLS ambulance, farther suitable ALS for ALS-required patient | BLS excluded; eligible ALS considered based on coverage/road ETA | FR-DSP-02, FR-REQ-10 |
| WF-06 | Rural eligible provider 55 km away with no universal 30 km cap | Discover and assess provider, subject to operational feasibility | FR-ADM-02, FR-REQ-10 |
| WF-07 | Provider notified but does not respond | Expiry; user never shown Confirmed | FR-DSP-03/09 |
| WF-08 | Coordinator picks ambulance but crew readiness absent | No confirmation | FR-PRO-13, FR-DSP-04 |
| WF-09 | Two providers accept at almost same time | Exactly one confirmed active assignment, loser told not to dispatch | FR-DSP-05/06 |
| WF-10 | Same vehicle accepted for overlapping future scheduled slots | One reservation fails; no resource double-booking | FR-PRO-08 |
| WF-11 | Provider organisation has 10 ambulances and gets invited to quote | One invitation per org/round; correct coordinator/owner notification | FR-PAY-10/11 |
| WF-12 | 3 providers submit independent quotes | User sees 3 comparable current quotes, receives notifications; competitor privacy upheld | FR-PAY-12/13/19 |
| WF-13 | User selects quote | Status awaits final provider confirmation; no vehicle dispatched yet | FR-PAY-14/15 |
| WF-14 | Selected provider fails final vehicle commitment | No booking confirmation; other still-valid quotes remain selectable after recheck | FR-PAY-16 |
| WF-15 | Quote expires while user selects it | Server rejects stale selection | FR-PAY-17 |
| WF-16 | Quote push fails but provider opens inbox | Valid actionable invitation still visible | FR-PAY-18 |
| WF-17 | Winning assignment commits | Competing offers/quotes closed, involved providers notified | FR-PAY-16, FR-DSP-06 |
| WF-18 | Individual provider without coordinator | Direct owner workflow works end-to-end | FR-PRO-10 |
| WF-19 | Hospital booking creator differs from duty contact | Driver sees primary duty number, creator number only if authorised fallback | FR-HOS-03/07 |
| WF-20 | Unverified hospital name entered | Booking allowed but no verified-staff / hospital-wide access | FR-HOS-01/12 |
| WF-21 | Creator edits hospital duty number mid-trip | Contact history saved, active provider notified, current number updated, no new booking | FR-HOS-08 |
| WF-22 | Unauthorised person tries duty-contact/owner takeover | Server rejects; original creator remains accountable | FR-HOS-08/14/15 |
| WF-23 | Receiving-hospital acceptance manually declared | Label self-reported; do not claim bed verified | FR-HOS-05 |
| WF-24 | Provider cancels after departure but before pickup | Old assignment closed, requester notified, suitable replacement search; no emergency fee | FR-CAN-02/03 |
| WF-25 | Requester cancels after patient onboard | No instant close; clinical diversion/handover process | FR-CAN-04 |
| WF-26 | GPS reaches destination but handover not confirmed | `AT_DESTINATION` remains; no auto-completion | FR-TRK-03 |
| WF-27 | GPS is stale | Display last updated timestamp, no confident live ETA | FR-TRK-01 |
| WF-28 | User loses internet after pressing submit but before ACK | Confirmation unknown; on reconnect same idempotency key, no new dispatch | FR-DUP-01 |
| WF-29 | Same patient incident requested by two separate users | Possible duplicate flagged; no blind merge; different patient allowed | FR-DUP-02/03/04 |
| WF-30 | User has many emergency cancellations | Risk flag for human admin review; government calling never restricted | FR-RSK-01/02/03 |
| WF-31 | Provider changes agreed quote before scheduled final confirmation | Explicit user re-agreement required; no silent price change | FR-PAY-05/12/14 |
| WF-32 | Public app shows fare and trip complete | No payment collection/verification/receipt status created | FR-PAY-06/07/09 |
| WF-33 | Assigned provider cancelled and replacement confirmed | Old provider's trip/contact access revoked; new provider sees authorised details | FR-DSP-12, FR-TRK-05 |
| WF-34 | Driver taps milestone from wrong assignment | Reject role/resource mismatch, preserve audit | FR-PRO-14, FR-TRK-02 |
| WF-35 | All providers decline or time out; no eligible private ambulance confirmed | Screen shows **No suitable private ambulance confirmed** and visible **Government Emergency Help** with native **Call 112** and locally applicable **Call 108**; tapping does not create a private/government assignment | FR-REQ-10, FR-ID-01/03 |
| WF-36 | Confirmed private ambulance cancels and no medically suitable replacement is found | Same-booking replacement outcome displays **Government Emergency Help**, preserves failed-assignment audit, and does not claim dispatch | FR-CAN-03, FR-DSP-12, FR-ID-01 |
| WF-37 | No private ambulance available and OTP expired / internet offline | Government calling remains accessible without login/OTP when mobile calling is functional; show call limitation if no cellular service | FR-ID-01/03, FR-RSK-03 |

| WF-38 | Backend accepted booking and sent offers | Admin Live Operations shows request and offers with separate verified states; only committed assignment shown Confirmed | FR-ADM-09/10/11 |
| WF-39 | Push attempted, provider offline | Admin shows push-attempt state and durable inbox item; no false read, quote or acceptance | FR-ADM-12 |
| WF-40 | GPS last update becomes stale mid-trip | Admin sees timestamped last known location and stale warning; least-privilege location access enforced | FR-ADM-09/13 |
| WF-41 | User taps native Call Driver or pays cash directly | Admin never claims call connected/recorded or payment verified, even if tap is logged | FR-ADM-14 |
| WF-42 | Admin approves provider, suspends ambulance or accesses restricted data | Authorised action and sensitive access audited with actor, role, target, time and outcome; denied access enforced | FR-ADM-11/13/15 |

| WF-43 | Confirmed pickup in Tambaram but phone currently in Velachery; requester views nearby hospitals on PUB-08 | Hospital list uses the **confirmed Tambaram pickup**, not device position; pickup changes invalidate the list; honest offline/manual/unknown fallback | FR-REQ-02/03 |
| WF-44 | Accident requester types patient count `3`, uses +/−, clears field or enters `0` / decimal | Numeric keypad and steppers work; invalid count is rejected; distinct patient needs are preserved; no automatic ALS/BLS assignment | FR-REQ-04/05, FR-DUP-03 |
| WF-45 | Three-patient incident, one clinician-prescribed ALS requirement and two unknown needs on consolidated page | UI can represent separately attributable needs, source and uncertainty without diagnosis or forced BLS/ALS; distinct justified request/assignment paths survive same-page capture | FR-REQ-04/05, FR-DUP-03 |

| WF-46 | Current Chengalpattu 10-km need, 3 completely priced eligible provider organisations | `INDICATIVE_RANGE` min/max/count with as-of disclaimer; no booking/assignment from preview | FR-PAY-01/02/04/06 |
| WF-47 | One candidate custom quote-only, route/category unknown or permitted material charge unresolved | `FARE_PENDING`; urgent `Submit Request` and 112/eligible 108 still available; no fake zero/range | FR-PAY-02/06/08 |
| WF-48 | Preview range changes after winning provider commits | Show only winner-specific itemised provider estimate/quote; no forced external payment; stale quote requires explicit agreement | FR-PAY-06/12/14/15 |

**Release-blocking outcomes:** double-assignment, false private booking confirmation, capability downgrade, leaking requester/patient data to unassigned providers, blocking official calls due to login/risk flags, and GPS-triggered false handover.

## 21. Open decisions and design handoffs

The PRD's business choices are **locked**, but the following implementation parameters are intentionally left for a verified pilot; this document must not invent production values.

| Decision | Owner / required input | Default direction (not a commitment) |
|---|---|---|
| Pilot geography, service hours, active supplier coverage | Product + operations + providers | One controlled area; expose verified coverage only |
| Initial dispatch offer batch size, response expiry and expansion budget | Product + providers + field testing | Bounded, configurable; no universal 15/30 km radius |
| Scheduled quotation invite batch, deadline and revision cutoff | Product + operators | Distinct provider organisations; all get inbox/push attempt |
| Road ETA routing service, GPS freshness and background policy | Engineering + field device tests | Road-feasible ETA, timestamped location, stale-data fallback |
| Future-slot resource reservation window / shift validity | Provider operations + engineering | Explicit reservation + day-of readiness recheck |
| Clinical capability matching rules and escalation/no-supply policy | Qualified clinical advisors + provider leads | No diagnostic algorithm or automatic downgrade |
| Time handling for interstate bookings | Engineering + product | Store UTC instants and target-local zone/offset appropriately |
| Hospital duty/contact verification and fallback procedure | Pilot hospitals + product | Declared number with labelled verification source; secure updates |
| Provider consent/phone sharing/retention and data rights | Legal/privacy counsel | Assignment-scoped access, minimum necessary data |
| Operator response outage and after-hours escalation | Platform operational owner + provider contracts | Honest no-provider states; no fictional staffed dispatcher |
| Approved tariffs, external cancellation terms, invoices | Legal + providers | App displays fare; operators handle external settlement/receipts |
| App-auth and onboarding rate limits, account recovery | Security + engineering | OTP required for all private booking; official calls unaffected |
| Suspicious-booking thresholds | Admin risk operations + pilot data | Human review; no blanket official emergency-call ban |
| Verified hospital staff/organisation privileges (P1) | Product + pilot hospitals | Defer unless separately scoped and validated |

### 21.1 Document handoff checklist

**UI/UX specification** must include every status in §15.4, failure/empty/stale/OTP screens, hospital duty-contact editing and quotation comparisons; show accessible Tamil/English messages where targeted.

**System architecture** must choose an event/outbox strategy, realtime client delivery with authoritative refresh, background location policy, map routing, OTP security, push routing, and resilience during provider outages.

**Database design** must implement idempotency keys, booking/offer/quote/assignment histories, active resource exclusivity, future scheduled overlap safeguards, organisation-scoped roles, invitation uniqueness and audit.

**API contract** must include role-specific commands, expected state/version, deadline and quote-version validation, actionable error responses, secure contact scope and idempotent retries.

**Pilot operations & safety plan** must document verified providers and clinical capability review, provider availability agreements, geographic limitations, incident escalation, emergency-call boundaries, and staff training. No launch solely from software readiness.

### 21.2 Traceability and change-control notes

This specification follows PRD §4–§13 and P0 IDs `FR-ID`, `FR-REQ`, `FR-PRO`, `FR-DSP`, `FR-TRK`, `FR-HOS`, `FR-PAY`, `FR-CAN`, `FR-DUP`, `FR-RSK` and `FR-ADM`.

One **explicit refinement** should be carried back to PRD §8: treat `PROVIDER_CANCELLED` as an assignment cancellation event/reason leading to booking `REPLACEMENT_SEARCH` before patient onboard, rather than a permanent booking state. This closes a known ambiguity without changing product policy.

Anything that changes emergency authentication, clinical suitability, quote agreement/confirmation, access to live location or contacts, cancellation, or patient handover requires product, technical and appropriate safety review. Revisions must update both the PRD and this specification.

---

**End — Booking & Dispatch Workflow Specification v1.0**  
**Next deliverable:** UI/UX Screen Specification v1.0, using this workflow and the approved PRD as inputs.
