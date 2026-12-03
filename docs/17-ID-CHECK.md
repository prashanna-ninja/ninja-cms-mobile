# 17 — ID Check (web "ID Verification")

Built 2026-12-03, at the client's request: *"make sure that ID checks can be requested on the CMS app — both
inside the actual client, but also, as a module, it can be turned on as part of the menu."*

As the user specified (2026-12-03):
- ✅ **ID Verification page** (the web's list + detail): `components/id-check/id-check-list-screen.tsx` +
  `id-check-person-screen.tsx`, reachable two ways:
  - **Clients → "ID Verification" button**: under the Client Records title, a row of two equal 44pt buttons,
    **Add client** (org-colour fill) · **ID Verification** (white, shield). One alone takes the full width (staff can't
    add; no ID access → no ID button). → `/clients/id-checks` (inside the Clients stack, "‹ Clients" goes back);
  - **ID Check tab** in the bottom bar, **after Revenue** → `/id-check`. Shown only when the CMS allows ID checks **and**
    the adviser switched it on in **Settings → Features → ID Check tab** (**off by default**).
- ✅ **ID Check section inside a client record** (extra): shown whenever the CMS allows ID checks (not tied to the switch).

## 1. What it is (CMS)

The adviser sends a client a secure link (by SMS, or a personal link they share themselves). The client answers a short
**pre-check** (overseas tax / interests, source of wealth, PEP), then scans **photo ID + a selfie** (Entrust / Onfido).
The adviser sees the status, the check results (document, face, watchlist AML), the timeline of each request, and can
download the **ID Verification report** PDF and the **ID document** PDF.

Web: `/portal/[adviceId]/verification` (list) and `/verification/[clientId]` (detail), components in
`ref/cms/app/portal/[adviceId]/verification/_components/` + `_components/PortalVerificationDetail.tsx`.

**Data model:** `VerificationClient` (+ `VerificationRun` per send) is **its own record**, keyed by
**(adviser, org, email)**. It has **no link to the client record** (`Client`). The app therefore finds a client
record's ID check by **its email** (list `?q=<email>`, exact case-insensitive match). A client record without an email
can't have an ID check: the section asks for an email first.

## 2. Who can use it (CMS `lib/verification-access.ts` `getAdviserVerificationAccess`)

Every route 403s unless all hold:
- portal member role, and a member of the org (advisers act as their acting adviser);
- the org's **"ID verification" module** (`Advice.clientVerificationEnabled`, org feature switch) is on;
- adviser / onboarding: **ID Verification switched on for the adviser** in Manage Members (`User.clientVerificationEnabled`),
  or on for a staff member linked to them;
- staff: a managing adviser in the org, and the switch on for the staff member or that adviser. Staff act for the adviser.

Sending also needs the server's Entrust + SMS (Crazytel) config (503 otherwise) and the acting adviser must have the
`adviser` role. The app probes `GET …/verification?pageSize=10`: 403 → the **ID Check pill is hidden** (same trick as
Revenue).

## 3. API used ({v} = `/api/portal/{adviceId}/verification`)

| Call | Use |
|---|---|
| `GET {v}?pageSize=10` | access probe |
| `GET {v}?q=<email>&pageSize=10` | find the verification person for the record's email |
| `GET {v}/{id}` | detail: status, contact, DOB, `checks[]`, `reportUpdated`, `runs[]` (timeline fields, `linkUrl`, pre-check summary) |
| `POST {v}` `{firstName,lastName,email,phone,sendSms}` | first request → `{clientId, runId, smsSent, linkUrl}`; 409 if one is already in progress for that email |
| `POST {v}/{id}/resend` (same body) | **Send again**: replaces an in-progress request, can correct the contact |
| `PATCH {v}/{id}` `{firstName,lastName,email,phone}` | **Edit details** (no new link); 409 if another person has that email |
| `POST {v}/{id}/runs/{runId}/revoke` | **Revoke** a live request (link stops working) |
| `GET {v}/{id}/report-pdf` | report PDF (only after an approved run; marks an "updated report" as seen) |
| `GET {v}/{id}/id-pdf` | ID document PDF (only once verified; 422 before) |

Mobile must be an Australian mobile (the CMS normalises `04…`, `4…`, `+614…`, `00614…`); the app checks the same rule
before sending.

## 4. Mobile (`clients/[id].tsx` → `components/client-detail/id-check-section.tsx`)

- **Pill:** "ID Check" (shield, sky tint) right after Overview, whenever the probe allows it.
- **Settings switch** (`Features → ID Check tab`): controls only the **bottom-bar tab**. Off by default, saved on the
  device per user (`lib/preferences.ts`, SecureStore key `<scheme>_pref_idCheck_<userId>`, not synced to the CMS); the
  Features group appears only when the CMS allows ID checks. Flipping it shows / hides the tab straight away.

**ID Verification list** (`id-check-list-screen.tsx`): title + count + **+ New ID check** (same sheet, empty form; after
sending it opens the new person; this sheet also offers the web's third option, **Generic link**), a **Generic link**
card (`GET {v}/intake-link`: one reusable link for emails, the client enters their own details and confirms an SMS code;
the CMS creates it on first ask; hidden on 403) with **Share** / **Open**, search (name / email / mobile, 350 ms debounce), status chips (All · Verified · In
progress · Not verified · Pending → `status=`), cards (monogram, name, status badge, email · mobile, "Requested …",
"Report updated"), 20 a page, newest request first, pull to refresh. **Person screen** (`id-check-person-screen.tsx`):
name header + the same status / checks / requests view as the client section.
- **No email on the record** → "Add an email first" + **Edit client**.
- **No ID check yet** → start card + **Request ID check**.
- **Has one** → **status card** (status in colour: Verified emerald / In progress org tint / Not verified red / Pending
  slate; one line of context such as "Link opened 3 Dec 2026, 2:14 PM"; email · mobile · DOB), actions **Send again**,
  **Report** and **ID document** (PDF → share sheet, like the fact-find PDF), **Edit details**; the amber
  "report has been updated" banner; **Check results** (document / face / watchlist chips + issues); **Requests**
  (newest open): timeline dots in the org colour (Link created → SMS sent → Link opened → Pre-check submitted →
  Identity verified, with the opening IP), the live link + **Share link** + **Revoke**, and the pre-check answers
  (flagged ones in amber).
- **Sheet** (`id-check-sheet.tsx`) for Request / Send again / Edit details: delivery choice (**Send by SMS** or
  **Create a personal link**), first / last name, email, mobile, prefilled from the record (name split when the record
  only has `name`). A personal link is shown with **Share link** (RN `Share`: Copy, Mail, Messages…) — no clipboard
  module needed.
- The detail polls every 4 s while a check is still running (web does the same). Pull to refresh reloads ID checks too.
- Query keys: `qk.idChecks / idCheckAccess / idCheckLookup / idCheck`, all under `["id-check", adviceId]`.

**Not in the app (web has them):** the liveness **video** player (needs an authenticated video stream), the
list's watchlist / report filters and sort options.

Links (personal, a live request's, generic) all use `components/id-check/shareable-link.tsx`: the URL in a soft box, then
**Copy** (expo-clipboard, "Copied" for 2 s) · **Share** (share sheet) · **Open** (in-app browser), like the web's copy /
open icons. **expo-clipboard is a native module (2026-12-03): rebuild the dev app**; an older build falls back to the
share sheet on Copy.

**Native modules:** expo-file-system + expo-sharing were already in the build; **expo-clipboard** was added for Copy
(docs/02 §6 rebuild log).

## 5. Privacy / store notes

The section shows third-party (client) personal data that the adviser already manages on the web, and downloads the ID
document PDF to the app cache only to hand it to the share sheet. Nothing new is collected from the app user, so the App
Privacy labels don't change, but the **review notes** should mention the feature if the reviewer account has it on, and
the privacy policy's description of client data could name ID verification. See docs/16.
