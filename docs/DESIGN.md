---
version: alpha
name: "Ambulance Network"
description: "Calm, accessible India-first ambulance marketplace visual language for Public mobile, Provider mobile, and Admin web. Core brand colours and font are approved; supporting colours and dimensions remain proposed pending visual review."
colors:
  primary: "#057E83"
  secondary: "#10263B"
  tertiary: "#C93434"
  neutral: "#F7FAFB"
  surface: "#FFFFFF"
  surface-subtle: "#EAF4F4"
  border: "#DCE6EA"
  text-primary: "#10263B"
  text-secondary: "#4E6470"
  on-primary: "#FFFFFF"
  success: "#177A56"
  warning: "#A86510"
  error: "#C93434"
typography:
  heading-xl:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.2
  heading-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
  caption:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  full: 999px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    minHeight: "48px"
  button-emergency:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    minHeight: "48px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
  text-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.sm}"
  status-success:
    backgroundColor: "{colors.success}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
---

# Ambulance Network — Design System

## Overview

A simple, reliable, low-stress visual identity for an India-focused ambulance marketplace with three applications: **Public Mobile App**, **Provider Mobile App**, and **Admin Web**. This system is migrated from two approved Figma mobile screens (`PUB-02`, `PUB-03`) and their foundation boards. Use clean white surfaces, navy text, generous whitespace, accessible buttons and calm teal for normal actions. Emergency calling must be conspicuous, but do not flood ordinary booking journeys with red.

**Provenance:** Primary teal `#057E83`, navy `#10263B`, emergency red `#C93434` and font **Plus Jakarta Sans** are confirmed by the approved Figma design work. Additional semantic colours, spacing, font sizes, radii and component details in the tokens above are **proposed defaults**, not a faithful export of every Figma variable. Figma approved visuals override proposed values when a visual conflict is found.

## Colors

- **Primary teal (`#057E83`)**: Private booking CTAs, links, focus/selection and ordinary high-priority actions.
- **Secondary navy (`#10263B`)**: Headings, readable body text and restrained navigation elements.
- **Tertiary emergency red (`#C93434`)**: Official government emergency-help calling actions and serious errors. Do not treat red as a normal booking CTA.
- **Neutral surface (`#F7FAFB`)** and **white (`#FFFFFF`)**: Minimal light backgrounds and clear cards (proposed).
- **Subtle teal (`#EAF4F4`)**: Low-urgency highlights and informational banners (proposed).
- **Supporting text (`#4E6470`)**, **border (`#DCE6EA`)**, **success (`#177A56`)**, and **warning (`#A86510`)** are proposed support tokens. Use literal status labels in addition to colours.

**Critical state rule:** Do not show `Confirmed` green status for merely submitted, matching, invited, quote selected or provider pending requests. A private booking becomes confirmed only after backend-committed eligible vehicle **and** crew assignment.

## Typography

Use **Plus Jakarta Sans** with a legible system sans-serif fallback if the exact font is unavailable. Default mobile body ~16px, heading ~20–28px, label ~14px and caption ~12px. High-stakes helper text must not be tiny. Allow longer Tamil translations without clipping, even when English is the initial design language. Admin desktop UI should use readable tables and clear headings.

## Layout

- Mobile layouts: portrait, about **390px reference width**, responsive to narrower devices; large, at least ~48px-high primary/emergency controls.
- Spacing: proposed 4px-based rhythm with practical steps of 4, 8, 12, 16, 24, 32 and 48px. Use whitespace to clarify decisions.
- Public Home: two unmistakable routes, **Government Ambulance / Emergency Help** and **Private Ambulance**; signed-out government help must not depend on OTP.
- Provider App: operational readiness, incoming offers, assignment and milestone actions; support owner/coordinator/driver roles with safe driver interaction patterns.
- Admin Web: reference canvas around **1440px**; information-dense but legible overview, live operations, booking records, provider verification, exceptions and audit tables; show refresh/freshness times.
- Show manual village/landmark entry when location detection is unavailable. Show location and GPS freshness honestly.

## Elevation & Depth

Prefer subtle borders and minimal shadow. Use shadows sparingly for elevated dialogs or overlay elements. Do not rely on elevation alone to explain critical state.

## Shapes

Controls: proposed 8–12px radius. Cards: proposed 12–16px radius. Status pills: full pill radius. Avoid excessive rounding or decorative curves. Keep accessible keyboard focus and high-contrast text.

## Components

### Implementation rule — 18 November 2026

