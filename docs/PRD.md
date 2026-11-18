# Ambulance Network — Product Requirements Document (PRD)

> **Working product name:** Ambulance Network (placeholder; brand name not yet chosen)  
> **Version:** 1.0  
> **Date:** 03 November 2026 (pricing policy revision 11 November 2026)  
> **Status:** Product baseline for design and validation — **not** production or clinical launch approval  
> **Initial market:** India, with a limited-area pilot; eventual focus on rural, small-town, and urban coverage  
> **Document owner:** Product team  
> **Scope:** Public mobile app, ambulance provider mobile app, and administration web portal

---

**Revision notes (11 November 2026):** (11) **Finalised P0 fare calculation and PUB-14 pre-assignment estimate policy:** provider-declared, platform-reviewed, legally scope-checked and versioned tariffs; an itemised base/included-distance/slabs/extras/tax calculation; no assumed free waiting or return charge; conditional range only across a complete comparable eligible dispatch batch, otherwise honest pending; provider-specific confirmed fare/quote transitions and change safeguards. No government rate from a COVID-era order is presumed universally applicable in 2026. Pricing remains display-only; no payment subsystem.

**Revision notes (10 November 2026):** (10) **Reduced immediate road-accident booking navigation without changing P0 business rules:** one progressive `PUB-08 — Patient & Ambulance Details` page may present patient count, observed situation, medical-transport requirements and known/unknown hospital destination together. Its UI composition spans tracker tasks `PUB-08-01`, `PUB-08-02`, `PUB-09-01`, `PUB-09-02` and `PUB-10-01`; those tasks remain independently verifiable and are not removed. Nearby hospital candidates are resolved from the **user-confirmed pickup coordinates**, never silently from a different current device location; their listing does not verify availability or acceptance. Patient count supports numeric-keypad editing as well as −/+ controls; for multiple patients retain distinct clinical needs/transport paths rather than automatically allocating one ALS/BLS ambulance per patient. `PUB-10-02` timing rules and the separate review/submit step remain intact. These are screen/interaction refinements, not approval of the current prototype or backend integration.

**Revision notes (08 November 2026):** (9) **Clarified P0 Admin Live Operations & Audit History:** show current server-confirmed booking/offer/quotation/assignment status, provider/vehicle readiness, GPS freshness, exceptions and time-stamped event timelines. Record important backend-committed actions and notification attempts/outcomes, with actor, role, correlation/booking references and before/after status; distinguish push attempt from receipt/acceptance. Enforce least-privilege admin access and audit admin reads/changes. Do not claim visibility into actual native-phone calls, external cash/UPI settlement, unsent user drafts, SMS/call content, or precise current location from stale GPS. Added test criteria and aligned workflow specification. Admin remains an oversight role, **not** a clinical or staffed real-time dispatcher.

**Revision notes (08 November 2026):** (8) **Clarified dynamic ambulance discovery for urban, town and rural areas:** no universal 15 km/30 km initial or expanded search-radius default. The system searches verified, medically suitable, ready providers using actual declared pickup coverage, operating hours, road-route feasibility and estimated arrival time, expanding candidate discovery when necessary within configurable operational safeguards. Straight-line proximity is not a substitute for road ETA. An eligible ambulance farther away may be shown if the provider is willing and able to respond; the app must never claim booking or arrival without confirmation. FR-ADM-02, discovery/matching rules, no-provider workflow, admin console, acceptance tests and open decisions have been aligned.

**Revision notes (08 November 2026):** (7) **Added parallel provider quotation requests and per-provider notifications for scheduled bookings:** when a custom quotation is needed, invite multiple distinct eligible provider organisations in a bounded batch and send each organisation an actionable in-app quotation request plus push attempt (to an authorised coordinator, otherwise owner/solo operator). Each provider can send its own itemised, expiring quote; the requester can compare quotes and is notified when new quotes arrive. Selecting one quote triggers a separate provider/vehicle/crew final-confirmation notification. Only successful assignment confirms the booking and closes competing quotes; all relevant parties get accurate status updates. Failed push delivery never counts as an acceptance, a booked vehicle or a guaranteed message receipt. Related P0 requirements, scheduled journey, state model, screens, acceptance tests and data entities updated. No payment integration, additional platform dispatcher or clinical AI is added.

**Revision notes (06 November 2026):** (6) **Specified the full hospital-assisted MVP booking workflow:** an OTP-authenticated public user can choose **On behalf of a hospital**, search/select or enter a hospital, and provide a separate **primary pickup/duty contact** plus an optional backup. Hospital directory verification and individual staff authorisation are distinct; choosing a hospital does not confer verified-staff privileges. Unverified hospital locations can still be used for bookings. The authenticated creator remains accountable for the request; the assigned provider contacts the designated pickup number after confirmation. The creator may update that contact during an active booking with audit and notification. Formal cross-staff responsibility transfer and verified hospital organisation membership are P1 except for explicitly onboarded pilot partners. Medical requirements, receiving-hospital attestation, provider/crew acceptance, tracking and *manual* handover are documented. No dedicated hospital portal, platform clinical dispatcher or integrated payments are added.

**Revision notes (06 November 2026):** (5) **Changed public entry and private booking authentication:** the signed-out landing screen has two main actions—**Government Ambulance / Emergency Help** and **Private Ambulance**. Government assistance shows direct dialler options (for example, Tamil Nadu 108 and nationwide 112; 102 or other state-specific services only where applicable). These calls need no login or OTP and are not in-app bookings. Selecting Private Ambulance requires a currently authenticated **mobile-number OTP-verified account** before discovery or booking. No guest private booking, and no unverified-contact private dispatch. The account's verified mobile number is the primary booking contact shared with the assigned provider team after notice and booking confirmation. **This decision supersedes every previous guest-private-booking or optional-OTP requirement.**

**Revision notes (05 November 2026):** (4) **Added two-way, user-initiated phone calls after confirmed private ambulance booking:** the requester, assigned driver, and authorised owner/provider coordinator can tap to call one another using the device dialler and phone numbers supplied for trip coordination. There is no automated callback request, platform call centre, in-app VoIP, call recording or number masking in MVP. Provide clear notice before sharing the requester's contact number; share only with the assigned provider team for the active booking, and revoke access afterward. Official emergency calls never require contact number or OTP. (3) Previously clarified no *platform-arranged callback-request service*. (1) Expanded the optional Provider Coordinator role into a P0/MVP-supported, organisation-scoped fleet workflow; no platform clinical dispatch team or separate coordinator app is implied. (2) **Changed MVP payments to fare display only:** patient and ambulance provider arrange and settle any cash/UPI/bank payment directly **outside the platform**. No gateway, in-app payment, payment status, digital receipt, automated deposit, refund, or settlement/reconciliation feature is in MVP.

## 1. Executive summary

Ambulance Network is a mobile-first platform that helps people request suitable ambulance transportation for **road accidents, home medical emergencies, and hospital-to-hospital transfers**, including planned and long-distance journeys. It connects requesters with **independent, verified private ambulance providers** and supports discovery, transparent fare display, provider acceptance, tracking, cancellation, and transfer completion. **All payment arrangements and settlement occur directly between the requester and ambulance provider, outside the app.**

The product solves a coordination problem: a patient or family may not know which ambulance is nearby, actually available, appropriately equipped, staffed, willing to accept the journey, or affordable. Small hospitals face a similar challenge when referring patients to larger facilities.

**Core promise:** Make it easier to *request and confirm* a medically suitable ambulance where an operational provider network exists. **Do not promise instant ambulance availability, medical advice, or guaranteed emergency response.**

### 1.1 Operating model chosen for v1.0

- **Marketplace / coordination platform**, not the owner of the ambulances.
- **No platform-employed trained emergency dispatch or medical triage team in MVP.** The admin team provides technical, compliance, and operational oversight—not emergency medical advice or a guaranteed live dispatcher.
- **One public app** supports family bookings, witnesses/bystanders, and **hospital-assisted booking by mobile-OTP-authenticated users**; verified hospital affiliation is an additional permission, not a prerequisite to entering a hospital pickup. A separate hospital portal is deferred. **Signed-out users can call official emergency services; private booking requires mobile OTP login.**
- **One provider app** supports ambulance owners, drivers/crew and **optional provider coordinators** with role-specific permissions. The coordinator capability is in MVP; creating a coordinator account is not mandatory for every provider.
- **One admin web portal** supports onboarding verification, operations monitoring, complaints, risk review, and fare/tariff oversight.
- **Explicit provider acceptance is mandatory.** Search results and requests are not confirmed dispatch.
- **Emergency calling remains independent:** the signed-out government-emergency entry exposes the official **112** number and appropriate local ambulance services (for example, **108** in Tamil Nadu; **102** where applicable). The app is **not integrated with government dispatch** unless a separate approved integration is built. **No platform-arranged callback service is offered in MVP.** After a private booking is confirmed, the requester, assigned driver, and authorised provider owner/coordinator may **initiate ordinary phone calls to one another** using the device dialler, when valid contact numbers are available. These are person-initiated calls, not guaranteed or automated callbacks.
- **Fare display only in MVP.** The app shows an estimated or operator-confirmed fare and any permitted itemisation. Any cash, UPI or bank payment takes place **directly between patient/requester and ambulance provider outside the platform**. There is **no payment gateway or in-app money handling**, and emergency dispatch is never blocked by payment.
- **No user cancellation penalty for immediate emergency requests in MVP.** For scheduled non-emergency journeys, operators may disclose lawful cancellation terms, but the platform does not collect fees, withhold deposits, or manage refunds. Any such financial matters are handled outside the app.
- **Guided questions are in MVP; generative-AI symptom interpretation is deferred.** No automated diagnosis or independent clinical triage.

### 1.2 Important qualification

The MVP may display all three service entry points, but a **private booking may only be offered in a geographic/time/capability combination with onboarded, verified providers**. In all other cases the app must clearly state the limitation and expose official emergency calling. Real emergencies should not depend on app availability.

---

## 2. Problem statement and opportunity

### 2.1 Problems observed

1. Families and bystanders struggle to locate reachable ambulance providers quickly.
2. Nearby ambulances may be busy, improperly equipped, inadequately staffed, or unwilling to travel to the destination.
3. Hospital-to-hospital transfers require medical-capability matching, staff coordination, pricing clarity, and patient handover.
4. Calling multiple providers wastes time; multiple family members can accidentally arrange duplicate ambulances.
5. Pricing and extra charges, especially on interstate journeys, may be unclear.
6. Manual location explanation and rural connectivity gaps make dispatch coordination difficult.
7. Independent ambulance operators lack a consistent digital system for availability, requests, trips, and fare transparency.

### 2.2 Product opportunity

Create a trusted coordination layer between requesters and independent ambulance operators, initially concentrating on an operationally manageable pilot geography with nearby referral corridors. Geographic and equipment coverage are hypotheses to validate through field interviews—not assumptions.

### 2.3 Product vision

> The right ambulance, at the right place, when needed—with verified capabilities, clear confirmation, and transparent coordination.

### 2.4 Product goals

- Reduce uncertainty about whether a **suitable** ambulance can actually respond.
- Make private ambulance discovery, requests, and tracking simple for mobile-OTP-authenticated users; keep government emergency calling available to everyone without login.
- Prevent duplicate assignment and false booking confirmations.
- Give operators practical fleet availability and trip-management tools.
- Enable a clearly documented hospital transfer from pickup through handover.
- Preserve a safe fallback to public emergency services, even when private supply is unavailable.

### 2.5 Non-goals

- Diagnosing illnesses or recommending treatment.
- Replacing 112/108 or claiming to dispatch government ambulances without an approved partnership.
- Guaranteeing an ambulance in every village, every hour, or for every clinical need.
- Guaranteeing hospital admission or availability of beds, ICU capacity, specialists, or emergency care.
- Providing a staffed clinical dispatch/call centre in MVP.
- Operating owned ambulances or employing clinical crew in MVP.
- Full hospital EMR integration, insurance claims processing, or an integrated hospital portal in MVP.

---

## 3. Target users and roles

| Role | Primary need | MVP channel | Verification/access |
|---|---|---|---|
| Public requester | Request a private ambulance for self, relative, or another person | Public mobile | **Verified mobile OTP sign-in required for private discovery and booking** |
| Accident witness / bystander | Rapidly reach official emergency services; optionally book a private ambulance | Public mobile | **No login for official emergency calling; verified mobile OTP account required for private booking** |
| Family/authorised contact | See status and optionally tracking | Public mobile / limited shared view | Time-limited permission and verification |
| Hospital-assisted requester (staff or other authorised person) | Arrange transport from a hospital with a reachable pickup/duty contact | Hospital-assisted mode in public app | Mobile OTP required; selecting a hospital does **not** verify staff affiliation; verified organisation access only after separate approval |
| Ambulance owner / fleet manager | Register vehicles, staff, rates, service area, and receive requests | Provider mobile | Mandatory business, vehicle, and staff verification |
| Driver / assigned crew | Receive permitted trip details and update milestones | Provider mobile | Linked verified identity and eligible vehicle |
| Provider coordinator (optional account; MVP-supported role) | View own organisation's fleet, handle booking offers, assign suitable vehicles/crew and monitor active trips | Provider mobile | Owner-authorised, organisation-scoped permissions; **not assumed medically trained** |
| Platform administrator | Approve providers, monitor operations, audit issues, handle complaints | Admin web | Authorised account, MFA, role-based permission |

**Role rule:** Booking support and medically trained emergency dispatch are different functions. Never describe an ordinary provider coordinator or platform admin as a clinical triage professional.

---

## 4. Product surfaces

### 4.1 Public mobile app (MVP)

**Signed-out home screen shows two main choices:** **Government Ambulance / Emergency Help** and **Private Ambulance**. Government Ambulance opens a simple list of region-appropriate official numbers (for example, **Call 108** in Tamil Nadu, **Call 112** nationwide, and **102** only where service eligibility and availability apply); tapping a number opens the native phone dialler. No login, OTP, internet-based platform booking, or payment is required to access these calling options. **The app does not claim to dispatch or track government ambulances.**

**Private Ambulance** first checks for a valid, mobile-OTP-verified login session. If signed out, show mobile-number entry → send OTP → verify OTP → create/recover account and sign in → continue to private booking. If already authenticated, go directly to private discovery/booking. **Never display a successful private request or submit a private dispatch request before OTP verification.** After sign-in, supports location selection, guided requirement capture, ambulance discovery, request submission, booking status, **two-way tap-to-call contact after confirmation between the requester and assigned provider team**, tracking, cancellation, and transparent fare/quotation display. The app does not collect or verify payments or issue payment receipts. Hospital-assisted booking is a **mode inside this app**, not a standalone product. Any OTP-authenticated user can select it and enter a hospital pickup; only separately approved hospital members receive verified-hospital privileges.

The **verified sign-in phone number** identifies and authenticates the booking creator and is the default coordination contact for ordinary public bookings. For **hospital-assisted bookings**, require a **primary pickup/duty contact number** (hospital duty desk, emergency ward, or on-duty staff) that can differ from the creator's verified mobile; an optional backup number may be supplied. The creator's verified mobile remains a fallback/account contact, not proof of hospital employment. Explain before requesting a private ambulance which number(s) will be shared with the assigned provider owner/coordinator and driver *only for the confirmed active assignment*. A staff-entered duty number is not independently verified merely because the creator logged in. Show government emergency-call access on the OTP screen, in the private journey, and during OTP/network failures.

### 4.2 Ambulance provider mobile app (MVP)

The same provider mobile app supports **owner**, **optional coordinator**, and **driver/crew** roles. An owner of a single vehicle can manage bookings directly; an organisation operating multiple ambulances can authorise one or more coordinators. This is a role within the provider app, **not** a fourth application or a platform-employed dispatch team.

Owner/operator account includes ambulance and crew records, capability verification, service area, tariff configuration, readiness and GPS status, offer acceptance/rejection, assignment, trip milestones, cancellation reason, displayed fares and trip history. Payment collection is handled directly by the provider outside the app. Coordinators manage only their organisation's eligible fleet and offers. Drivers/crew access only assigned trips and appropriate vehicle readiness actions. Driving-time interactions must be safe: use pre-shift attestations, safe-stopped acknowledgements, or a verified fleet-readiness process rather than requiring a driver to tap while moving.

#### 4.2.1 Provider organisation and coordinator rules (MVP)

