# PUB-05 — Private Home / journey selection

Requirement trace: PRD FR-REQ-01 (four distinct journeys), FR-REQ-08 (no false dispatch confirmation), UI/UX §4.3 and PUB-05 inventory row, API contracts §10 private-home loading budget, and DESIGN.md shared-component rule of 18 November 2026.

Stitch source: project `9141783776980487773`, screen `9c897a3781a7422cbbbac344087e411e`; original HTML preserved in `design-reference/pub-05.html`.

- `/private/journey` displays four choices: Road Accident / Incident, Home Medical Emergency, Hospital Transfer, Scheduled Transport. A local, non-sensitive journey-type draft is carried to `/private/booking-for?journey=...`. These are UI choice identifiers, not an invented backend clinical classification. No booking, fare, matching or dispatch command is sent on selection.
- Authentication is required. Route guards reject direct signed-out access; expiry while on PUB-05 returns to reauthentication. The local choice is cleared when the session ends.
- My Bookings links to `/private/bookings?filter=active`, providing the required active-request shortcut without inventing booking counts or status. The account icon links to `/private/account`. These downstream screens, including PUB-06, intentionally remain blank per the user's instruction.
- Uses `AnButtonComponent`, the new reusable `AnChoiceCardComponent`, and the unchanged `EmergencyHelpComponent`. All text and page titles are in `en.json` / `ta.json` and available offline. No maps, location prompts, fleet queries or polling are introduced.
- Requirements take precedence over Stitch: “Immediate dispatch” and “Urgent response” are changed to “Immediate request” and “Urgent request”. The fixed shared emergency panel replaces Stitch's alternate panel. The provider-network label avoids suggesting a confirmed response.

Backend limitations remain explicit: OTP/SMS/session issuance is still scaffold-only. No production authentication bypass is provided. Live booking data/list integration belongs to the subsequent backend/PUB-27 work; no simulated booking data is shipped. Automated browser tests authenticate with test-only intercepted responses.

Validation covers route protection, all four journey paths, blank destinations, no booking writes, account and active-request navigation, offline emergency help, 320/390/1440 px layouts, and English/Tamil accessibility. Full end-to-end and native-device acceptance remain pending backend integration.