- Reuse the shared Angular controls. `AnButtonComponent` is used as `<button anButton>` (actions/submits) or `<a anButton>` (navigation); native HTML semantics are intentional. Button variants and common interaction styling live in `libs/ui-core`.
- Use the dedicated `<an-mobile-number>` for Indian mobile identity numbers. It owns formatting, validation, label/error association, numeric keyboard and Angular forms integration. Do not implement mobile numbers through the generic input/dropdown component.
- Use `<an-emergency-help>` wherever a page offers the emergency-help panel. The auth login panel is the fixed visual source for all pages, including entry/home. No per-page variants, CSS overrides or Stitch-driven restyling. It navigates to the official-number help screen; the individual Call 112/108 links there retain direct dialler behavior.
- Create additional control components only when required by an implemented page. Keep English/Tamil copy in the JSON dictionaries.

- **AppHeader** — clear title, back action when appropriate and optional compact context actions.
- **PrimaryButton** — teal fill; explicit disabled/loading states and plain call-to-action text.
- **EmergencyCallButton / EmergencyHelpStrip** — red button with telephone icon and text such as `Call 112`; deliberate tap opens the operating-system dialler only. Apply local rules for `108` and any other official number.
- **SecondaryButton** — quieter outlined or neutral button with sufficient contrast.
- **PhoneField / TextField / OTPField** — readable labels, errors and keyboard behaviour; distinguish Indian mobile identity number from hospital duty-contact landlines.
- **ChoiceCard** — concise title, supporting text and selected state marked with border/label rather than colour alone.
- **ProviderCard** — eligibility, vehicle category, verified capabilities, indicative ETA and approximate unassigned location; don't promise availability prematurely.
- **QuoteCard** — visibly distinguish estimate, provider quote and agreed quote; fare itemization and quote validity. No in-app checkout.
- **StatusPill** — literal state text plus optional icon; distinguish Submitted, Matching, Pending, Confirmed, Unavailable and GPS Stale.
- **BookingTimeline** — server-reported stages, not fake GPS-inferred patient pickup or handover.
- **AssignmentCard** — only after confirmed assignment; role-specific vehicle, crew, calling and GPS freshness information.
- **EmptyState / OfflineBanner** — actionable truthful states and government-help fallback when appropriate.
- **AdminDataTable** — filters, search, last-refreshed timestamp and role-limited personal data.
- **FormCard / Modal / Toast** — consistent spacing, boundaries, feedback and keyboard focus.

## Do's and Don'ts

**Do**
- Use exact task ID and meaningful frame name from `PROJECT_STATUS.md`: `PUB-02 — Signed-out Home`, `PUB-03 — Government Emergency Help`, `PUB-04-01 — Private Mobile Number Entry`.
- If a task has meaningful alternate visual states, keep the same ID with a suffix, e.g. `PUB-04-02 — OTP Verification — Invalid Code`. Don't create unnecessary new tasks for each state.
- Use meaningful internal layer names such as `Header`, `Form / Mobile Number`, `CTA / Request OTP`; use task IDs in the canvas/frame name, not in the patient-facing UI.
- Preserve clear difference between official emergency help and marketplace-based private ambulance booking.
- Design English copy with Tamil-ready sizing and content expansion.
- Show loading, errors, stale location, permissions, lack of suitable provider and disabled actions truthfully.
- Keep patient and contact details to the authorized role; use fictional data only in mockups.

**Don't**
- Do not claim a government ambulance is booked, tracked or dispatched by this app. Government help uses **native phone dialler**, available without login.
- Do not invent VoIP, masked cloud calls, medical triage, automatic calling, payment checkout, platform-collected UPI, payment receipts or government integrations.
- Do not imply a quotation or request is `Confirmed` before eligible **vehicle + crew** are atomically committed by the backend.
- Do not invent extra task IDs or combine unrelated work outside `PROJECT_STATUS.md`.
- Do not fake GPS freshness, call results, off-platform payment verification or ambulance/crew capability checks.

**Reference visuals:** Original approved Figma file: https://www.figma.com/design/YAvh5GQmBsElVF7uO3M4Pf . Approved screen board: https://www.figma.com/design/YAvh5GQmBsElVF7uO3M4Pf?node-id=2-2 . Foundations: https://www.figma.com/design/YAvh5GQmBsElVF7uO3M4Pf?node-id=13-2 . Components: https://www.figma.com/design/YAvh5GQmBsElVF7uO3M4Pf?node-id=14-2 . Manually export PUB-02/PUB-03 as PNG images if an exact Stitch reproduction is desired; links alone do not transfer those Figma frames.

**Source priority:** `PRD.md`, `Workflow.md`, `UI_UX_Screen_Specification.md` and `PROJECT_STATUS.md` determine app behaviour, scope and task IDs. This `DESIGN.md` determines visual direction; it does not override business rules. Existing approved Figma visual references take precedence over proposed secondary tokens. New Stitch screens require review; generating a screen does not itself approve its tracker task.