- **Provider organisation:** A verified ambulance owner, private ambulance company or hospital-owned fleet can register multiple vehicles, crew members and authorised staff. A hospital acting as a provider is distinct from a hospital staff member making a patient-transfer request.
- **Optional account:** Solo providers need **no coordinator account**. Fleet operators can create multiple coordinators and restrict permissions by organisation; an owner may also personally perform coordinator functions.
- **Incoming offer:** The provider's authorised owner/coordinator sees compatible vehicles and crew within their own organisation. They can accept and nominate one suitable vehicle, subject to an active offer and server-side eligibility checks.
- **Crew readiness:** Before a booking is shown as confirmed, the assigned driver/crew must have valid current readiness confirmation, or an approved, auditable fleet-readiness process must confirm them. Coordinator selection alone is **not** proof the ambulance has departed or is ready. Do not solicit driver interactions while the vehicle is in motion.
- **Assignment commitment:** Server atomically reserves the selected vehicle and crew, prevents overlap, closes competing offers, and notifies the requester only after final confirmation. If readiness cannot be established before offer expiry, keep searching and show an accurate unconfirmed state.
- **Operations:** Coordinators may manage shifts, monitor own-provider trips, contact their assigned crew safely, and report vehicle failure or need for replacement. They cannot override clinician-specified transport requirements or change another provider's fleet.
- **Pricing/security:** The owner controls coordinator invitations and delegated privileges; price editing is owner-only unless explicitly delegated, with audit history. Coordinators are **not clinical dispatchers** and may not diagnose or independently triage patients.
- **Web dashboard:** A dedicated provider fleet web dashboard is **future/P1**, not required to support coordinator workflows in the mobile-app MVP.

### 4.3 Administration web portal (MVP)

Onboarding/verification, provider and ambulance readiness visibility, hospital directory entries and verified pilot-hospital contacts, booking and offer history, operational exception reporting, complaints/disputes, suspected abuse review, pricing/tariff governance, audit logs, and coverage configuration. **Not a 24/7 emergency command centre.**

### 4.4 Dedicated hospital portal (future)

Potential future capabilities: multi-patient transfer queues, departments and staff roles, approval workflow, secure clinical document handover, recurring transfer operations, contractual billing and integration with hospital systems. Do **not** duplicate the common booking engine.

---

## 5. Scope and prioritisation

Priorities: **P0 = required for any live pilot**, **P1 = valuable after controlled pilot**, **P2 = future**.

| Capability | Priority | Initial decision |
|---|---|---|
| Official emergency-call access with clear limitations | P0 | Mandatory |
| Logged-out government emergency-call access; mobile OTP required for private booking | P0 | Two public entry actions; private request requires verified sign-in |
| Pickup location via GPS, map pin, address/landmark | P0 | Mandatory |
| Accident, home emergency, hospital transfer, planned transport paths | P0 | Distinct journeys |
| Verified vehicle/crew/capability registry | P0 | Mandatory before bookability |
| Operator readiness and freshness monitoring | P0 | Mandatory |
| Match by eligibility, availability, and road ETA; list + map | P0 | Dynamic urban/rural discovery, expanding to farther operationally eligible providers without universal fixed-radius defaults |
| Provider acceptance and atomic assignment | P0 | Mandatory |
| Organisation-based fleet and optional provider coordinator role | P0 | One provider mobile app; coordinator can manage multiple vehicles; no separate app |
| Two-way tap-to-call communication for confirmed bookings | P0 | Booking person, assigned driver and authorised provider owner/coordinator may initiate ordinary phone calls to one another; contact sharing is limited to the assigned active booking; no platform callback/VoIP service |
| Trip milestones and limited live tracking | P0 | Mandatory |
| Fare display only; payment occurs outside the app | P0 | No gateway, payment initiation, payment status, receipt, refund or settlement integration |
| Itemised estimates, approved rate card, custom quotes | P0 | By service type; scheduled custom-quote requests can be sent to multiple eligible providers |
| Quotation notifications and comparison for scheduled bookings | P0 | Each invited provider organisation receives an in-app quotation request and push attempt; user sees and compares independent offers |
| Requester/provider cancellation and replacement search | P0 | Safe state transitions |
| Duplicate prevention and abuse monitoring | P0 | No blanket emergency access ban |
| Hospital-assisted booking by OTP-authenticated creator | P0 | Hospital selection/manual entry, duty contact, transfer inputs and creator-owned updates; **no verified staff claim by default**; no hospital portal |
| Hospital pickup/duty contact distinct from account login | P0 | Required reachable primary number, optional backup, limited after-confirmation disclosure and audited creator-initiated updates |
| Verified hospital organisation and staff-membership management | P1 (P0 for deliberately enrolled pilot partners) | Hospital and staff approvals are separate; restricted hospital-wide access only when implemented |
| Formal shift-handover of responsibility between authorised staff | P1 | MVP P0 supports creator updating the duty contact instead |
| Basic notification retry and operational audit logs | P0 | Mandatory |
| Tamil + English critical user flows | P0 | Pilot language choice to validate |
| Family share link and expanded hospital ETA sharing | P1 | Limited, authorised, time-bound |
| Integrated payments, deposits, receipts, refunds and contractual billing | P2 | Not included unless explicitly approved in a future product revision |
| Generative AI-assisted description/summarisation | P2 | Requires clinical safety review |
| Clinical decision support and automated medical triage | Out of scope | Not allowed without separate safety, clinical, and regulatory design |
| Government dispatch, hospital EMR and bed-feed integration | P2 | Partnership-dependent |
| Platform clinical dispatch centre | Out of scope for MVP | Future independent operating decision |

**MVP release gate:** A software feature being implemented does not authorise offering emergency private dispatch in a region without a working verified provider network, clinical-capability safeguards, and a tested escalation/fallback protocol.

---

## 6. User journeys

**Entry/authentication rule for every journey:** Government Ambulance / Emergency Help calls are always accessible without login or OTP. Every **private ambulance** discovery and booking journey requires successful mobile-number OTP authentication first (or a still-valid authenticated session). If OTP is unavailable or unsuccessful, do not submit a private request; preserve the direct official calling options. Provider acceptance remains separate and is still necessary before displaying **Ambulance confirmed**.

### 6.1 Journey A — Road accident / immediate emergency

1. Witness opens the app and sees **Government Ambulance / Emergency Help** and **Private Ambulance**.
2. **Government Ambulance / Emergency Help** immediately exposes **Call 108** where locally applicable, **Call 112** nationally, and other appropriate official numbers. These open the native dialler; **no account, phone number entry, OTP, payment, or AI question is required**. Calling is handled by the official service, not dispatched by our app.
3. If the witness selects **Private Ambulance**, verify whether a mobile-OTP-authenticated account session exists. If not, require **mobile number → OTP verification → sign-in** before the private discovery/booking journey. **The app cannot submit a private request while sign-in is incomplete; keep official emergency calling visibly available throughout.** If OTP/network verification fails, explain that private booking cannot proceed and offer the official emergency numbers.
4. After successful sign-in, collect private-request details: pickup location (GPS/map/manual landmark), number of patients if known, brief observable situation, and any doctor-prescribed transport capability. Use the **verified account phone number** as the primary booking-person contact. Show a clear notice about sharing this number with the finally assigned provider team after booking confirmation. An additional on-site contact is optional. **No platform callback-request service is offered.**
5. Safe, brief guidance asks users not to rely on the app for medical diagnosis. Red-flag responses must continue to emphasise official emergency calling.
6. Backend filters verified, ready, appropriately capable ambulances; it may issue controlled simultaneous offers.
7. Screen shows **Searching / Request sent**, not **Ambulance confirmed**.
8. An authorised provider owner/coordinator (or solo operator) accepts, nominates an eligible vehicle/crew, and confirms current crew/vehicle readiness through the approved process. Backend commits exactly one assignment per patient/incident request (unless a separate patient needs a vehicle).
9. User receives confirmed provider details, available ETA and tracking/status. After confirmation, **Call Driver / Call Provider** can open the native dialler when an authorised provider number is available. The assigned driver and authorised provider owner/coordinator may use **Call Booking Person** with the requester's verified sign-in mobile number, which was disclosed before the private request. No automatic callback is scheduled.
10. Provider records arrival, pickup, patient onboard, destination arrival, and handover.
11. If no provider accepts, show **No private ambulance confirmed**, official call options, and any safe alternatives actually available.

**Exception:** A bystander may not know patient identity or destination. Do not require either to initiate the emergency flow. The chosen destination must be confirmed through appropriate provider/clinical arrangements; the app never invents hospital acceptance.

**Immediate-flow screen consolidation (P0 UI, not a change to booking identity):** After the distinct pickup-confirmation step, present incident/patient count, short observed situation, guided medical requirements and destination selection on one progressive **PUB-08 — Patient & Ambulance Details** page to reduce unnecessary navigation. Count is editable through the numeric keyboard and −/+ controls, with minimum one and invalid-entry handling. If hospital suggestions are shown, use the explicitly confirmed pickup coordinates—not an unrelated GPS/device position—and label verified road distance only when the routing source supports it. Permit search/manual destination and **Destination not known yet** for emergencies. The user may be unsure of clinical category; an ALS/BLS count or total alone cannot establish each patient's clinical need or vehicle capacity. Distinct patients must retain separately attributable transport needs and justified assignment paths; no diagnosis, forced unsafe category or unverified receiving-hospital acceptance. Reuse the subsequent request review and server-side idempotent submission steps.

### 6.2 Journey B — Emergency from home

1. User chooses **Government Ambulance / Emergency Help** for immediate official calling, or **Private Ambulance** for provider booking.
2. Government calling opens the native dialler without login. Private booking first requires a valid mobile-OTP-authenticated session, followed by home pickup location; while login is incomplete, official calling remains readily available.
3. User enters only non-diagnostic observable facts and any requirements given by a clinician.
4. Backend matches suitably equipped, staffed, ready ambulances and requests explicit acceptance.
5. User sees confirmation, trip progress and any available fare information. After booking confirmation, the requester and assigned driver/provider/coordinator can initiate ordinary phone calls to one another when valid contact numbers are available; no automatic callback feature is provided. No payment requirement blocks an emergency request.
6. Failures, lack of response, stale location, cancellation and no availability are surfaced accurately.

### 6.3 Journey C — Hospital-assisted / hospital-to-hospital transfer

**Entry and identity:** A staff member, family member or other authorised person selects **Private Ambulance** and signs in using mobile-number OTP (or an existing valid session). In the public app, choose **On behalf of a hospital**. OTP proves control of a phone number **only**, not employment by or authority to represent a hospital. A separate hospital portal is not required.

**Screen-level flow (MVP):**

1. **Choose booking mode:** **Myself / Family / Someone else** or **On behalf of a hospital**. Hospital-assisted mode uses the shared private-booking engine and authenticated creator account.
2. **Identify pickup hospital:** Search the hospital directory or manually enter hospital name, address, GPS/map pin, building/ward, gate, landmark and location notes. Directory records have **verified/unverified** identity status; an entered hospital name does not confer staff privileges.
3. **Identify booking creator:** The logged-in user's OTP-verified mobile remains the creator/account identity for the request; record an optional self-described staff name/designation, clearly marked *user supplied* unless separately approved.
4. **Provide live pickup coordination contact:** Require a **primary reachable hospital duty-desk/on-duty contact number** (landline or mobile), plus department/contact label; optional backup number. This may differ from the creator's OTP-verified mobile. Show a notice that the assigned driver and authorised provider owner/coordinator can tap to call the designated pickup contact after confirmation; user-entered numbers are *not independently verified*. Use the creator's login number as fallback only when disclosed and appropriate. Do not promise that any phone will be answered.
5. **Specify transfer details:** Add pickup hospital/ward, destination hospital/location if known, immediate/scheduled timing, minimal patient/incident reference, guidance from the referring clinician and relevant vehicle/crew/equipment requirements. Do not require full patient records or unsupported medical classifications from users.
6. **Record receiving-hospital coordination:** For planned/clinical transfers, capture **Confirmed / Pending / Unknown**, who obtained acceptance, when and any reference/receiving department. Confirmation occurs via staff phone call or existing hospital process where no integration exists. A creator's declaration is **self-reported**, not verified by this app; never imply bed availability or clinical acceptance has been independently checked. Urgent official emergency calling is never blocked by this form.
7. **Discover and request:** Display verified, medically eligible and ready private providers, latest ETA and transparent fare or operator-confirmed quote. Payments are settled directly with the provider **outside the app**; no payment gateway, receipt or deposit handling.
8. **Provider assignment:** Owner/coordinator (or solo provider) accepts, nominates the vehicle and crew, and confirms equipment/crew readiness. Booking becomes **Confirmed** only after an atomic eligible assignment; rejection/timeout keeps search open or shows honest no-provider status.
9. **Coordinate pickup:** After confirmed assignment, the requester sees **Call Driver / Call Provider**, and assigned driver/coordinator sees **Call Pickup Contact** (the designated duty number) plus the separately labelled **Call Booking Creator** only when permitted/needed. Native carrier calls only; no platform call centre, automated callback or VoIP.
10. **Track and hand over:** Show en-route, arrived pickup, patient onboard, arrived destination, **handover recorded by crew**, and completed. GPS hospital arrival never automatically means handover. The crew records relevant handover time and receiving department/contact where practicable; this is crew-reported unless independently verified.
11. **Close booking:** End normal contact/location exposure on completion, cancellation or provider reassignment; retain narrow auditable records under the retention policy. External payment/receipts remain the provider's responsibility.

**Duty-shift/contact handling in MVP (P0):** If Nurse A books at 17:00 and goes off duty before the ambulance arrives, the authenticated **booking creator** can change the primary duty contact to the next staff member or duty desk while the booking remains active. Require a valid number and a change confirmation; store previous/new contact and actor/time, notify the assigned provider/driver, and replace old in-app call actions. A change of phone contact **does not change booking creator or hospital affiliation**. If the original creator cannot update the booking, the existing verified creator/provider contacts must coordinate by ordinary phone; there is no unverified self-service takeover.

**Formal responsibility transfer (P1):** With an onboarded verified hospital, authorised staff may hand the booking over to another **authenticated, hospital-authorised** staff member and manage approved duty contacts. The replacement person's separate account/organisation membership must be checked. It is not enough to know the booking ID or select the hospital's name.

**Hospital status boundaries:**

- **Verified directory hospital** = the organisation/location has been checked, **not** that any selector is its employee.
- **Unverified/manual hospital** = usable as a location for an OTP-authenticated requester, with **no** verified-hospital badge, patient-record access, hospital-wide bookings or staff privileges.
- **Verified hospital staff** = explicit approved membership to a verified hospital. Organisation-wide access and staff delegation are **P1**, except where a specific pilot hospital is onboarded for these permissions.
- **Receiving hospital** = no automatic trip access from being typed into a destination field; any later ETA-only sharing requires authorised, time-limited access (P1).

**Operational exceptions:** If the pickup contact is unreachable, offer the creator/backup number where lawfully shared and available; show a contact issue rather than claiming a successful call. If no suitable ambulance accepts, communicate that truthfully and keep official emergency calling accessible. If the receiving hospital declines, the referring clinical team must coordinate an alternative; do not silently reroute, downgrade medical capabilities or mark handover complete. Multiple staff submitting the same patient/incident should trigger a *possible duplicate* review/warning, not an automatic merger with unrelated patients.

**Long-distance/interstate:** The provider must confirm route, permits, tolls, proposed fare, crew support, fuel, oxygen/power endurance and contingencies according to the clinical requirements and applicable regulations.

### 6.4 Journey D — Scheduled or non-emergency transport

1. After mobile-OTP sign-in through **Private Ambulance**, choose pickup/destination, date/time and stated transport requirements. The app shows rate-card estimates where available and indicates if a custom quotation is necessary.
2. **If custom quotes are required:** create **one** scheduled booking request and send bounded parallel quotation invitations to **multiple distinct eligible provider organisations**; do not create separate patient bookings. **Each invited provider** receives a new quotation-request entry in its provider app and a push notification attempt. Route the notification to an authorised on-duty **Provider Coordinator** if configured, otherwise the owner/solo operator; multiple vehicles within one organisation must not generate duplicate quotation invitations for that organisation. Provider-app inbox persists the request even if push is missed.
3. Each invited provider may **submit its own itemised, time-limited quotation**, decline, or not respond by the request deadline. The requester is notified when a new quote is available and can compare eligible quotations by fare breakdown, capability, terms and validity. An expired quote is clearly marked and cannot be selected.
4. User chooses **one valid quotation** and accepts its disclosed legal terms. **Selection does not book or dispatch the vehicle.** Notify the selected provider/coordinator to confirm a specific eligible ambulance, scheduled time, medical capability, crew and readiness; the backend must atomically prevent overlapping assignments.
5. Once the selected provider confirms and the assignment commits, mark the scheduled booking **Confirmed**, notify the requester and winning provider, and notify/close the other provider quotation opportunities. If final confirmation fails or times out, notify the requester and allow another still-valid quote to be selected after rechecking availability; never falsely confirm.
6. For routine scheduled trips priced by an approved rate card, a separate custom-quotation round is not required; operator acceptance and vehicle/crew confirmation are still required. Any provider-requested advance or cancellation conditions, where legally permitted, must be disclosed **before** agreement; any money is negotiated and paid outside the platform. The app does not collect or verify deposits.
7. Reminders and readiness reconfirmation occur before scheduled departure. Trip concludes in the app after service completion/handover; provider handles payment and any receipt independently.

**Safety/communication:** This parallel quotation workflow is for planned/scheduled bookings. Do not delay urgent emergency calls or dispatch by collecting or comparing several custom quotes. Notifications contain only minimum necessary trip information; **unassigned providers must never receive requester phone number or identifying patient details**.

### 6.5 Journey E — No ambulance available

