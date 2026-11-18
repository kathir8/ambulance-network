# PUB-04 frontend implementation

Implemented from the three existing Stitch frames in project `9141783776980487773`:

- PUB-04-01: `/private/login` — mobile validation, privacy copy, request action and errors.
- PUB-04-02: `/private/otp` — six-digit entry, paste/autofill, edit number, server-derived cooldown/expiry, resend and error states.
- PUB-04-03: `/private/session-expired` — reauthentication and home actions; successful verification returns to `/private/journey`.

Unimplemented journey and privacy destinations intentionally render blank, as requested. Government Emergency Help remains reachable on every auth screen. English and Tamil are bundled locally.

The frontend Accounts adapter uses `/api/accounts/v1/auth/...`. Production needs a same-origin reverse proxy to S1; the current Accounts scaffold does not implement OTP/SMS endpoints. No development OTP, fake session or fallback success is shipped. Browser tests mock responses only inside Playwright. `purpose: private_booking` and session response fields must be confirmed with the eventual S1 implementation.

OTP, challenge, phone and session credentials remain in memory, with session expiry clearing the token. No credential is persisted in local/session storage. Refresh rotation, native secure storage and backend session issuance remain pending; the full PUB-04-03 security requirement is not marked complete. Reload requires reauthentication. Native SMS/dialler testing remains pending.

Validation: production Angular build; Playwright auth flows and existing entry flows; English/Tamil layouts at 320, 390 and 1440 px; automated WCAG A/AA checks and screenshot inspection. Build retains stylesheet budget warnings for the combined entry and auth components.
