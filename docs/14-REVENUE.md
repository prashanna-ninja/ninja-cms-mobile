# 14 — Revenue (My Revenue + Map Clients)

The web's `/portal/[adviceId]/my-revenue` (and `/my-revenue/map-client`): the signed-in user's **own** revenue as
imported from licensee statements, plus mapping each revenue account to one of their clients. Built 2026-10-09.

## 1. Web reference

- `app/portal/[adviceId]/my-revenue/page.tsx` → `app/(protected)/my-revenue/_component/MyRevenueClient.tsx`: 4 stat
  cards (`manage-revenue/_component/RevenueStatsCards.tsx`, `personalScope`), date range / licensee / product filters,
  the transactions table (`RevenueTransactionColumn.tsx`), "Map clients" button.
- `my-revenue/map-client/page.tsx` → `MyMapClientHub.tsx`: Total / Mapped / Unmapped cards, All/Mapped/Unmapped tabs,
  accounts table, "click a row, scroll down" panel with a client picker + Map / Save / Unmap.
- Queries: `lib/queries/revenue-transactions.ts`. Client fetchers: `lib/services/my-revenue.ts`.
- Mapping: `lib/clients/revenue-mapping.ts`. Access: `lib/revenue-visibility.ts` (`resolveMyRevenueAccess`).

## 2. Who can see it (access)

`resolveMyRevenueAccess(adviceId, adviser?)` (CMS `lib/revenue-visibility.ts`). Since CMS #135 / #159 (Nov 2026) it
**requires `adviceId`**, and all of these must hold, or every route answers **403**:
1. `adviceId` is sent (query string; in the **body** for `bulk-assign-client`);
2. the org has Revenue switched on: `Advice.revenueVisibilityEnabled` (org feature flag, default on; CMS
   `lib/advice-feature-access.ts`);
3. the org has a **licensee entity** (`Advice.entity`), else 403 with reason `no-licensee-entity`;
4. the role: **superadmin / admin / orgadmin** → yes (their own id); **adviser** → only with the user's
   `revenueVisibilityEnabled` (on the acting adviser); **staff** → only for advisers they support in this org who
   granted them access (`StaffRevenueAccess`), first one by default, `?adviser=` picks another (not built in the app).

Mobile: `useRevenueAccess(adviceId)` asks the server (the unfiltered `GET /api/my-revenue/stats`, which the screen then
reuses); 403 → the Revenue tab is hidden (`href: null`), same as Clients and Workflows. The data is **org-scoped** now
(the server filters by the org's licensee entity), so keys carry the adviceId. Sign-out clears the cache.

⚠️ **2026-11-30 bug:** the app didn't send `adviceId`, so after the CMS change every call was 403 and the tab vanished
even with visibility on. Fixed by passing the active org's id to every revenue hook.

⚠️ **Still hidden after that fix? Check the org's licensee.** A read-only check of the dev database (2026-11-30) found
orgs with **no licensee entity** ("Microsoft", "Advice Ninjaa"). The server refuses them (`no-licensee-entity` → 403),
and the web hides the My Revenue tile for them too. Before the CMS change the app sent no `adviceId`, so the check was
skipped and it showed all the adviser's revenue. Fix = data, not code: super admin → Manage Advice → edit the org →
set its Licensee. Only revenue rows of **that** licensee show, so it must match the imported rows' licensee.

## 3. API (all under `/api/my-revenue`, scoped by the server to the caller; every call carries `adviceId`)

| Use | Endpoint |
|---|---|
| Totals | `GET /stats?search&entity&datePaidFrom&datePaidTo` → `{transactionCount, grossAmount, netAmount, accountCount, clientCount, upfrontNet, ongoingNet, …}` |
| Transactions | `GET /transactions?…&sortBy&page&pageSize` (≤ 100) → `{data, total, page, pageSize, totalPages, counts}` |
| Accounts | `GET /account-groups?search&mapped=all\|mapped\|unmapped&page&pageSize` → `{data, total, …, counts}` (counts ignore the filters) |
| Your clients | `GET /clients?search&pageSize` (≤ 50) → `{data: [{id, name, type, …}]}` |
| Map / unmap | `POST /bulk-assign-client {adviceId, productProvider, accountNumber, transactionId, clientId \| null}` → `{count}` |

- `search` matches **account name / number only** (`accountOnlySearch`). `entity` ∈ Cobalt, Beryllium, AIAFSL, CLS; the server **ignores** the `entity` param and uses the org's own licensee, so the app's licensee chip no longer changes anything (to remove).
  Dates are `YYYY-MM-DD` (gte / lte on `datePaid`). `sortBy`: `datePaid`, `-datePaid` (default), `netAmount`,
  `-netAmount`, `grossAmount`, …
- Since CMS #122 (2026-10-08) an account is **product provider + account number** (case-insensitive; key
  `p:<provider>|n:<number>`); a transaction without an account number is its own row (`t:<id>`, `transactionId` set) and
  maps alone, without being remembered. Mapping an account moves every transaction of it, also from another client
  (one call), and remembers it for future imports (`RevenueClientAlias`). It also writes a client activity entry.
  Mapping to the client it already has answers 404 "already mapped" (the sheet prevents it).