1. Show **No suitable private ambulance confirmed** (never fake success).
2. Expand candidate discovery dynamically beyond the nearest vehicles when needed; **do not apply one fixed 15 km/30 km radius to all cities, towns and rural locations**. Include farther medically suitable, ready providers only when their verified pickup/service coverage, current operating hours, road-route feasibility and willingness to respond allow it. Prioritise **realistic road pickup ETA**, not straight-line distance. Use configurable pilot-specific search/ETA limits to avoid indefinite or infeasible searching, and keep official emergency calling available.
3. Where applicable, offer other **verified** operators or contact methods.
4. Keep official emergency-call option prominent.
5. Permit user to end or retry the search; record the reason for supply failure.
6. Do not substitute a lower medical capability merely because no higher-capability vehicle is available.

### 6.6 Journey F — Limited or no connectivity

- If cellular calling works, expose the native emergency dialler and eligible provider phone contact where already known.
- SMS fallback is only enabled if an actual monitored and operational receiving endpoint exists; no fictitious SMS dispatch.
- If internet fails while a request is in progress, show **Not sent / Confirmation unknown** based on server acknowledgement, and offer a safe retry without duplicating the request.
- If all communication channels fail, the app cannot send a request; cached help information is available only if already on the device.
- Cached GPS/address cannot be labelled as a verified current location.

---

## 7. Functional requirements

### 7.1 Public onboarding and identity

| ID | Priority | Requirement |
|---|---|---|
| FR-ID-01 | P0 | On the signed-out public landing screen display **Government Ambulance / Emergency Help** and **Private Ambulance** as the two main actions; preserve government emergency calling without login, number entry, OTP or payment. |
| FR-ID-02 | P0 | Tapping **Private Ambulance** requires an active **OTP-verified mobile account session**. If signed out, require mobile-number entry, OTP verification and successful sign-in **before any private ambulance discovery or request submission**. No guest private booking is permitted. |
| FR-ID-03 | P0 | Tapping **Government Ambulance / Emergency Help** shows region-appropriate phone actions (including 108 in Tamil Nadu, nationwide 112, and 102/other government services only where eligible and operational) that launch the native dialler. The platform does **not** dispatch, track, or confirm a government ambulance booking without authorised integration. |
| FR-ID-04 | P0 | Support mobile number + OTP sign-up/sign-in, an authenticated session, session expiration, secure reauthentication, resend/timeouts/attempt limits and explicit errors. If OTP cannot be verified, the user cannot create a private booking; official emergency calling remains available. |
| FR-ID-05 | P0 | Allow an OTP-signed-in user to book for another patient and to select hospital-assisted mode **without claiming verified employment**. Hospital-wide permissions require separately approved hospital staff membership (P1 except pilot partner scope). The signed-in account remains the booking creator. |
| FR-ID-06 | P1 | Saved family details and frequent pickup addresses, with privacy safeguards. |
| FR-ID-07 | P0 | Keep the OTP-verified phone as the creator/account contact. For ordinary bookings it defaults to the coordination number; for hospital-assisted bookings require a separately specified **primary pickup/duty number**, with optional backup and creator fallback. Disclose assignment-scoped sharing; enable manual native calls after confirmation only. No platform callback service. |

### 7.2 Request capture and discovery

| ID | Priority | Requirement |
|---|---|---|
| FR-REQ-01 | P0 | Distinct entry points: SOS, home emergency, hospital transfer, planned booking. |
| FR-REQ-02 | P0 | Pickup location via consented GPS, manual address, map pin, and landmark; the requester must confirm the pickup point. Pickup-based destination suggestions use that confirmed point, not a different device position. |
| FR-REQ-03 | P0 | Collect destination when known; allow unknown destination in emergency journeys. Optional nearby-hospital suggestions use confirmed pickup coordinates, distinguish authentic routing distances from estimates, and do not imply hospital acceptance, capability or availability. Provide search/manual destination fallback. |
| FR-REQ-04 | P0 | Collect number of patients (numeric-keypad editable value plus −/+ controls, minimum one); preserve distinct patient transport needs and separately justified assignments where appropriate. A count or ALS/BLS quantity total is not itself a confirmed vehicle count. |
| FR-REQ-05 | P0 | Guided, short medical-needs inputs without diagnosis; distinguish clinician-prescribed requirements from user-reported concerns, provide an “I’m not sure” choice, and do not auto-assign ambulance categories from patient counts. These inputs may share one progressive capture page with incident and destination fields. |
| FR-REQ-06 | P0 | Discovery offers map, list and auto-recommended eligible providers with data freshness indications. |
| FR-REQ-07 | P0 | Display provider availability only where readiness, crew and equipment checks are current. |
| FR-REQ-08 | P0 | Clearly distinguish estimated ETA, indicative price, provider quote, and confirmed dispatch. |
| FR-REQ-09 | P0 | If no provider qualifies, show an honest failure state and emergency contact routes. |
| FR-REQ-10 | P0 | Discover eligible ambulances dynamically across urban, town and rural pickup locations without imposing a universal initial/expanded radius. Expand discovery to farther providers when medically suitable and operationally feasible, respecting provider-declared pickup coverage, operating time and configured search/ETA safety bounds. Show actual readiness and realistic road pickup ETA where available; never imply a vehicle is confirmed merely because it was found. |

### 7.3 Provider onboarding and readiness

| ID | Priority | Requirement |
|---|---|---|
| FR-PRO-01 | P0 | Verify provider business/contact details and applicable vehicle permits, insurance and required credentials before activation. |
| FR-PRO-02 | P0 | Register each ambulance's documented category, equipment, capacity, crew roles, and operating base/service areas. |
| FR-PRO-03 | P0 | Admin approves or rejects submitted credentials; keep expiry and re-verification workflow. |
| FR-PRO-04 | P0 | Provider can set shift/availability and reasons for unavailability. |
| FR-PRO-05 | P0 | Availability changes automatically on reservation, confirmed assignment and trip completion, with post-trip readiness confirmation. |
| FR-PRO-06 | P0 | Track last-seen GPS and connectivity; stale/unverified location cannot be used as a precise ETA. |
| FR-PRO-07 | P0 | Provider may reject offers, explicitly accept them, and update authorised trip milestones. |
| FR-PRO-08 | P0 | Prevent simultaneous overlapping vehicle assignments. |
| FR-PRO-09 | P0 | Provider can configure rates only within approved commercial/legal constraints. |
| FR-PRO-10 | P0 | Support provider organisations with multiple vehicles, drivers/crew and optional coordinator accounts; single-vehicle owners can operate without a coordinator. |
| FR-PRO-11 | P0 | Owner can invite/revoke coordinators, scope them to their organisation, and delegate permitted actions; record changes in an audit trail. |
| FR-PRO-12 | P0 | Coordinators view their own eligible fleet and incoming offers, nominate a suitable available ambulance and crew, and monitor assigned trips. |
| FR-PRO-13 | P0 | Before final assignment, require current driver/crew readiness acknowledgement or a verified and auditable fleet-readiness attestation; coordinator selection alone is insufficient. |
| FR-PRO-14 | P0 | Driver/crew see only assigned jobs; price administration and staff management require owner privilege or explicitly delegated permissions. |
| FR-PRO-15 | P0 | Prevent coordinators from changing clinician-prescribed medical capability or accessing other providers' vehicles and bookings. |

### 7.4 Dispatch offers, acceptance and assignment

| ID | Priority | Requirement |
|---|---|---|
| FR-DSP-01 | P0 | Create exactly one logical booking request per submission/idempotency key. |
| FR-DSP-02 | P0 | Match on medical category/capability, crew/equipment readiness, provider pickup coverage, operating hours and feasible **road-route pickup ETA**, rather than straight-line distance alone. Consider farther suitable ambulances in underserved/rural areas; never override provider eligibility or capability merely to return a nearby match. |
| FR-DSP-03 | P0 | Send bounded parallel or sequential time-limited **dispatch/assignment** offers, according to configurable rules; distinguish them from scheduled **quotation invitations**, which do not themselves reserve or dispatch a vehicle. |
| FR-DSP-04 | P0 | Require affirmative acceptance from an authorised owner or coordinator (or eligible solo provider), nomination of a specific eligible vehicle/crew, and validated crew readiness before committing confirmation. |
| FR-DSP-05 | P0 | Atomically reserve/assign a single eligible ambulance to an applicable patient/incident request. |
| FR-DSP-06 | P0 | Expire or withdraw competing offers after a valid assignment; notify responding operators of non-selection. |
| FR-DSP-07 | P0 | Handle declines, expired offers and network retries without duplicate assignments. |
| FR-DSP-08 | P0 | Re-run matching after provider cancellation only among equally or more medically suitable eligible vehicles. |
| FR-DSP-09 | P0 | Show users **Confirmed** only after recorded provider acceptance and successful assignment. |
| FR-DSP-10 | P0 | After a private ambulance booking is confirmed, provide **Call Driver**, **Call Provider/Coordinator** and **Call Booking Person** actions as appropriate to the participant's role. Each action opens the device's native telephone dialler with an available, verified provider-side or user-supplied booking contact number. All calls are manually initiated; there is no in-app VoIP or automatic callback. |
| FR-DSP-11 | P0 | Share only necessary contact numbers with the confirmed assigned provider/driver/coordinator after advance notice: the creator's OTP-verified account phone for ordinary bookings; for hospital-assisted bookings the **designated duty/pickup number** as primary and separately labelled creator/backup contact if authorised. No disclosure to unassigned providers, unrelated users or fleets. |
| FR-DSP-12 | P0 | Contact actions must reflect authorised contact changes, reassignment and cancellation: audit old/new duty contact, promptly notify affected assigned parties, replace call actions, revoke a former provider team's in-app access when assignment ends, and end in-app access when trip closes subject to retention. Previously disclosed numbers or carrier call logs cannot be technically erased. Official calling never requires OTP. |

### 7.5 Tracking, communications and handover

| ID | Priority | Requirement |
|---|---|---|
| FR-TRK-01 | P0 | Display booking status and latest confirmed provider location/ETA with update timestamp. |
| FR-TRK-02 | P0 | Provider updates En route pickup, Arrived pickup, Patient onboard, Arrived destination and Handover complete. |
| FR-TRK-03 | P0 | GPS arrival must never automatically imply patient handover. |
| FR-TRK-04 | P0 | Stop/limit location sharing after operational need ends. |
| FR-TRK-05 | P0 | Restrict status/location to requester, assigned provider, admin with operational need, and verified authorised parties. |
| FR-TRK-06 | P1 | Time-limited family sharing and receiving-hospital ETA-only view, with revocation. |
| FR-TRK-07 | P0 | Send booking/assignment/cancellation/failure updates via in-app state and appropriate notifications; delivery failures must not fake confirmation. |

### 7.6 Hospital-assisted booking

| ID | Priority | Requirement |
|---|---|---|
| FR-HOS-01 | P0 | Allow any **OTP-authenticated** public-app user to choose **On behalf of a hospital** without separately verified hospital employment; do not represent that user as verified hospital staff. |
| FR-HOS-02 | P0 | Collect pickup hospital (directory search or manual entry), accurate pickup pin/address, ward/gate/landmark and optional user-entered staff designation. Show verified/unverified hospital directory status separately from staff status. |
| FR-HOS-03 | P0 | Preserve the OTP-verified creator account as the request owner; collect required, reachable **primary duty/pickup number** (landline/mobile) and department/contact label, which can differ from the creator mobile; optional backup. Record whether the number is self-reported or separately approved. |
| FR-HOS-04 | P0 | Capture minimum patient/transfer detail, clinician-specified ambulance capability and supporting requirements; record who supplied those requirements. Do not diagnose or independently downgrade requested capability. |
| FR-HOS-05 | P0 | Capture destination hospital/location where known and receiving-hospital acceptance as **Confirmed / Pending / Unknown**, with responsible declaring party/time/reference where available; never claim a self-attestation is independently verified or that beds are available. |
| FR-HOS-06 | P0 | Limit patient identifiers and sensitive transfer information to the minimum necessary, including in provider offers and notifications; scope access by booking/assignment. |
| FR-HOS-07 | P0 | Once a booking is confirmed, enable native **Call Pickup/Duty Contact** for assigned driver/owner/coordinator and **Call Driver/Provider** for the authenticated creator. Creator/backup numbers may be exposed only as separately labelled, approved fallback contacts; no in-app VoIP or automatic callback. |
| FR-HOS-08 | P0 | Permit the **authenticated booking creator** to update the primary pickup/duty contact during an active booking without creating a new booking or transferring account ownership. Validate format, log old/new number and actor/time, notify assigned parties and update active call controls. |
| FR-HOS-09 | P0 | On contact failure, show an accurate unreachable/contact-issue state and available authorised fallback contact; do not automatically cancel an emergency request or pretend a call succeeded. |
| FR-HOS-10 | P0 | Require provider/vehicle/crew eligibility, readiness and atomic assignment before confirmation; show fare only, with cash/UPI/bank paid directly outside platform. |
| FR-HOS-11 | P0 | Record pickup/arrival/transport milestones and **crew-confirmed handover**, including time and receiving department/contact as practicable. GPS arrival must not close the transfer. |
| FR-HOS-12 | P0 | Support an **unregistered or unverified hospital as a pickup location**, but grant no verified badge, hospital-wide history, staff-management, clinical-record or cross-booking privileges based solely on its name. |
| FR-HOS-13 | P0 | Flag probable same-patient/same-incident hospital duplicate requests for review while allowing separate requests for distinct patients. |
| FR-HOS-14 | P1 (P0 if used for pilot privileges) | Verify hospital organisation identity and approve/revoke individual hospital staff membership separately; enforce server-side roles, scope and audit for any verified-hospital privileges. |
| FR-HOS-15 | P1 | Let an authorised member of a verified hospital formally hand booking responsibility to another authenticated, approved staff member for shift change; notify relevant assigned parties and preserve history. |
| FR-HOS-16 | P1 | Provide approved hospital-wide default duty contacts, department templates and organisation-wide authorised transfer history; no separate hospital portal is required. |
| FR-HOS-17 | P1 | Provide receiving-hospital ETA-only/time-limited sharing only after appropriate receiving party authentication/authorisation; entering destination hospital alone never grants access. |

### 7.7 Pricing and offline payment boundary

| ID | Priority | Requirement |
|---|---|---|
| FR-PAY-01 | P0 | Maintain versioned operator rate cards subject to applicable legal/tariff constraints and platform review. |
| FR-PAY-02 | P0 | Estimate fare from vehicle category, pickup/route distance and permitted known charges; label estimate clearly. |
| FR-PAY-03 | P0 | Allow itemised, time-bound provider quotes for long-distance, specialised and exceptional routes. |
| FR-PAY-04 | P0 | Disclose base fare, distance basis, staff/equipment charges, tolls, waiting, repositioning/return journey and other permissible additions. |
| FR-PAY-05 | P0 | Require agreement to a quote when feasible before a planned/scheduled booking; do not make emergency advance payment a dispatch prerequisite. |
| FR-PAY-06 | P0 | Show the payable fare or estimate clearly in the public and provider apps, including the distinction between indicative and provider-confirmed amounts. |
| FR-PAY-07 | P0 | Require patient/requester and provider to arrange any cash, UPI or bank payment directly **outside the app**; no gateway, payment links, checkout, money collection, payment-status verification or automatic debit. |
| FR-PAY-08 | P0 | Never delay emergency calling, request submission, provider acceptance or active trip progress for payment or proof of payment. |
| FR-PAY-09 | P0 | Do not create in-app payment receipts, refunds, deposit balances, settlement ledgers or payment reconciliation workflows. Provider may issue any legally required invoice/receipt independently. |
| FR-PAY-10 | P0 | When a **scheduled custom quote** is needed, issue **one booking request** and invite multiple distinct, medically eligible provider organisations in a configurable bounded batch, with a quotation-response deadline; do not create duplicate patient bookings. |
| FR-PAY-11 | P0 | **For every invited provider organisation**, persist an actionable **New Quotation Request** in the provider-app inbox and attempt a push notification to the authorised active coordinator, otherwise the owner/solo operator. Deduplicate notifications per invitation/provider organisation and do not notify every vehicle separately. Never rely solely on push delivery. |
| FR-PAY-12 | P0 | Permit each invited provider to submit one current independent, itemised quote per booking (revisions retain history), with price basis, service capability, validity/expiry, planned pickup commitment and legal terms; or explicitly decline. Quotes must be validated against permitted tariff rules. |
| FR-PAY-13 | P0 | Notify the requester when a new or revised provider quote is received; show multiple comparable quotes with prices, ambulance capability, inclusions, applicable conditions, and expiry, clearly distinguishing estimates from provider-issued quotes. |
| FR-PAY-14 | P0 | Allow the requester to select and accept **one valid quote** for the same patient/booking. Record the selected quote/version and user agreement; quote selection is **not** final ambulance assignment, booking confirmation, dispatch, or payment. |
| FR-PAY-15 | P0 | Upon quote selection, notify the selected provider/coordinator that **final scheduled assignment confirmation is required**; verify a specific suitable ambulance, crew, shift readiness and availability, then reserve it atomically before marking the booking Confirmed. Timeout/decline cannot create a confirmed booking. |
| FR-PAY-16 | P0 | On final confirmation, close competing pending quotations and notify the selected and non-selected providers of the outcome. If the selected provider cannot confirm, preserve other still-valid quotes as selectable after updated availability checks; notify the requester of the failure. |
| FR-PAY-17 | P0 | Expire invitations and provider quotations at their recorded deadlines; mark expired/declined/withdrawn/closed states accurately, reject late submissions/selections, and display honest no-quote outcomes with an appropriate retry or new search. |
| FR-PAY-18 | P0 | Persist notification event and delivery-attempt state; support deduplication, safe retry and in-app inbox reconciliation when push is blocked, offline or missed. Push sent/delivered must never be interpreted as provider response, confirmed availability or booking acceptance. |
| FR-PAY-19 | P0 | Restrict quote-request notification content and access to minimum necessary non-identifying trip requirements; do not disclose the requester phone number, patient-identifying or sensitive clinical details to unassigned providers. Calling/contact permissions begin only after confirmed assignment. |

### 7.8 Cancellation, duplicates and abuse

| ID | Priority | Requirement |
|---|---|---|
| FR-CAN-01 | P0 | Require cancellation reason and actor; record stage, timestamp and provider-dispatch evidence where available. |
| FR-CAN-02 | P0 | No requester penalty for immediate emergency cancellation in MVP. |
| FR-CAN-03 | P0 | Provider-initiated cancellation triggers replacement eligibility check and user notification; never automatically substitute insufficient capability. |
| FR-CAN-04 | P0 | After patient onboard, cancellation is replaced by a clinically coordinated diversion/termination/handover process, not instant unilateral app cancellation. |
| FR-DUP-01 | P0 | Idempotently handle retries/double taps and return the same booking. |
| FR-DUP-02 | P0 | Warn/block redundant assignment for the *same patient and incident* within the platform, with a safe override for genuinely distinct patients. |
| FR-DUP-03 | P0 | Support multiple patients from one incident, each with a separately justified assignment. |
| FR-DUP-04 | P0 | Detect possible cross-account duplicates via conservative evidence and request confirmation rather than auto-merging. |
| FR-RSK-01 | P0 | Record suspicious rapid bookings, cancellations after dispatch, and device/account patterns proportionately. |
| FR-RSK-02 | P0 | Surface repeat abuse for admin review; cancellation count alone must not automatically ban a user. |
| FR-RSK-03 | P0 | Never restrict official 112/108 calling based on a marketplace account risk flag. |
| FR-RSK-04 | P1 | Apply extra verification to reviewed suspicious non-emergency private bookings. |

### 7.9 Admin and operational controls

| ID | Priority | Requirement |
|---|---|---|
| FR-ADM-01 | P0 | View and approve/reject operator, ambulance and key crew verification records. |
| FR-ADM-02 | P0 | Configure pilot service regions, provider pickup/service coverage, operating hours, supported ambulance categories, dynamic candidate discovery/search expansion, road-ETA and provider-response thresholds, offer rules, and applicable tariff constraints. **Do not enforce a single fixed 15 km/30 km search radius across urban, town and rural areas.** Search can consider farther eligible providers if their coverage and feasible road pickup ETA permit; search limits must be configurable and grounded in field validation, not assumptions. |
| FR-ADM-03 | P0 | Review booking/offer/assignment event history with immutable audit trail. |
| FR-ADM-04 | P0 | Handle complaints, unsafe-provider reports, disputes and evidence collection. |
| FR-ADM-05 | P0 | Suspend a provider/vehicle from future offers pending investigation. |
| FR-ADM-06 | P0 | Review cancellation-risk signals without automatic emergency-service denial. |
| FR-ADM-07 | P0 | Review approved rate cards, provider-entered quotes and pricing-related complaints; do not access or reconcile external payments. |
| FR-ADM-08 | P0 | Clearly label that no platform clinical dispatcher is staffed in MVP. |
| FR-ADM-09 | P0 | Provide **Admin Live Operations** with server-authoritative current status for booking requests, provider offers, quotations, ambulance assignment, provider/vehicle availability, active trips, cancellation/replacement, no-provider outcomes and key exceptions. Refresh/reconcile on reconnect; do not show stale data as live. |
| FR-ADM-10 | P0 | Provide a **per-booking event timeline** and searchable/filterable cross-booking audit history for critical successful and failed actions: OTP verification outcome (not OTP code), request submission, invitation/notification attempts, quotation/selection, provider responses, assignment/readiness, trip milestones, contact changes, cancellation, incident reports, handover and privileged admin changes. |
| FR-ADM-11 | P0 | Persist important events from trusted backend processing with event ID, correlation/booking ID, actor/role or system actor, resource, action, server UTC timestamp, outcome/reason and appropriate previous/new state references. Use append-only/tamper-evident records; a frontend click alone must not prove successful booking/dispatch. |
| FR-ADM-12 | P0 | Distinguish notification **created / push attempted / provider inbox available / delivered when provider-confirmed / read when provider-confirmed / responded / booking confirmed**. A sent push is not proof of delivery, reading or provider acceptance. |
| FR-ADM-13 | P0 | Restrict live location, contacts, health/transfer details and security events to authorised admin roles for documented purposes; mask/minimise information by default, audit privileged data access and retention, and stop ordinary live-trip visibility after closure. Show GPS source and last-updated time. |
| FR-ADM-14 | P0 | Clearly mark observability limits: native phone **Call** tap can be logged if enabled, but actual call connection/content/duration cannot be verified; externally handled cash/UPI payments and receipts are not visible or reconciled; unsent drafts and off-platform hospital confirmations cannot be claimed as platform-verified. |
| FR-ADM-15 | P0 | Show system and provider operational exceptions (unanswered offers, notification failures, stale GPS, unready/offline vehicles, replacement failures, suspicious booking patterns) with filters and investigation links. An admin dashboard must not imply that the platform has a trained 24/7 dispatcher or allow unqualified staff to override clinical or handover facts. |


---

## 8. Booking state machine

A **booking** represents one patient/transport need; an **offer** is a proposal sent to a provider; an **assignment** is the specific vehicle/crew committed to the booking. A single booking may create multiple offers and, after cancellation, multiple historical assignments, but ordinarily only **one active assignment** for the same patient/incident.

### 8.1 Booking states

| State | Meaning | Primary next states |
|---|---|---|
| `DRAFT` | Request not yet sent | `SUBMITTED`, `ABANDONED` |
| `SUBMITTED` | Server accepted request | `MATCHING`, `CANCELLED` |
| `MATCHING` | Searching eligible providers | `AWAITING_QUOTES`, `AWAITING_ACCEPTANCE`, `NO_PROVIDER`, `CANCELLED` |
| `AWAITING_QUOTES` | Scheduled custom-quotation invitations are open; one or more providers may reply | `QUOTES_AVAILABLE`, `NO_PROVIDER`, `CANCELLED` |
| `QUOTES_AVAILABLE` | One or more valid quotes can be compared and selected | `AWAITING_PROVIDER_CONFIRMATION`, `AWAITING_QUOTES`, `NO_PROVIDER`, `CANCELLED` |
| `AWAITING_PROVIDER_CONFIRMATION` | User chose one quote; chosen provider must confirm vehicle/crew and reserve assignment | `CONFIRMED`, `QUOTES_AVAILABLE`, `NO_PROVIDER`, `CANCELLED` |
| `AWAITING_ACCEPTANCE` | One or more **dispatch/assignment** offers pending | `CONFIRMED`, `MATCHING`, `NO_PROVIDER`, `CANCELLED` |
| `CONFIRMED` | Provider accepted and ambulance assigned | `EN_ROUTE_PICKUP`, `PROVIDER_CANCELLED`, `CANCELLED` |
| `EN_ROUTE_PICKUP` | Vehicle travelling to pickup | `AT_PICKUP`, `PROVIDER_CANCELLED`, `CANCELLED` |
| `AT_PICKUP` | Vehicle reached pickup | `PATIENT_ONBOARD`, `CANCELLED`, `PROVIDER_CANCELLED` |
| `PATIENT_ONBOARD` | Patient in vehicle | `EN_ROUTE_DESTINATION`, `CLINICAL_DIVERSION` |
| `EN_ROUTE_DESTINATION` | Transport underway | `AT_DESTINATION`, `CLINICAL_DIVERSION` |
| `AT_DESTINATION` | Vehicle arrived | `HANDOVER_COMPLETED`, `CLINICAL_DIVERSION` |
| `HANDOVER_COMPLETED` | Handover recorded | `COMPLETED` |
| `COMPLETED` | Closed after required operational handover and trip completion steps | Terminal |
| `NO_PROVIDER` | No suitable confirmed provider | `MATCHING` by user retry, `CLOSED_UNFULFILLED` |
| `REPLACEMENT_SEARCH` | Existing provider withdrew; seeking suitable replacement | `AWAITING_ACCEPTANCE`, `NO_PROVIDER`, `CANCELLED` |
| `CANCELLED` | Cancelled before patient onboard | Terminal |
| `CLINICAL_DIVERSION` | Change/termination during transport handled by clinical/provider process | `AT_DESTINATION`, `HANDOVER_COMPLETED`, incident review |
| `CLOSED_UNFULFILLED` | Closed without ambulance dispatch | Terminal |

**Implementation note:** The exact machine should be normalised during system design; `PROVIDER_CANCELLED` is best modelled as an **event/reason on an assignment**, not necessarily a terminal booking state. An existing booking can transition from a cancelled assignment into `REPLACEMENT_SEARCH`.

### 8.2 Offer states

`CREATED` → `SENT` → `ACCEPTED` / `DECLINED` / `EXPIRED` / `WITHDRAWN` / `LOST_RACE`.

- An offer must have a configurable expiry.
- Offers can be sent to several eligible providers in a bounded batch.
- The first **valid, atomically committed** acceptance obtains the assignment. Later acceptances are told they did not win and must not dispatch.
- Provider acceptance alone is not enough if the vehicle was simultaneously reserved elsewhere; the backend must verify availability in the same transaction.

### 8.2A Scheduled-quotation request and quote states (distinct from dispatch offers)

- **Provider quotation invitation:** `CREATED` → `SENT` / `VISIBLE_IN_INBOX` → `QUOTED` / `DECLINED` / `EXPIRED` / `CLOSED`; push delivery is tracked separately and is not proof the coordinator opened the request.
- **Individual quotation:** `SUBMITTED` → `ACTIVE` → `SELECTED_PENDING_PROVIDER_CONFIRMATION` → `CONFIRMED_WINNER` or `FAILED_SELECTION`; quotes may also become `EXPIRED`, `WITHDRAWN`, `REVISED` (superseded version) or `CLOSED_NOT_SELECTED`. Store quote versions, deadline, provider organisation, and quotation items.
- Multiple providers can hold `ACTIVE` quotations for **one** scheduled booking, but at most **one** quote may be under final selection/assignment at a time. A selection must pass a transactional state check; competing provider quotes remain eligible until actual confirmation or expiration.
- Provider owner/coordinator is the recipient of a **quotation invitation**, not automatically the assigned ambulance driver. Only after quote selection and specific ambulance/crew confirmation does the standard assignment workflow apply.
- A quote notification, a quote submission, and user quote acceptance are **not** dispatch confirmation. The booked status becomes `CONFIRMED` only after vehicle/crew readiness and atomic assignment.

### 8.3 Concurrency and integrity rules

1. Each create-request command includes a unique client idempotency key; server stores the result.
2. Repeated delivery of the same command returns the same booking/result.
3. An assignment commit uses a database transaction/concurrency guard, ensuring one active vehicle assignment per booking need and no overlapping assignment for the same ambulance.
4. Cancellation and acceptance racing are resolved by the server with explicit final outcome; client screens reconcile to authoritative state.
5. An expired/stale offer cannot be accepted.
6. Every transition stores actor, time, prior/new state, reason and related provider/vehicle as applicable.
7. Location freshness and readiness are rechecked before assignment.
8. The booking UI never shows **Confirmed** based only on a push notification, a quotation request sent, a quotation selected, a dispatch offer sent, or a payment event.
9. Enforce at most one actively selected quote and one active ambulance assignment per patient booking, while supporting several competing **independent** provider quotes.
10. Deduplicate provider quotation invitations by `(booking_id, provider_organisation_id, invitation_round)`; notification retries use the same event identity and do not issue new booking or quotation invitation records.

---

## 9. Medical requirement handling and safety

### 9.1 MVP inputs

- Requester can choose **I know the transport capability** (e.g., BLS, ALS) or **I'm not sure**.
- User-reported symptoms are recorded only as descriptive information. Do not automatically convert a text description to a diagnosis or final ambulance category.
- For a clinician-directed transfer, record **requested capability, referring clinician/staff attribution, and any relevant instructions**.
- If the user is unsure, show official emergency calling for urgent situations; permit provider confirmation of technical ambulance capabilities, but not substitution for professional clinical assessment.

### 9.2 No trained platform dispatch team in MVP

- No **Connect to our medical dispatcher** feature, no implied 24/7 human triage.
- Optionally allow a **Contact the provider** action after offer/assignment when a real contact route exists.
- Provider owners/dispatchers are not automatically healthcare professionals.
- Admin cannot advise on patient treatment, decide that transport is safe, or override clinician-specified requirements.

### 9.3 Ambulance classifications

Use recognised classifications and verify the actual vehicle, installed/operable equipment, staffed capabilities, and any patient-specific needs. In India's National Ambulance Code (AIS-125), the broad classes include Type B patient transport, Type C BLS, and Type D ALS; Type A is a first-responder category and must **not** be mistaken for a patient-carrying ambulance. Special cases (neonatal transport, ventilators, etc.) need additional verified capabilities.

### 9.4 AI policy

Generative-AI description parsing is **P2, not MVP**. If later explored:

- AI may summarise requester language for display or collect missing administrative details.
- It may only highlight clinician-reviewed warning signs and encourage use of official emergency services.
- It may **not** diagnose, guarantee safety, choose a definitive clinical response category, or delay official emergency calling.
- Require clinical safety review, monitored accuracy, multilingual validation, human-governed escalation, disclosure, logging and rollback before any production trial.

---

## 10. Pricing, fare display and cancellation policy

### 10.1 Who sets prices?

- **Regulator/state rules**, where applicable, determine legal constraints.
- **Private ambulance operator** submits a rate card and any permitted add-ons for review.
- **Platform pricing engine** computes an **estimate** from route and tariff, or collects a **custom itemised quote** from the operator.
- **Provider** explicitly confirms the quoted service and readiness; agreed price basis is recorded.
- Charges must not be invented by the platform or allowed to violate applicable state requirements. Legal review is a pre-launch dependency.

### 10.2 Pricing model by scenario

| Scenario | MVP model | Notes |
|---|---|---|
| Short non-emergency trip | Approved base + distance/allowed extras | Show estimate; operator confirms |
| Immediate emergency | Tariff/estimate shown when practicable; no advance blocking dispatch | Final billed amount must follow disclosed legal basis |
| Hospital transfer | Category + route + equipment/crew + allowed expenses | Confirm itemised quote for complexity |
| Long-distance / interstate | Provider itemised fixed or constrained quote | Clearly show tolls, overnight, return/repositioning as applicable |
| Scheduled trip | Estimate or quote at time of reservation | Scheduled availability must be reconfirmed |

**Scheduled custom-quotation process:** Invite multiple suitable providers concurrently and send **each invited provider organisation** a quote-request notification/inbox entry. Each provider independently returns a time-limited itemised quote; the requester receives a new-quote notice, compares valid offers and accepts one. The chosen provider then receives a *separate* final-confirmation request for specific vehicle/crew readiness. Close other quotes **only after a successful confirmed assignment**; if confirmation fails, let the requester choose another still-valid quote after eligibility recheck. Standard rate-card scheduled trips can use direct fare confirmation without a quotation round. For urgent emergencies, do not delay assistance for multi-provider quote collection.

**Price transparency rules:** Show whether mileage is counted one-way or otherwise, included distance, waiting fees, equipment/crew surcharges, tolls, taxes (if applicable), and quote expiry. Avoid surprise charges. Log rate-card and quotation versions per booking.

### 10.2A P0 pricing-policy decision — calculation and source of truth (11 November 2026)

**Authoritative business rule for P0, requested for this revision:** A fare is calculated **for one particular provider organisation, applicable ambulance capability/service, pickup/service area and journey** using its **provider-declared, platform-reviewed, effective and versioned tariff**, constrained by a **currently verified, legally applicable** regulatory rule. A platform review **does not mean government approval** of an operator's tariff. No nationwide, Chennai-wide, minimum-market, average-market or historical-government rate is automatically used as the price of a provider who has not agreed to it. P0 does not run an auction for immediate emergencies.