- The web's **product filter** isn't on mobile: its options are server-rendered (`getRevenueProductProviders`) and
  there's no API for them. Add one to the CMS if it's wanted.

## 4. Mobile implementation

```
src/app/(app)/(tabs)/revenue/
  _layout.tsx                    Stack
  index.tsx                      My Revenue
  map-client.tsx                 Map Clients (?mapped=unmapped opens that tab)
src/api/revenue.api.ts           stats (+ access probe), transactions, accounts, clients, map mutation
src/components/revenue/          revenue-hero, transaction-row (+ Badge, ClientMark), date-range-sheet, map-account-sheet
src/components/flash-note.tsx    short confirmation toast (shared)
src/lib/revenue.ts               licensees + badge colours, sort options, date presets (Brisbane, FY from 1 July), month grouping
src/types/revenue.types.ts
```

**My Revenue**, from web to mobile:
- 4 stat cards → **one org-coloured statement card** (`RevenueHero`): Gross **incl GST** as the headline (cents set
  smaller, "Including GST" under it), the date range beside the label, and two frosted tiles: **Gross · after GST**
  (`amounts.total["gross-ex"]`, CMS #173/#174; "—" on an older CMS) and **Clients**. 2026-12-03: the user asked to show
  gross after GST instead of net, and to drop every transaction count (Txns tile, "N transactions in this view", the
  list's "N TRANSACTIONS" label → "TRANSACTIONS", footer → "End of list"). Faint corner rings add texture. All colours come
  from `useOrgTheme()` (works for pale org colours too: `onBase` switches to ink).
- An amber **"N accounts not mapped"** nudge (from `account-groups` counts) → Map Clients on the Unmapped tab.
- Search (account) + chips → bottom sheets: **date paid** (All dates / This week / This month / This financial year /
  custom from–to with the pure-JS `DateField`), **licensee**, **sort** (newest / oldest / highest / lowest net).
- Transactions as a **ledger grouped by month** (date-sorted views; amount sorts are one flat list). Each row has a day
  stub, the account, product · subproduct, licensee + fee badges, net (gross under it), and the client or "Unmapped".
  The adviser column is dropped, since every row is your own revenue. Pages of 25 load as you scroll.
- **Tap a transaction** → map its account right there (`MapAccountSheet`).
- No per-month totals: a month can span two loaded pages, so a sum would be wrong.

**Map Clients:**
- Count cards → one **progress card** ("ACCOUNTS MAPPED 9 / 13", %, green bar on an amber track).
- Search (account or client name), All / Mapped / Unmapped segmented switch with counts.
- Account cards with a green (mapped) / amber (unmapped) left edge → `MapAccountSheet`: account summary (transactions,
  gross, net, current client), a searchable list of your clients, then **Map** / **Save** (change) / **Unmap** (confirm).
  A `FlashNote` confirms ("Mapped 3 transactions to …").
- After mapping: all `my-revenue` queries **and** the client pages' Revenue + Activity sections are refreshed.

The client record's own **Revenue section** (docs/12 §6) stays as it is: it's per client, FY summary + mapped transactions.

## 5. Not on mobile (web only)

Product filter (no API), table column sorting beyond the four sort options, page-size choice.