**Tariff publication:** At onboarding (`PRO-07`), an owner or authorised delegate supplies the applicable service/category, geography/coverage, effective period, supported pricing mode, currency, base/included distance, incremental slabs, inclusions, separately permitted extras, exclusions/conditions and documented external settlement terms. Admin (`ADM-09`) reviews each revision, service evidence and relevant regulatory applicability, accepts/rejects it with reason, and keeps an immutable prior version. Identical vehicles within an organisation may share a tariff; a provider need not upload one copy per vehicle. Assisted onboarding may record an operator-authorised declaration, never a rate invented by Admin. Missing or unapproved tariffs **cannot generate an approved-rate-card estimate**; an operator can instead be marked `CUSTOM_QUOTE_REQUIRED` where the existing workflow permits. Urgent provider matching is governed by **clinical and operational eligibility, not a made-up price**; price uncertainty produces `FARE_PENDING` (and must never legitimise an illegal charge). No emergency request, direct official call or clinically necessary trip step is contingent on advance payment or a custom-quotation comparison round.

**Regulatory applicability must be verified for the actual journey.** Maintain a reviewed rule with jurisdiction, instrument/source link, effective and end/revocation dates when known, covered journey/service/category, inclusion/exclusion clauses and legal-review state. Apply a cap or a prohibited-extra rule **only if its scope is verified to include that trip**. A Tamil Nadu order dated 14 May 2021 appears in government records in a COVID-19 context; its mere existence is **not proof** it caps every non-COVID private ambulance journey in November 2026. Do **not** seed its historic prices as universal 2026 rates. If a regulatory constraint needs legal interpretation, hold the affected tariff's compliance approval for review; never silently clip a provider's invoice or label an unchecked price government-approved. Emergency calling and safe private request submission remain available regardless of pricing uncertainty.

#### Provider-specific fare calculation (server-only)

For one applicable rate card and known journey, the **calculated disclosed amount** is:

```text
Fare = BaseFare
     + Sum(DistanceSlabCharge)
     + EligibleEquipmentExtras
     + EligibleStaffingExtras
     + KnownPermittedTollsAndRouteExpenses
     + ApplicableKnownWaitingCharge
     + PermittedKnownRepositioningOrReturnCharge
     + ApplicableVerifiedTaxesAndOtherLegalCharges
```

Definitions and computation order:

1. **Service/distance basis:** Start with the **user-confirmed pickup**, actual selected destination (when known), transport requirements and requested service time. Obtain a **road-route distance** from the authorised routing adapter. PostGIS straight-line distance and ambulance-to-pickup ETA are **not** patient-trip distance. Store distance as integer metres and convert to decimal kilometres for tariff evaluation. A tariff must declare whether its **billable** distance is one-way patient journey, another specifically permitted route leg, or a different lawful fixed-distance/return basis; never automatically multiply by two or charge a depot-to-pickup leg. If required route information is missing, the full fare cannot be calculated.
2. **Base fare:** `B` includes the card's declared standard service and initial `K0` kilometres. Standard oxygen, standard crew/equipment and other included services must **not** be charged again as add-ons. A valid **flat-price** tariff uses its disclosed flat amount as `B`, with zero variable distance charge for the included scope; extra components require separately permitted, explicit terms.
3. **Distance charge:** For a single per-km rate `R`, `ChargeableKm = max(0, BillableKm - IncludedKm)`, `DistanceCharge = ChargeableKm × R`. For stepped rates, validate nonoverlapping, gap-free ordered intervals and calculate only the length falling in each slab: `SlabCharge_i = max(0, min(D, upper_i) - max(K0, lower_i)) × rate_i` (the final slab may have an open upper bound). Never charge the first `K0` kilometres twice.
4. **Add-ons:** `E` and `C` are chargeable **only** for requested/clinically permitted equipment and staffing **not already included** in the selected category/base, and only when the provider's reviewed tariff and any legal rule permit them. `T` covers documented/known and permitted tolls or route-specific charges. `W` covers **known** time-based waiting units only if applicable and lawful. `P` covers an expressly authorised repositioning/empty-return component only on the disclosed basis; no unapproved automatic return-trip billing. `X` covers applicable tax/other permitted charges under verified law and no duplication; do **not** assume a fixed GST percentage or taxability.
5. **Unknown variable charges:** A missing/waiting/toll/return figure is **UNKNOWN**, not `₹0`. Keep known lines distinct from possible charges. Do not advertise a **complete total** or a guaranteed all-in fare when a material legally permissible variable component is unresolved. State that fare is pending/partially known, list potential lawful conditions where required, and obtain a provider-issued itemised quote for planned complex trips. For urgent requests, never postpone dispatch awaiting precise billing.
6. **Currency/precision:** INR uses decimal amounts (no binary floating point); keep distance in metres, compute with controlled decimal precision, apply statutory/tariff-specific minimum billing or rounding **only if explicitly documented**, otherwise round chargeable currency line totals to two decimals using a consistent documented decimal half-up rule; sum the rounded line amounts. Recompute using the same rules server-side before an agreed provider quotation or confirmed rate-card assignment. Return `basisVersion`, regulatory source state, known line items and unknown-charge flags; the browser never calculates authoritative totals.
7. **Legal validation:** Validate rate card and quote against *all* verified applicable statutory maxima, prohibited extras and bundled inclusions. Do not apply a cap to `B` alone if the legal rule caps the **entire service bundle**. A violating or unreviewed tariff/quote cannot be marked approved/legally compliant. Regulatory review is a separate operational/legal release gate, not an automatic inference from a database record.

**Worked provider-specific calculation, fictional:** Provider A has BLS base `₹1,200` including `5 km`; the routing adapter returns `10 km` billable one-way patient route; extra distance is `5 × ₹25 = ₹125`. If the approved rate card expressly permits **additional, nonincluded** equipment `₹300`, additional qualified staffing `₹500`, and known toll `₹100`, while no waiting/return/tax extras apply under the reviewed terms, the itemised total is `₹1,200 + ₹125 + ₹300 + ₹500 + ₹100 = ₹2,225`. These are **fictional prices**, not an actual Chennai/Chengalpattu or government tariff. If equipment/crew are already included, their extra lines must be **zero because included**, not added again. If a lawful waiting or return charge remains unknown, do not call ₹2,225 the guaranteed final total.

#### PUB-14: estimate **before** any provider is assigned

`PUB-14-01` is a review screen **before** S3 has assigned a provider/vehicle/crew. A provider-specific fare can be calculated, but it is **not automatically the fare that the eventual winner will charge**. The rule below applies **independently per patient transport need** (never automatically one fare/ambulance per patient count).

1. **Compute a bounded eligible pricing pool, not all registered providers.** S3 uses the matching policy and currently applicable provider coverage, verified category/crew/equipment, operating time, availability/readiness, medical suitability and feasible road-route ETA to identify candidates in the **current dispatch search batch**. Rural expansion is permitted; there is **no universal 15/30 km radius**. The current pricing preview is a **snapshot** and is not a reservation or assurance that any candidate will accept.
2. **Run one shared route calculation where route basis is common**, then price only provider tariff versions relevant to that need. Never loop through all Chennai providers or call route APIs once per registered ambulance. For a provider whose approved rate card legally includes a distinct depot leg, calculate/check that leg only when truly needed for a valid price. Deduplicate per provider organisation and applicable service/price option; don't bias the price sample by fleet vehicle count.
3. **Show an `INDICATIVE_RANGE` only when:** (a) pickup, destination, required transport category and materially priced requirements are known; (b) applicable legal/tariff checks are valid; (c) every candidate *that can be invited/assigned in the current relevant dispatch batch* has a valid, comparable **complete** rate-card calculation; (d) no material extra for those totals is unknown; and (e) at least **two** distinct providers have comparable prices. Display `min(provider totals)` to `max(provider totals)`, the number of comparable providers, `asOf` and **“Indicative only. Final fare depends on the assigned provider and agreed terms.”** Do not imply a government fare or a guaranteed maximum across future search expansions.
4. **Exactly one comparable eligible provider:** display `INDICATIVE_SINGLE`, labelled **“Indicative fare from one currently eligible provider — not yet assigned”**, not “Confirmed fare”. If that provider becomes unavailable, withdraw/refresh the preview.
5. **Otherwise show `FARE_PENDING`**, not an average, median, cheapest advertised amount, made-up range or `₹0`. Causes include unknown destination/category, custom-quote-only/missing rate card, stale rate/version, non-comparable legal charges, uncertain additional equipment/crew, no eligible candidate, routing unavailable or an expanded pool not yet priced. The screen reads **“Fare estimate unavailable at this stage. The applicable provider price/terms will be shown when reliable information is available.”** Display permitted charge-condition disclosure as appropriate. **Submit Request** remains enabled for urgent journeys, subject to normal clinical/OTP validation, and Government Emergency Help stays visible.
6. **Never add a fictitious incident total:** if there are several patient transport needs, show their estimates independently. Show an incident total only if every separate need has a complete, comparable amount and no shared costs are double-counted; otherwise omit it. No assumed one ambulance per patient.
7. **Preview lifecycle:** Compute on entering/reviewing PUB-14 or when route/category/service changes, not on each keystroke. Mark with server `asOfUtc` and a policy-controlled validity period; invalidate if pickup/destination/needs, candidate pool, provider tariff, legal rule or source freshness changes. After submission, keep the last displayed snapshot for honest historical context where necessary, but never treat it as price consent or provider acceptance. **A preview does not create a booking or reserve a vehicle.**

**Chengalpattu example (fictional, fully comparable 10-km BLS trip):** 1,000 providers may be registered regionally, but S3's current validated search batch contains only three applicable organisations with full and lawful total estimates: A `₹1,325`, B `₹1,500`, C `₹1,200`. PUB-14 may show **“Indicative ₹1,200–₹1,500 · based on 3 currently eligible providers”** with snapshot caveat; this is *not* their simple average, a fixed government price or an accepted fare. If C can only issue a custom quote, or an applicable surcharge cannot be determined, show **Fare estimate unavailable at this stage** rather than pretending the two known prices bound the eventual winner. Eligibility and available candidates can change after the preview.

#### Provider confirmed fare, changes and transparency

- **Immediate assignment:** On S3's successful eligible vehicle+crew commitment, identify the winning provider and retrieve/revalidate its applicable approved tariff or provider-disclosed lawful itemised amount. Show **“Assigned provider estimated fare”** with breakdown, inclusions, unknown permitted charges and tariff/source version; do not silently substitute the pre-assignment minimum/maximum as the provider's price. If no reliable fare exists, explicitly show **“Provider fare pending clarification”** and available authorised contact controls. Do not block urgent dispatch, calling, patient transport or crew handover for payment or quote comparison.
- **Scheduled standard rate card:** Before agreement, show the **specific** provider/service and its complete reviewed rate-card terms. Record deliberate agreement to the applicable version; provider's distinct final vehicle/crew assignment is still required for `CONFIRMED`. A future tariff revision does not silently alter an already agreed version.
- **Scheduled custom quote:** Each provider submits an independent itemised immutable quote revision with valid amount/inclusions/exclusions, expiry and permitted terms. The requester selects one current revision and agrees; this is **not** confirmed booking. If the provider changes price, route, equipment or material terms, expire the affected consent and require new explicit agreement plus recheck before final commitment. A failed provider confirmation never auto-selects another provider's price.
- **Changes after confirmation:** Correct legitimate route/clinical/actual variable-charge differences using documented tariff/quote terms; disclose reason and old/new components where still possible. Never silently add a new equipment, staffing, waiting or return fee to an already accepted amount. For a scheduled material price/term change before service, request renewed agreement and provider revalidation. During an emergency or after patient onboard, **do not obstruct clinically necessary progress**; flag a pricing dispute/exception for later handling rather than forcing an in-app payment or unilaterally abandoning care.
- **Audit and privacy:** S2 owns approved rate-card/regulatory rule versions; S3 owns the booking-specific displayed disclosure snapshot, committed provider fare/selected quote refs and the source event/outbox; S4 shows only authorised auditable historical pricing evidence (including projection lag), never off-platform payment outcome. Keep unrelated provider prices and unassigned patient/phone data out of push and APIs.
- **Display language:** Always distinguish `INDICATIVE_RANGE`, `INDICATIVE_SINGLE`, `FARE_PENDING`, `PROVIDER_RATE_ESTIMATE`, `PROVIDER_QUOTE`, `AGREED_TERMS`. These are **price presentation classifications, not booking state machine values**. Currency/conditions/amount source must be evident; **no checkout, receipt, paid status, refund, ledger or platform-collected deposit**.

#### Pricing acceptance checks (existing P0 tasks, not new tracker rows)

| Check | Required outcome |
|---|---|
| One provider: base includes 5 km, route 10 km, additional ₹25/km | Distance = 5 km; total = `B + ₹125` before valid nonincluded extras |
| 3 comparable eligible providers A/B/C at ₹1,325/₹1,500/₹1,200 | PUB-14 range `₹1,200–₹1,500`, count 3, indicative/time label; no provider confirmed |
| 1/3 providers uses custom quote or has unknown lawful material charge | No complete pre-assignment range; `FARE_PENDING` and urgent submit still available |
| Unverified/expired provider tariff or uncertain regulatory applicability | Not advertised as approved fare; flagged for Admin/legal review |
| Destination UNKNOWN, route down, capability UNSURE | No invented full fare or assumed BLS; emergency help/submission unaffected |
| Base already includes equipment/crew | No double charge; terms clearly show included service |
| Billable route 10 km vs depot-to-pickup distance 6 km | Do not add depot leg unless specifically disclosed/permitted in that provider tariff |
| Several patients with different needs | One price state per need; no fake combined amount or assumed vehicle count |
| Price preview then different provider assigned or search expanded | Refresh/withdraw indicative preview; show winner's own source/version, not old range as guarantee |
| Selected quote revision superseded, or tariff/required equipment changes | Reject stale agreement; deliberate re-acceptance where needed; never silently update agreed price |
| Regulator caps bundled fare or prohibits extra fees | Validate **total lawful charge** and permitted inclusions, not base alone; reject conflicting tariff/quote |
| Network timeout/duplicate fare preview | No booking or assignment side effect; request submitted only via existing idempotent S3 incident command |
| No payable amount, no internet, or caller needs official help | No payment blocker; native 112/locally applicable 108 available without backend/OTP |


### 10.3 Payment — outside the platform (MVP)

- **App responsibility:** Display the applicable fare estimate, confirmed quote, itemised components and permitted changes. Do not initiate, collect, verify or hold money.
- **Requester/provider responsibility:** They agree directly how to pay **outside the app** (for example, physical cash, direct UPI transfer or bank transfer). No payment button, checkout screen or platform payment link is provided.
- **No payment gateway:** Do not integrate payment-service providers, UPI intent/QR collection, payment webhooks, card storage, wallets, refunds, settlement or financial reconciliation.
- **No in-app payment receipt:** The platform is not evidence that payment was completed. The ambulance provider independently issues any invoice/receipt required by law or agreed with the requester.
- **Emergency:** Access to emergency calling and private request/dispatch must not depend on payment, a deposit or proof of payment.
- **Scheduled transfers:** Any advance, cancellation fee or refund arrangement is negotiated and settled outside the platform. The platform may show disclosed provider terms but cannot deduct, enforce or confirm a payment.
- **Disputes:** An administrator can review the displayed quote and booking history, but cannot verify whether an external transfer occurred or issue a refund through the platform.

**Boundary:** The fare shown in the app is a **price/quotation**, not an in-app payment transaction. Integrated payments and receipts require a future, separately approved PRD change.

### 10.4 Cancellation matrix

| Situation | Requester policy in MVP | Provider/platform action |
|---|---|---|
| Before provider accepts | No fee for emergency; normal cancellation logged | Withdraw pending offers |
| Immediate emergency after vehicle dispatch, before pickup | **No user cancellation fee** | Record reason and actual provider departure; operator bears cost under agreed pilot terms unless separate protection plan exists |
| Scheduled non-emergency before dispatch | Only pre-agreed, legally permitted terms; platform does not collect the fee | Release reservation; any external payment/refund is handled between requester and provider |
| Scheduled non-emergency after dispatch | Disclosed, lawful operator policy if applicable; no in-app collection | Record cancellation and trip stage; any charge is a direct provider/requester matter |
| Provider cancels/fails | No requester penalty | Notify and seek equally capable replacement; external payments/refunds are resolved directly with provider |
| Patient onboard | No unilateral instant app cancellation | Clinically coordinated diversion or safe handover per provider procedures |

**Collection reality:** For immediate emergency cancellation after departure, **MVP charges no requester cancellation fee**. The app has no means to charge, debit or recover a fee. For scheduled bookings, any lawful external cancellation charge is solely between requester and operator. Any future platform-funded provider protection programme requires a separate decision and contract.

---

## 11. Duplicate requests, repeated cancellation, and abuse controls

### 11.1 Duplicate definition

A duplicate is **another active assignment attempt for the same patient and incident**, not simply another booking by the same phone number. One person may legitimately coordinate multiple injured people.

### 11.2 Controls

- **Double-tap/network retries:** Idempotent submission returns the prior request.
- **Same account/device, overlapping active request:** Show existing request before starting another.
- **Same patient and incident:** Warn and avoid second active assignment unless separately justified.
- **Multiple patients at one accident:** Permit separate requests/assignments for each patient.
- **Different accounts requesting same scene:** Conservative detection by approximate location/time/contact and confirmation; **never automatically merge unrelated patients**.
- **External bookings:** Cannot reliably detect a 108 call, direct phone arrangement or another app's booking without formal integration. UI can ask whether assistance is already arranged.
- **Provider overlap:** Database-backed exclusivity prevents one vehicle accepting overlapping trips.

### 11.3 Abuse monitoring

Possible signals: frequent cancellation *after recorded departure*, repeated rapid submissions, improbable/contradictory location patterns, repeated operator no-shows, and fare/quotation disputes. Treat signals as review flags, **not proof of malicious intent**.

- Suggested *pilot-only* review trigger: three post-dispatch cancellations within seven days (subject to analysis and adjustment).
- Capture cancellation reasons: no longer needed, another ambulance arrived, patient transferred, delay, accidental/duplicate booking, other.
- Every private requester is already OTP verified. Admin reviews evidence and considers proportionate **additional** controls on non-emergency private bookings (e.g., re-verification, request limits with appeal, or manual abuse investigation).
- **Never disable official emergency calling, and never deny a legitimate emergency solely because of cancellation history.**
- Do not maintain a hidden punitive clinical risk score or automatically discriminate against shared-phone users.

---

## 12. Notifications and contact policy

> **Call feature scope:** After a confirmed private booking, authorised parties can initiate ordinary carrier calls. For individual bookings, the OTP-verified creator number is normally the pickup coordination contact. For **hospital-assisted bookings, the separately designated duty/pickup contact is primary**; the creator account number remains an identity/fallback contact disclosed only if needed and authorised. Assigned driver/provider/coordinator can tap **Call Pickup Contact** or approved **Call Booking Creator/Backup**, and creator can call the assigned team. No platform callback service, automated call, VoIP or number masking is provided. Government emergency calling remains unconditional.

| Event | Requester | Provider | Admin |
|---|---|---|---|
| Request received by server | In-app acknowledgement; clear not-confirmed state | — | Logged |
| Offer issued | Searching | Push/in-app offer | Logged |
| Offer accepted/assignment committed | Confirmed details + ETA | Assignment details | Logged |
| Offer expired/no provider | Honest failure + emergency contacts | Offer closed | Coverage metric |
| Provider travelling/arrived | Tracking/status | Trip controls | Event history |
| Cancellation/replacement | Immediate status notice | Updated offer/assignment | Exception visibility |
| Destination reached/handover | Completion progress | Handover control | Audit history |
| Hospital duty contact changed | Creator sees active duty contact | Assigned team receives changed contact/call action | Change audit event |
| **Scheduled quotation invitation issued** | Awaiting quotations; no ambulance confirmed | **Each invited organisation:** in-app inbox entry + push attempt to authorised coordinator/owner; one invitation per organisation | Invitation/notification audit |
| **Provider quote submitted/revised** | **New quote available** notification; compare itemised current quotes | Provider sees submitted quote/status; other providers do not see competitor prices | Quote/version audit |
| **Quote selected by requester** | Awaiting chosen provider's final confirmation; not booked | **Chosen provider:** separate urgent-to-action notification to confirm vehicle/crew; other quotes stay pending until commit | Selection audit |
| **Provider unable to confirm / selected quote timeout** | Selection failed; choose another still-valid quote or search again | Chosen provider sees failed/expired action | Exception audit |
| **Booking confirmed after quote selection** | Confirmed ambulance and schedule | Winner receives confirmation; **other invited providers** are notified their pending quotes have closed/not selected | Assignment/closure audit |
| **Quotation invitation/quote expired or no quotes** | Updated accurate quote status; retry/search option | Affected provider inbox marked expired/closed | Quote expiry and coverage metric |
| Fare confirmed/updated | Display quote and its status | Show same recorded quote | Pricing audit only; no payment record |

**For quotation invitations, every selected eligible provider organisation gets its own persisted invitation and notification event.** The provider-app inbox is authoritative for pending requests; push is a best-effort alert sent to on-duty coordinator(s) where configured or owner/solo operator otherwise, deduplicated per organisation/invitation. Never send patient-identifying details or requester phone number in an unassigned quote invitation. Notification delivery failure remains visible in audit and is retried when safe, but does not create a quote/assignment. Push notification receipt is **not** the source of truth. Apps must refresh booking state from server on resume/reconnect. Provider acceptance must occur through an authenticated, authorised action. **MVP has no platform-managed callback-request service, automated dialling, or in-app VoIP.** For confirmed active bookings, provide role-appropriate **two-way tap-to-call** actions through the native device dialler: the requester can call the assigned driver or provider/coordinator, and those assigned participants can call the **designated pickup contact** (for hospital bookings) or OTP-verified requester number (ordinary bookings), with approved fallbacks after notice. Calls are initiated by people; no call is guaranteed. Reconcile duty-contact changes and remove in-app contact access when the assignment or active booking ends.

---

## 13. Tracking and information-sharing rules

| Audience | Default access |
|---|---|
| Requester | Assigned vehicle status, latest usable ETA/location, and tap-to-call to assigned driver and provider/coordinator when their approved contact numbers are available during a confirmed active booking |
| Verified assigned provider/driver/coordinator | Pickup/destination and minimum necessary trip data; a **designated duty/pickup number** for hospital bookings (or OTP-verified creator number for ordinary bookings), plus approved fallback contacts, for manually initiated calls during confirmed active assignment only |
| Admin | Operational events and location strictly for legitimate support/compliance roles |
| Family member | Future P1 time-bound shared view, explicitly granted |
| Referring hospital | No automatic organisation-wide access merely because its name is entered; verified, separately authorised members may access assigned hospital transfer information only where that permission is enabled (P1 except onboarded pilot partners) |
| Receiving hospital | Future P1 authorised ETA/arrival and handover information; no automatic access from mere hospital name |
| Unrelated users | No patient or vehicle-trip private data |

Provider location freshness must be displayed; when stale, show **Last updated at ...** instead of a confident live ETA. Location sharing must end or narrow at the completion of the necessary purpose. Do not expose the exact live position of every unassigned ambulance publicly without an operational/privacy risk assessment; approximate availability in map discovery is preferable.

---

## 14. UI/UX inventory

### 14.1 Public app — required screens

1. Splash/onboarding with region/language choice and immediate emergency calling access.
2. Signed-out home: two main buttons, **Government Ambulance / Emergency Help** and **Private Ambulance**.
3. Government services: native dialler buttons for **108 (Tamil Nadu)**, **112 (national emergency)** and any other locally supported eligible government ambulance service, such as **102** where applicable; no login/OTP/booking confirmation is required.
4. Private sign-in gate: mobile-number input, send OTP, OTP verification, retry/error/expiry states and redirect to private discovery once authenticated; emergency calling is continuously accessible.
5. Private booking type: accident, home emergency, hospital transfer, non-emergency scheduled transport.
6. Pickup location: GPS/map pin/address/landmark; location-permission fallback.
7. Patient/incident basics: count of patients (editable number plus −/+), minimal situation description and privacy notice for the **OTP-verified booking person's mobile number** shared only with the assigned provider team while the confirmed booking is active; optional separate on-site contact. For urgent road accidents, incident, guided medical requirements and known/unknown destination can share one progressive page after confirmed pickup.
8. Medical requirements: clinician-prescribed type or **I'm not sure** with safe guidance. The fields may be inline on the shared accident capture page, but their clinical source and per-patient meaning remain explicit.
9. Booking-for selection: **Myself / Family / Someone else** or **On behalf of a hospital** (both require mobile OTP for private booking).
10. Hospital-assisted screens: hospital directory search or manual hospital entry with verification label; ward/gate and contact-person/department; required primary duty/pickup contact; optional backup and separate creator phone identity.
11. Hospital transfer details, clinician-prescribed capability, destination and **self-attested** receiving-hospital acceptance status (Confirmed/Pending/Unknown); booking creator may update duty contact during active trip with change confirmation.
12. Suitable provider list/map with verified availability, capability and price disclosure.
13. Fare estimate/custom quote details (where applicable).
14. Request in progress: searching, pending offers, cancel/withdraw request.
15. Booking confirmed: provider, ETA and tracking, **Call Driver / Call Provider or Coordinator**, current duty contact (hospital mode), and creator-authorised duty-contact edit.
16. Booking exception: provider cancelled, replacement search, no provider, unreachable duty contact, connectivity uncertainty, OTP/session failure.
17. Trip tracking and progress milestones, with separate arrival and crew-attested handover.
18. Fare/quote review and direct-payment notice; review/report concern.
19. Booking history and account/session management.

### 14.2 Provider app — required screens

1. Business onboarding and document submission.
2. Fleet and ambulance details.
3. Crew/equipment/availability readiness.
4. Rate-card setup and operating coverage.
5. Incoming offer: details, eligibility, accept/reject, expiry; for fleets, coordinator vehicle/crew selection and readiness check.
6. Active assignment, **Call Pickup Contact** (hospital duty desk/on-duty person where applicable), separately authorised **Call Booking Creator/Backup**, and safe contact/navigation handoff (no driver interaction while moving). Show contact change alerts; do not require driver interaction while moving.
7. Trip milestones, pickup/destination/handover.
8. Cancellation/incident reporting.
9. Fare/quotation view and trip history; payment settlement remains outside the app.
10. Owner fleet/staff/coordinator management and delegation (coordinator account optional).
11. Coordinator fleet overview, incoming offers, ambulance/crew assignment and active trip monitoring (when authorised).

**Scheduled quotation UI (public and provider apps, P0):** The public app shows **Awaiting quotations**, a list of independent current provider quotes with fare/itemisation/capability/terms/expiry, a clear **Select quotation** action, and **Awaiting selected provider confirmation** as separate statuses. The provider app has an actionable **New quotation requests inbox**, a new-request push notification, an itemised quote composer with expiry/decline controls, a distinct **Confirm vehicle and crew** action after being selected, and close/expired/not-selected status. Quote notifications must not expose unassigned requester contact numbers.

### 14.3 Admin web — required screens

1. Secure sign-in with MFA and authorised roles.
2. Provider verification queue and document review.
3. Fleet/crew/capability validity overview.
4. Service-region and dynamic matching console: provider-declared pickup coverage, operating hours, category/capability, travel-time eligibility and controlled search expansion; no single city/rural-wide 15 km/30 km default.
5. Booking/offers/assignments overview with failure states.
6. Complaints, cancellations, abuse investigation.
7. Tariff/quote review and pricing-related disputes; no payment reconciliation.
8. Audit and security events.
9. Operational dashboard with coverage, readiness and request success metrics.
11. **Live Operations:** active booking/offer/quotation/assignment status, current exception queues, provider/vehicle readiness and GPS freshness with honest stale/unknown labels; drill into booking detail.
12. **Booking Event Timeline:** ordered backend-committed events with actor, UTC time, before/after status, provider response and notification attempt/outcome distinctions; filters by booking, user, provider, vehicle, event type, outcome and time.
13. **Admin Access Audit:** role-scoped view of sensitive-data access, admin verification/suspension/configuration actions, and investigation history. Do not display OTP codes, raw phone-call content or externally settled payment proof as if verified.
10. Hospital directory/verification review and ability to approve selected pilot hospital contacts; any organisation/staff privileges require separate verified approval.

### 14.4 Accessibility and localisation

- English and Tamil for pilot critical journeys; prepare for other Indian languages.
- Large SOS control and readable emergency status labels.
- Low-bandwidth layouts, manual address entry, minimal required typing, screen-reader labels and clear contrast.
- Never communicate important status solely by colour.
- Do not overuse confirmation dialogs on time-critical emergency-call access.

---

## 15. Permissions and trust boundaries

- **Phone privacy:** Before booking, show the contact(s) that will be shared with the assigned ambulance team. Ordinary bookings normally share the creator's OTP-verified number; hospital-assisted bookings share the **designated duty/pickup contact** as primary and the creator/backup number only as authorised fallbacks. Only assigned driver/authorised provider owner/coordinator can access such details for the confirmed active assignment. Self-entered hospital duty numbers are not OTP-verified by our app. Provider numbers should be registered/verified business or duty numbers where possible. No public directory of patient/requester numbers. Calls use carrier networks; masking/recording are not included. In-app access can be revoked, but a number already called/seen or saved in carrier call logs cannot be erased.
- Government emergency-call access is available while signed out and must not depend on account or server login availability. **No guest session may create a private booking.**
- Public private booking and booking history require a valid **OTP-verified mobile identity session**. An authenticated account accesses only its own authorised requests, not other patients by inferred phone number. A guessable booking ID alone must **not** grant access.
- OTP-authenticated hospital-mode creators can access **their own** booking, not other hospital bookings. Hospital-wide access, verified staff badges and formal shift transfer require separately approved organisation membership (P1 unless included for a pilot partner); patient details remain need-to-know.
- Driver accesses only assigned jobs; owner manages their verified organisation. An authorised coordinator accesses only delegated operations for that same provider organisation, not unrelated hospital or provider records.
- Admin access is least-privilege; privileged actions are audited and protected with MFA.
- Provider cannot modify clinical requirements after acceptance without a controlled change and requester/clinical coordination.
- The system never discloses sensitive patient records to an unrelated provider just because an offer was broadcast; offers carry only minimum necessary pre-acceptance details.
- Account sharing, forged hospital credentials and unverified vehicles are disallowed.

---

## 16. Conceptual data model (not physical database design)

| Entity | Key conceptual fields |
|---|---|
| `User` | ID, verified contact(s), account state, language |
| `MobileAuthChallenge` / `AuthSession` | Phone number, OTP challenge ID, expiry, attempt/rate limits, verified timestamp, token/session expiry and revocation (never store plaintext OTP) |
| `Organization` | Provider/hospital type, legal and contact verification |
| `OrganizationMember` | User, organization, role (owner/coordinator/driver/approved hospital staff), separately verified affiliation, delegated permissions and revocation status; **not** created/approved merely by user selection |
| `HospitalDirectoryEntry` | Hospital name/address, verified/unverified directory identity status, source, approver/timestamp, standard contact if approved |
| `HospitalStaffMembership` (P1) | Hospital, OTP-authenticated user, authorisation status, role, approving actor, expiry/revocation |
| `HospitalDutyContact` | Hospital reference, department, number, source/verification status, optional approved hospital default (P1) |
| `BookingContact` | Booking, kind (creator/duty primary/backup), contact number, source and consent/notice status, active assignment access scope |
| `BookingContactHistory` | Booking, old/new duty contact reference, actor, reason, timestamp, relevant provider notification state; no automatic booking ownership transfer |
| `QuotationInvitation` | Booking, invitation round, distinct provider organisation, response deadline, recipient role, status; one invitation per provider organisation per round |
| `ProviderQuotation` | Booking, provider organisation, itemised permitted charges, relevant vehicle capability, scheduled pickup, terms, expiry, status, quote version and revision history |
| `QuotationSelection` | Booking, selected quote/version, requester consent/time, provider final-confirmation deadline and result; one active selection at a time |
| `NotificationEvent` | Type, booking/invitation/quote reference, intended authorised recipient, deduplication key, inbox record, push attempt/outcome and timestamps; delivery not equal to acceptance |
| `ReceivingHospitalConfirmation` | Booking, destination, status (confirmed/pending/unknown), attesting user, method, time, reference, evidence/verification distinction |
| `Ambulance` | Vehicle ID, registration, category, status, operator, service area |
| `AmbulanceCapability` | Equipment, certification/verification, readiness and expiry |
| `CrewMember` / `CrewAssignment` | Qualified staff identity/role and active assignment |
| `AvailabilityEvent` | Availability status, readiness, actor, time |
| `VehicleLocation` | Geo point, precision, timestamp, source, expiry/retention |
| `PatientTransportNeed` | Per-patient need, incident reference, requirements, minimal patient data |
| `Booking` | Authenticated creator, patient/incident need, pickup hospital reference if selected, destination, booking mode, service type, state, timestamps, primary/backup contact references |
| `ProviderOffer` | Booking, provider organisation, optionally nominated vehicle, expiry, authorised responder, response, request metadata |
| `VehicleAssignment` | Booking/need, provider organisation, nominated vehicle/crew, readiness attestation reference, authorised coordinator/owner, commitment and state |
| `TripEvent` | Status/milestone, time, actor, location/evidence, receiving department/contact and crew attestation where appropriate; GPS arrival is separate from handover |
| `RateCard` / `RateCardVersion` | Applicable tariff, jurisdiction, base/distance/allowable extras |
| `Quote` | Itemisation, source, expiry, agreed version |
| `ExternalPaymentNotice` (optional static copy, not a transaction record) | Inform users that payment is arranged directly with the ambulance provider; no transfer/status/receipt is stored |
| `Cancellation` / `IncidentReport` | Actor, reason, stage, evidence, outcome |
| `ConsentGrant` / `AccessShare` | Purpose, authorised party, scope, validity, revocation |
| `AuditEvent` | Event ID, UTC timestamp, actor/role or trusted system actor, action, target, booking/incident/correlation reference, prior/new state references, result/reason and retention/classification; append-only/tamper-evident |
| `AdminAccessAudit` | Admin identity, role/purpose, sensitive object accessed or changed, server time, result; access-controlled and retention-bound |
| `RiskReview` | Signals, review outcome, appeal, controlled interventions |
| `ServiceArea` | Provider-declared geographic pickup/service coverage, operating hours, applicable vehicle category and active status; separately store pilot-region configuration |

**Modelling principle:** Separate request, offers and assignments; separate patient/incident, booking creator, pickup/duty contact and hospital organisation. Each booking snapshots its active contacts; changing a hospital directory default must **not** silently alter ongoing bookings. Separate receiving-hospital self-attestation from platform-verified acceptance. Avoid unnecessary clinical information in push payloads and analytics.

---

## 17. Non-functional requirements

The following are **proposed engineering targets for pilot planning**, not public emergency response guarantees.

| Area | Initial target / rule |
|---|---|
| Availability | Target 99.9% monthly availability for core booking API during defined pilot operating hours; publish no emergency-response SLA until demonstrated |
| Latency | Aim for p95 server processing below 2 seconds for ordinary API calls, excluding external maps/network delays |
| Offer handling | Configurable expiry; controlled retries; no duplicate assignment under concurrency |
| Tracking | Active-trip updates target approximately 10–30 seconds when connectivity and device permissions permit; clearly label stale information |
| Safety | Official emergency call remains reachable even when backend unavailable; never claim a request is delivered without acknowledgement |
| Resilience | Idempotent APIs, event log, retry policy, dead-letter handling, outage messaging and tested recovery |
| Security | TLS, encryption at rest, MFA for privileged roles, RBAC, secrets management, vulnerability testing |
| Privacy | Data minimisation, consent/other valid legal basis, access logs, scoped sharing, retention/deletion policy after legal review |
| Accessibility | Screen reader, large touch targets, readable status, low-bandwidth mode |
| Internationalisation | Locale-aware phone numbers, addresses, currency, language support and time zones |
| Observability | Booking funnel, matching failures, provider response, stale GPS, fare disputes, safety incidents |
| Scalability | Pilot-first architecture with separately scalable location ingestion and booking/offer processing |
| Auditability | Financial and safety-critical changes retain actor/time/history in tamper-evident or immutable logging approach |

### 17.1 Security and privacy baseline

- Threat-model forged offers, booking spam, stolen auth sessions, location stalking, API replay, malicious provider records and fake completion.
- Protect location and health-adjacent data at rest/in transit; limit retention and third-party sharing.
- Do not collect or store card details, UPI credentials, banking data or payment confirmations; no in-app payment integration exists in MVP.
- Establish user privacy notices, consent/permission experiences, withdrawal and data-rights mechanisms appropriate to the legal basis.
- Confirm the **applicability and phased commencement** of India's DPDP Act/Rules and relevant healthcare/ambulance regulations with counsel before production launch.
- Define incident response, breach handling, backups, restore tests, production access controls, and vendor agreements.

---

## 18. External integrations and dependencies

| Dependency | Why required | MVP strategy |
|---|---|---|
| Maps/geocoding/routing | Pickup, provider proximity, ETA, routes | Provider to be selected with transparent cost controls |
| Phone/SMS/OTP | **Mandatory mobile-number OTP sign-in for private booking**, verified contact, notifications | Choose reputable SMS/OTP provider; handle delivery failures/rate limits; government emergency calling uses native dialler without OTP |
| Push notifications | New provider offers and booking changes | Complement, not replace server polling/state reconciliation |
| Background location | Active-trip tracking | Only with permissions and platform policy compliance |
| Provider verification process | Vehicles, equipment, staff, permits | Manual review supported by admin tools initially |
| Emergency services | Official fallback | Dialler/link only; **no government dispatch integration assumed** |
| Hospital availability/acceptance | Safe transfers | Manual authorised verification and attestation; no speculative bed feed |

**Technology decisions remain for SDA.** The user's existing Angular/Ionic and ASP.NET Core expertise may be a good implementation fit, but the PRD does not prematurely lock a vendor or stack.

---

## 19. Release strategy and go-live gates

### 19.1 Discovery and operational validation (before build commitments)

- Interview small hospitals, independent providers, ambulance crew, families and emergency-care practitioners.
- Map actual transport demand, average trip lengths, common capabilities, existing emergency options and service gaps.
- Identify one pilot region with enough providers, including verified BLS/ALS as relevant.
- Validate that providers accept a **no emergency cancellation fee** policy and explicit acceptance flow.
- Confirm pricing, licensing/permits, crew/equipment requirements, liability, insurance, patient-transfer agreements and the outside-platform payment responsibility with qualified local advisers.

### 19.2 Product/technical delivery sequence

1. Sign off PRD and open-decision owners.
2. Map detailed state transitions and failure/recovery sequences.
3. Wireframe and test critical public/provider journeys.
4. Produce system design (SDA), database schema and API contracts.
5. Build verification, booking engine, provider offers/assignment, status/tracking and admin controls.
6. Run simulated dispatch, connectivity, fare-display, cancellation and concurrency testing.
7. Train/contract providers on readiness, acceptance and patient-handling responsibilities.
8. Launch a **controlled pilot**, monitor failures and adjust operational rules before public expansion.

### 19.3 No-go conditions

Do **not** launch live private emergency booking in a pilot service area if any of the following is unresolved:

- No reliable, verified provider supply for the advertised service/time/category.
- Unclear legal or contractual responsibility for clinical transport and emergency response.
- Operators cannot consistently accept/decline and update status, including via optional coordinators where an organisation uses them.
- App confirms bookings without atomic provider acceptance.
- Medical-capability claims cannot be verified.
- No tested way to surface booking failure and official emergency-call fallback.
- Material security/privacy gaps or unclear pricing/tariff compliance.
- No owner for urgent safety incidents and provider misconduct escalation (even without a medical dispatch team).

---

## 20. Metrics and pilot success criteria

Define these measurements with event instrumentation before inviting live users:

| Metric | Definition |
|---|---|
| Request-to-confirmation rate | Confirmed private assignments / eligible submitted requests |
| Time to first valid offer | Submission to eligible offer delivery |
| Time to confirmed provider | Submission to server-committed provider assignment |
| Provider offer response rate | Responded offers / successfully delivered offers |
| Actual pickup ETA error | Actual pickup time minus shown estimate |
| Arrival completion rate | Confirmed trips that reached pickup |
| Patient handover completion rate | Patient-onboard trips with recorded handover |
| Post-dispatch cancellation rate | User/provider cancellations after recorded departure / dispatched bookings |
| Unfulfilled reason mix | No eligible supply, timeout, tech issue, provider cancellation, user withdrawal |
| Double-assignment incidents | Count; target **zero** in tested pilot |
| Stale tracking exposure | Share of displayed “live” states beyond permitted freshness window |
| Complaint / safety incident rate | Per completed trip with severity categories |
| Fare display correctness | Displayed quote matches provider-confirmed rate basis, permitted components and accepted version |
| Geographic/category coverage | Hours and areas with genuinely eligible, available supply |

**Pilot acceptance targets:** Zero known double-assignments, zero false booking confirmations, reliable emergency-call fallback, and documented closure of all critical safety issues. Numerical confirmation/arrival targets are to be set **after** baseline field testing, not invented in the PRD.

---

## 21. Acceptance criteria / test scenarios

### AC-01: Emergency calling without login

**Given** a first-time signed-out user without an account or verified mobile number, **when** they open **Government Ambulance / Emergency Help**, **then** they can tap an applicable official phone number such as 108 or 112 and open the native dialler without registration, OTP, AI assessment, payment or a callback request.

### AC-01A: Two-way calls after confirmation; no platform callback service

**Given** a confirmed private ambulance booking with valid participant contact numbers, **when** the requester selects **Call Driver** or **Call Provider/Coordinator**, or the assigned driver/provider/coordinator selects **Call Booking Person**, **then** the device's native dialler opens with the appropriate number. The app does not itself place the call, promise that the recipient answers, schedule a callback, or provide in-app VoIP.

### AC-01B: Contact sharing and revocation

**Given** an active confirmed private booking, **when** an operator is not assigned to it, **then** that operator cannot access the booking person's verified account mobile number. **When** the assignment is cancelled, replaced, or the booking ends, **then** in-app call controls and contact visibility are removed for the former provider team. Government emergency calling remains accessible regardless of account status.

### AC-01C: Mobile OTP is mandatory for private booking

**Given** an unauthenticated user, **when** they tap **Private Ambulance**, **then** the app asks for a mobile number and OTP verification before allowing private discovery/request submission. A valid existing OTP-authenticated session opens private booking directly. A wrong, expired, undelivered or rate-limited OTP cannot create a private booking and must not hide official emergency-call options.

### AC-01D: Signed-out home separates government and private services

**Given** a first-time signed-out user, **when** they open the app, **then** they see the two main actions **Government Ambulance / Emergency Help** and **Private Ambulance**. Government calls launch the native dialler and do not create or imply a government ambulance booking in the platform.

### AC-02: No false confirmation

**Given** offers have been sent but none accepted, **when** the requester views status, **then** it says Searching/Awaiting response, never Ambulance confirmed.

### AC-03: Accepting an eligible offer

**Given** a vehicle with valid crew, equipment, coverage and no assignment conflict, **when** an authorised provider accepts and the transaction commits, **then** exactly one assignment is created and the user sees confirmation.

### AC-04: Two simultaneous acceptances

**Given** two operators accept at nearly the same time, **when** the backend processes them, **then** at most one valid assignment commits for the same need; the loser is informed not to dispatch.

### AC-05: Duplicate submit

**Given** a network retry repeats a request with the same idempotency key, **when** the server receives it again, **then** the original booking is returned and no second booking is created.

### AC-06: Multiple patients

**Given** one witness reports three distinct patients, **when** multiple vehicles are necessary, **then** separate patient transport needs may be created without treating them as duplicate abuse.

### AC-06A: One-page accident capture and editable patient count

**Given** an OTP-authenticated accident requester has confirmed the pickup point, **when** they enter patient/incident details, **then** one progressive page supports situation, patient count, medical-needs source and known/unknown destination without redundant screen transitions. The patient count accepts numeric keyboard entry and −/+ adjustment, rejects blank, zero, negative and noninteger values at validation, and does not auto-classify extra patients.

### AC-06B: Pickup-based hospital suggestions

**Given** the confirmed pickup differs from the phone's present position, **when** the requester opens nearby hospitals, **then** results are based on the **confirmed pickup**, and results refresh when that pickup changes. An actual route distance is shown only with legitimate routing evidence; no fictitious hospital list, medical-suitability claim or receiving-hospital acceptance. When lookup fails, manual entry and emergency unknown-destination path remain possible.

### AC-07: Medical capability matching

**Given** a clinician has specified ALS, **when** only a BLS ambulance is closer, **then** BLS is not silently assigned as an equivalent substitute.

### AC-08: Provider cancellation before pickup

**Given** an accepted provider cancels, **when** cancellation is committed, **then** requester is notified and system seeks an equally suitable provider; no false “on the way” status persists.

### AC-09: Emergency cancellation after departure

**Given** an immediate emergency booking is cancelled after the provider departs, **then** no requester cancellation fee is charged in MVP; departure/cancellation events and reason are recorded.

### AC-10: Scheduled booking price disclosure

**Given** a scheduled booking has a quoted fare or an externally negotiated advance/cancellation condition, **when** the requester reviews the booking, **then** the fare and any operator-disclosed terms are shown clearly; the platform does not collect a deposit or deduct a fee.

### AC-11: Fare display without a payment gateway

**Given** a requester sees an estimate or provider-confirmed fare, **when** they open the booking details, **then** the quote and its status are shown but no payment initiation, payment-status, receipt, refund or settlement control exists. The requester pays the provider separately, outside the platform.

### AC-12: No provider

**Given** no eligible provider can be confirmed, **when** search expires, **then** the screen states no private ambulance confirmed and provides official emergency contacts.

### AC-13: Connectivity failure

**Given** mobile data fails before server acknowledgement, **when** the user returns to the app, **then** the UI does not claim the request was delivered, and any retry is idempotent.

### AC-14: GPS stale

**Given** provider location is older than the allowed threshold, **when** requester opens tracking, **then** the location is marked stale and no unjustified live ETA is displayed.

### AC-15: Arrived is not handover

**Given** GPS indicates destination arrival, **when** handover has not been confirmed, **then** booking remains in a non-completed handover-pending state.

### AC-16: Suspected repeat cancellations

**Given** multiple post-dispatch cancellations, **when** the review threshold is met, **then** an admin review flag is created; official emergency calling remains accessible.

### AC-17: Hospital-mode booking without verified staff privileges

**Given** an OTP-authenticated user selects an unverified/manual hospital in hospital-assisted mode, **when** they create their own private ambulance booking, **then** it is allowed with required duty contact and normal provider acceptance; they do **not** acquire a verified-staff badge, cross-booking access, or hospital administrative privileges.

### AC-18: Provider is on another job

**Given** an ambulance has an active overlapping assignment, **when** a second provider offer arrives, **then** the system rejects invalid acceptance and does not double-book the ambulance.

### AC-19: Patient onboard cancellation

**Given** a patient is onboard, **when** the requester tries to cancel, **then** unilateral instant cancellation is unavailable and a safe clinical coordination process is indicated.

### AC-20: Sensitive shared link expires

**Given** an authorised tracking share has expired or been revoked, **when** someone reopens it, **then** location and patient data are inaccessible.

### AC-21: Fleet coordinator assigns one of several ambulances

**Given** a verified provider organisation with ten ambulances and an authorised coordinator, **when** the coordinator receives an offer, **then** they can see only their organisation's eligible vehicles, nominate one matching the request and submit acceptance; booking is confirmed only after crew readiness validation and the atomic reservation commit.

### AC-22: Solo provider without coordinator

**Given** an owner with one verified ambulance and no coordinator account, **when** they receive an offer, **then** they can accept and manage the trip directly without being required to create a coordinator.

### AC-23: Coordinator permissions and revocation

**Given** a coordinator from Provider A, **when** they attempt to access Provider B's vehicles or change price policy without delegation, **then** the server denies the action and logs it. When the owner revokes the coordinator, subsequent operations are denied.

### AC-24: Readiness required before coordinator dispatch confirmation

**Given** a coordinator has selected an ambulance but the assigned driver/crew readiness cannot be confirmed, **when** the offer remains unresolved or expires, **then** the requester is **not** told that an ambulance is on its way, and the system can search other eligible offers. The app must not require an unsafe interaction while driving.

### AC-25: Different creator and duty contact

**Given** a hospital staff member logged in with their personal OTP-verified mobile, **when** they supply a different reachable duty-desk landline as the primary pickup contact, **then** the creator remains the authenticated owner, the duty number is stored separately and shown as the primary call action to the assigned crew only after confirmation.

### AC-26: Hospital identity is not staff identity

**Given** a verified hospital directory entry, **when** a random OTP-authenticated user selects it, **then** they can use it as pickup but cannot claim verified hospital employment or access the hospital's other bookings without approved staff membership.

### AC-27: Hospital missing from directory

**Given** an OTP-authenticated creator cannot find their hospital, **when** they add a manual name, address and pickup pin, **then** they can continue a standard hospital-assisted booking, the hospital is marked unverified, and no hospital-wide privileges are granted.

### AC-28: Creator updates duty contact during active booking

**Given** an active confirmed hospital-assisted booking, **when** its authenticated creator changes the duty number for a shift change, **then** the booking and assigned ambulance remain unchanged, old/new contact and actor/time are audited, assigned participants are notified, and call controls use the new number.

### AC-29: Unauthorised takeover denied

**Given** an unrelated user knows the booking ID or selected hospital name, **when** they attempt to edit duty contacts, transfer responsibility or view patient details, **then** the server denies the action and audits the attempt. Formal replacement staff assignment is P1 and requires separately authorised hospital membership.

### AC-30: Provider contacts appropriate hospital number

**Given** a confirmed hospital-assisted trip with duty contact, optional backup and booking creator, **when** the assigned driver/coordinator opens the trip, **then** **Call Pickup Contact** targets the active duty number, with separately labelled permitted fallback options; no unassigned provider sees these numbers.

### AC-31: Receiving hospital confirmation is an attestation

**Given** the creator marks receiving-hospital acceptance **Confirmed** based on a phone conversation, **when** the booking is displayed, **then** the record identifies this as user/staff attestation with time/contact/reference where supplied, not as independently verified bed or hospital acceptance.

### AC-32: Handover is separate from hospital arrival

**Given** hospital GPS/geofence arrival or driver-reported destination arrival, **when** no crew handover attestation is recorded, **then** the trip remains awaiting handover and does not automatically become completed.

### AC-33: Duty contact not reachable

**Given** the assigned provider cannot reach the primary duty number, **when** a contact issue is reported, **then** authorised fallback options and request status are shown; the app neither invents a successful call nor silently terminates a medically urgent request.

### AC-34: Hospital verification and shift delegation (P1)

**Given** a hospital has been separately verified and staff accounts approved, **when** an authorised user transfers booking responsibility to an approved replacement staff account, **then** the server verifies both permissions and records the transfer. Without the P1 facility enabled, no self-service staff takeover is provided.

### AC-35: Every invited provider is notified of scheduled quotation request

**Given** five distinct eligible provider organisations are invited to quote for one scheduled booking, **when** the quotation round is opened, **then** five provider-organisation-specific invitation records and actionable provider-app inbox entries exist, each with a push notification attempt to its authorised coordinator or owner. The original booking remains **one** patient booking; one company with multiple ambulances receives only one organisation invitation for that round.

### AC-36: Independent quotes and requester notices

**Given** three invited providers submit itemised, still-valid custom quotes, **when** the responses arrive, **then** each quote is stored under its own provider and version; the requester gets a new-quote notification and can compare all three; no provider automatically wins by replying first, and other providers do not see their competitors' quoted prices.

### AC-37: Selected quotation triggers final-confirmation notification, not automatic booking

**Given** a requester selects one valid scheduled quote, **when** selection commits, **then** the selected provider/coordinator receives a separate final-confirmation request notification, and the requester sees **Awaiting provider confirmation**, **not** Ambulance confirmed. Only a suitable vehicle/crew readiness check and atomic reservation can confirm the booking.

### AC-38: Close competitors only after successful assignment

**Given** several active provider quotes and one user-selected quote, **when** the selected provider successfully confirms vehicle and crew, **then** the booking becomes confirmed, other pending quote opportunities close, and the affected providers receive not-selected/closed status notifications. If the selected provider declines, times out or fails readiness, **then** other still-valid quotes remain selectable after rechecking availability.

### AC-39: Notification delivery failure and offline provider

**Given** an invited provider's phone is offline or push delivery fails, **when** the provider later opens the app, **then** the original invitation appears in the inbox if still valid; no duplicate invitation or booking is created by retries; an expired request is not actionable. Notification attempt/delivery state does not imply that the provider quoted or accepted.

### AC-40: Quotation privacy and expiry

**Given** an unassigned provider receives an invitation, **when** the notification is viewed, **then** only necessary non-identifying trip details are visible, not the requester's phone number or sensitive patient identifiers. **When** a quote expires, **then** the requester cannot select it and is shown its expired status.

### AC-41: Rural provider beyond illustrative search distances

**Given** a rural pickup has no eligible ambulance within 30 km but a verified, medically suitable and ready provider 55 km away that explicitly covers the pickup area and has a feasible road ETA, **when** discovery runs, **then** the farther provider may appear and receive an appropriate offer. The request does not report “no ambulance” solely because a uniform 30 km cutoff was crossed. Distance and ETA in this test are hypothetical.

### AC-42: Road travel time takes priority over straight-line distance

**Given** two medically suitable available ambulances, one geographically closer but slower by road and another farther but with a shorter validated pickup ETA, **when** results are ranked, **then** road ETA, capability, confirmed readiness and provider coverage govern ordering; the app does not simply sort by aerial distance.

### AC-43: Outside provider coverage and no feasible response

**Given** an ambulance lies near a requester geographically but does not serve their pickup area or cannot reasonably reach it within configured operational limits, **when** discovery runs, **then** the ambulance is not treated as an eligible accepting provider. If no suitable provider confirms, show an honest “No suitable private ambulance confirmed” state and official emergency-call options.

### AC-44: Admin monitors an active request and its timeline

**Given** a private request is accepted by the server and offers are issued, **when** an authorised admin opens Live Operations and the booking detail, **then** the current server-authoritative state and separate time-stamped request/offer/assignment events are visible; provider offer acceptance is not displayed as a vehicle assignment until readiness and atomic confirmation commit.

### AC-45: Admin differentiates notification delivery from action

**Given** a provider quotation invitation has a push attempt but no verified delivery or response, **when** the admin inspects it, **then** the view distinguishes push attempt, persisted provider inbox item, any verified delivery/read acknowledgement and actual provider quote/decline; none is silently marked accepted.

### AC-46: Admin GPS freshness and access scope

**Given** an active trip's GPS stops updating, **when** the admin opens tracking, **then** the view labels last known position and update age instead of presenting it as precise live location. An admin without operational access cannot view the active trip's sensitive location/contacts, and privileged access is audited.

### AC-47: Calls and off-platform payments are not falsely tracked

**Given** a user taps **Call Driver** or settles fare by direct cash/UPI, **when** the admin opens the booking timeline, **then** the system may show an instrumented dialler-launch attempt but never claims a call connected, duration/content known, or that off-platform payment was verified/received.

### AC-48: Admin actions and private data access are auditable

**Given** an authorised admin suspends a vehicle, changes a search configuration or accesses restricted booking details, **when** the action succeeds, **then** its server event records actor, role, time, affected resource and result; unauthorised requests are denied and security-relevant attempts are logged without exposing secrets.

---

## 22. Key risks and mitigations

| Risk | Impact | Mitigation / go-live owner |
|---|---|---|
| Insufficient suitable ambulance supply | User falsely expects help | Restrict advertised coverage, verify active readiness, honest no-provider UX; operations owner |
| No platform medical dispatch | Inadequate triage/escalation | No clinical assistance claims; direct emergency calling; clinician-specified transfer needs; safety lead |
| Provider accepts then fails to arrive | Patient delay | Reliability monitoring, clear status, replacement logic, incident procedures; operator management |
| Provider equipment misrepresented | Unsafe matching | Document/physical verification process, expiry tracking, complaints; verification owner |
| Duplicate active assignment | Wasted resources, conflicting response | Server idempotency + transactional assignment; engineering owner |
| Cash cancellation costs | Operator dissatisfaction | Disclosed no-fee immediate-emergency MVP policy, validate partner agreement; commercial owner |
| Hidden or unlawful pricing | Harm and disputes | Legal tariff review, versioned itemisation and operator agreement; commercial/legal owner |
| Poor connectivity | No dispatch or inaccurate GPS | Native emergency calling, explicit unconfirmed state, stale tracking; engineering owner |
| Patient/location privacy breach | Safety/legal harm | RBAC, scoped access, encryption, retention and security audit; privacy/security owner |
| Receiving hospital unavailable | Unsafe or delayed transfer | Staff-reported acceptance status with responsible clinician coordination; no fabricated bed claims or unverified acceptance; clinical/provider owner |
| Hospital duty contact becomes unreachable or changes | Driver cannot locate patient or coordinate pickup | Separate creator and duty contacts; editable primary duty number with audit, assignment-scoped disclosure and optional backup; product/operations owner |
| Fake hospital staff claims | Unauthorised patient/booking access | Separate organisation and staff verification, deny hospital-wide access based on directory selection; security owner |
| Misleading use of AI | Unsafe medical advice | AI not in MVP; clinical sign-off for any later deployment; safety lead |

---

## 23. Decisions register

### 23.1 Agreed and locked for v1.0 baseline

| Decision | Outcome |
|---|---|
| Public registration | **Government emergency calling without login or OTP; private ambulance discovery/booking only after mandatory mobile-number OTP sign-in.** Verified login number is the primary contact shared with the assigned provider team after notice and confirmation; no platform-arranged callback service. |
| Booking-related phone calls | **P0:** requester ↔ assigned driver/provider/coordinator, manually via native dialler during confirmed active booking; assignment-scoped contact sharing only |
| Discovery | Map + list + automatic suitable matching |
| Emergency UX | Immediate official calling + private request only where operational |
| Private assignment | Authorised provider must explicitly accept |
| Availability | Manual + server-governed state, crew/equipment readiness, GPS freshness |
| Medical inputs | User description and clinician-prescribed requirements, no AI diagnosis |
| In-house trained dispatch | **Not available in MVP** |
| Pricing | Provider-declared, platform-reviewed and legally scope-checked rate-card versions; full provider-specific itemised calculation and conditional PUB-14 indicative eligible-pool display (or honest pending), per §10.2A; scheduled provider quotes where applicable |
| Scheduled quotation marketplace | **P0:** one booking can invite multiple eligible providers; **each invited provider gets a new quote-request notification/inbox entry**, may submit an independent expiring quote, and the requester may compare/select one; provider final assignment confirmation required |
| Payments | Cash/UPI/bank transfer directly between requester and provider outside app; platform displays amount only |
| Immediate emergency cancellation | No requester fee in MVP |
| Scheduled cancellation | Only lawful, clearly disclosed and accepted terms, if enabled |
| Tracking | Requester and operationally authorised roles; constrained hospital views |
| No ambulance | Honest failure + emergency-call fallback; no capability downgrade |
| Network failure | Dialler where signal works; no false offline dispatch |
| Duplicate requests | Prevent per patient/incident; allow multiple patients |
| Repeat cancellations | Risk monitoring and review; no automatic emergency-access bans |
| Hospital-assisted booking | **P0:** OTP-authenticated requester can select hospital (verified directory or unverified/manual pickup), provide duty contact distinct from login, record clinician requirements/receiving-hospital attestation, update duty contact and track manual handover; no portal |
| Hospital staff privileges | **P1**, except selected pilot partnerships: independently verify hospital and staff membership before organisation-wide access/shift responsibility transfer |
| Hospital portal | Not in MVP; hospital-assisted booking in public app |
| Provider Coordinator | Optional per provider; P0/MVP-supported fleet role for private companies and hospital-owned fleets, inside the existing provider app |
| Admin Live Operations & Audit | **P0:** live server-authoritative operational status + searchable booking history and privileged access audit. Not full knowledge of phone calls or offline payments; no staffed medical dispatch centre. |

### 23.2 Open decisions that must be resolved before implementation or live launch

| ID | Decision needed | Suggested default / dependency | Must resolve by |
|---|---|---|---|
| OD-01 | Exact pilot district/towns and service hours | One referral corridor with verified provider density | Pilot planning |
| OD-02 | Which vehicle categories/capabilities can actually be offered | Only partner-verified ones | Before live service listing |
| OD-03 | Who acts as named safety/incident escalation owner without clinical dispatch | Dedicated operational owner + external clinical advisory/incident process | Before live pilot |
| OD-04 | Private operator response timeouts and offer-batch size | Configure after controlled field tests | Booking engine design |
| OD-05 | How prescribed medical needs are verified for emergency public requests | Clinician-reviewed guided protocol and provider capability safeguards | Before live emergency private dispatch |
| OD-06 | Legal disclosure and provider coordination for urgent unknown-destination trips and unknown actual lawful extras | Price display remains `FARE_PENDING` until reliable; do not delay dispatch/payment, use §10.2A and confirm field/legal disclosure | Provider pilot and legal review |
| OD-07 | Governing state tariffs, vehicle/crew licensing and insurance | Obtain legal and provider review by jurisdiction | Before provider activation |
| OD-08 | Provider-issued invoices/receipts and responsibility for direct external payment | Confirm contractual/legal wording; app only shows fare and does not verify settlement | Before commercial release |
| OD-09 | Scheduled external advance/refund/cancellation terms | Providers and requesters handle externally under applicable law; platform does not collect or enforce fees | Before scheduled trips enabled |
| OD-10 | Provider cancellation compensation policy | No automatic compensation in MVP unless contracted | Before operator agreements |
| OD-11 | Mobile OTP sign-in, session expiry and account recovery details | Verified mobile number, secure account session/re-authentication, OTP retry/abuse limits, privacy notice and idempotent request lookup; **no guest private booking or platform callback-based recovery** | Identity architecture |
| OD-12 | Location tracking update/battery/privacy trade-offs | Pilot device tests; stale-data policy | Mobile system design |
| OD-13 | Receiving-hospital acceptance attestation and authority proof | Staff/user-reported phone/existing-process confirmation, clearly distinguished from **platform verification**; no unverified hospital-wide access | Hospital transfer pilot |
| OD-14 | Operational support contact during incidents | Clear support hours; do not imply clinical dispatch | Before go-live |
| OD-15 | Privacy retention schedule, lawful basis and DPDP compliance details | Legal counsel and threat model | Before production data processing |
| OD-16 | Initial language and accessibility validation | Tamil + English recommended | UI validation |
| OD-17 | Brand name and public promise wording | Avoid “guaranteed instant ambulance” | Before public launch |
| OD-18 | Exact hospital duty number validation and fallback contact policy | Capture a reachable declared primary, optionally backup, preserve creator identity, establish contact-error and privacy procedures | Hospital-assisted UI/API implementation |
| OD-19 | Which pilot hospitals receive P0 verified-staff permissions | Default P1 membership/shift transfer; pilot-only if validated and explicitly implemented | Pilot partner onboarding |
| OD-20 | How to authenticate an alternate shift staff member without organisation membership | **No account ownership transfer** in P0; creator can edit duty contact, with phone coordination if creator unavailable | Hospital-assisted pilot |
| OD-21 | Scheduled quote batch size, response window and quote validity | Configurable per pilot; start with a small bounded number of distinct eligible provider organisations (e.g. five), then validate response behaviour | Quotation workflow implementation |
| OD-22 | Provider quote notification routing/alert channels | In-app inbox plus push attempt to authorised on-duty coordinator or owner; set device registration, shift routing and safe retry rules after provider tests | Provider-app implementation |
| OD-23 | Pilot-specific dynamic ambulance discovery limits and ETA/coverage validation | Do not use universal 15 km/30 km bounds; validate each provider’s pickup coverage, operational hours, routing/ETA reliability, candidate search bounds and acceptable response times in urban/rural pilot areas | Discovery and matching architecture / field pilot |

---

## 24. Definition of MVP complete

MVP is complete **only when**:

1. Every P0 functional requirement has an owner, implemented acceptance tests, and review evidence.
2. No test can create duplicate active vehicle assignments or false provider confirmations.
3. Government emergency phone access works independently of account creation or platform connectivity (when the device can place calls), and no private booking can proceed without a verified mobile OTP session.
4. Pilot providers are independently verified, with documented capability/crew/coverage and accepted operating agreements.
5. Safety, clinical-escalation boundary, legal pricing, privacy and incident processes are reviewed and approved for the actual launch geography.
6. Provider apps demonstrably handle acceptance/rejection, readiness, cancellation, pickup and handover milestones.
7. The requester sees accurate states under no-provider, timeout, GPS-stale, fare-change and network-loss conditions.
8. Admin can trace, investigate and respond to material incidents without pretending to provide medical dispatch.
9. Fare calculations, quote visibility, disclosure of direct payment and absence of in-app payment/receipt features are tested.
10. A controlled pilot demonstrates usable performance and no unresolved critical safety failures.
11. Confirmed booking screens provide the correct role-restricted tap-to-call actions in both directions, and revoke contact access upon reassignment or trip closure.
12. A multi-ambulance provider can use an optional coordinator to allocate a medically eligible ambulance with validated crew readiness, and a solo provider can operate without one.
13. Hospital-assisted booking works with or without a pre-registered hospital: OTP-verified creator, distinct duty contact, manual receiving-hospital attestation, accurate contact changes and crew-recorded handover; selecting a hospital never grants staff permissions.
14. Every enabled hospital verification/staff delegation feature passes independent affiliation checks and fails closed for unauthorised users.

---

## 25. References and regulatory context

These references inform **requirements and due diligence**; they do not by themselves establish legal compliance or a government partnership. Verify current jurisdiction-specific rules again at launch.

1. Government of India, **Emergency Response Support System (112)**: https://112.gov.in/ — Official integrated emergency access, including medical emergencies.
2. Tamil Nadu Health Systems Project, **108 Ambulance Services**: https://tnhsp.org/pages/view/108_EMS — State-specific service context.
3. Ministry of Road Transport & Highways / Press Information Bureau, **National Ambulance Code AIS-125 approved**: https://www.pib.gov.in/newsite/erelcontent.aspx?lang=2&reg=48&relid=96470 — Broad A/B/C/D classification.
4. Ministry of Electronics & Information Technology / PIB, **DPDP Rules notification (14 November 2025)**: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014&lang=1&reg=3 — Privacy/data protection framework; phased compliance must be assessed from official notifications.
5. National Portal of India, **Emergency helpline directory**: https://www.india.gov.in/directory/helpline — Official emergency-contact directory for cross-checking.

---

## 26. Next documents

Following PRD approval, produce the following as separate version-controlled Markdown files:

1. **Booking & Dispatch Workflow Specification** — all request, offer, assignment and cancellation transitions, including race conditions.
2. **UX Screen Specification** — public/provider/admin screens, forms, states, errors, and accessibility.
3. **System Design Architecture (SDA)** — stack, services, real-time location, event processing, operational resiliency and security.
4. **Database Design** — ERD, constraints, migration plan, geographic queries and transactional safeguards.
5. **API Contract** — request/response DTOs, authentication, idempotency, authorization and error catalogue.
6. **Pilot Operations & Safety Plan** — partner onboarding, verification, coverage, escalation, training, compliance and incident response.
7. **Test & Release Plan** — unit/integration/load, simulated dispatch, field validation and no-go criteria.

---

**Document end — PRD v1.0**

**Change control:** Changes that affect booking confirmation, medical suitability, emergency communications, pricing, cancellation policy, privacy, or provider responsibility require explicit product and safety review and a revision to this document.
