# Yorai Project Recovery

## Audit Scope

- **Scope:** `yorai/` repository.
- **Audit date:** 2026-09-05.
- **Method:** Read-only inspection of source, configuration, manifests, seed
  scripts, Git history, and non-mutating lint/build checks.

The initial sections preserve the repository as found on the audit date. The
dated recovery updates at the end record later implementation changes and the
remaining migration work. This is not a product vision document.

## Executive Finding at Audit Baseline

Yorai is a Zerodha-inspired simulated trading terminal with a public marketing
site and an authenticated dashboard. The repository contains a polished UI
prototype and a partial MongoDB-backed demo, not a production trading system.

The current implementation has signup/login/logout, seeded portfolio views,
and a simulated order mutation. Trading records are global, session guards do
not verify JWTs, browser prices are random, new Orders do not update Holdings,
and there is no Execution or Ledger Entry layer.

## Confirmed Capabilities at Audit Baseline

- Marketing routes for home, About, Products, Pricing, Support, Login, and
  Signup.
- Dashboard routes for overview, Orders, Holdings, Positions, Funds, Apps, and
  Profile.
- Signup, login, and logout Server Actions using bcrypt password hashes and a
  JWT stored in the `yorai_session` HTTP-only cookie.
- MongoDB connection through `lib/mongodb.ts` and Mongoose models for User,
  Fund, Order, Position, and Holding.
- Seed scripts for users, funds, Orders, Holdings, and Positions.
- Watchlist UI, buy/sell modal, simulated order action, and a Holdings chart.

## Status at Audit Baseline

| Area | Status | Verified finding |
| --- | --- | --- |
| Marketing site | Present | Public route and component structure exists. |
| Authentication | Partial | Signup/login/logout exist; JWT verification and ownership are incomplete. |
| Dashboard | Partial | Pages and UI exist; layouts overlap and the build is blocked. |
| Watchlist | Simulated | Hardcoded symbols and browser-side random price drift. |
| Orders | Partial | Server Action creates completed or rejected simulated Orders. |
| Positions | Partial | Action mutates Positions without ownership or complete validation. |
| Holdings | Partial | Seeded and displayed; new Orders do not update them. |
| Funds | Partial | First global Fund is read and mutated. |
| Market Data | Simulated | No provider, quote API, historical data, or WebSocket. |
| Execution | Missing | No separate fill or Execution model exists. |
| Ledger | Missing | No financial event history model exists. |
| Tests | Missing | No test files or test script was found. |

## Technology and Structure

| Area | Confirmed implementation |
| --- | --- |
| Framework | Next.js 16.2.6 App Router |
| UI | React 19.2.4 and TypeScript |
| Styling | Tailwind CSS 4.2.4 and PostCSS |
| Client state | Zustand in `store/ui-store.ts` |
| Database | MongoDB through Mongoose 9.7.0 |
| Authentication | bcryptjs, jsonwebtoken, and an HTTP-only cookie |
| Charts | Chart.js and `react-chartjs-2` |
| Quality tools | ESLint 9 and strict TypeScript |
| External services | No confirmed broker, quote, payment, email, or Market Data integration |

Important files include `app/actions/auth.ts`, `app/actions/trade.ts`, both
route-guard files, both dashboard layouts, `WatchList.tsx`, the active order
modal, `lib/mongodb.ts`, all files in `models/`, and the seed scripts.

## Routes and UI Findings

The public pages are primarily presentational. Several links use `#`, and
Pricing references `/brokerage-calculator`, for which no route was found.

The dashboard pages query global data with `find({})` or `findOne({})`.
Profile values are hardcoded. Funds controls, Apps links, search controls,
notifications, cancellation, and modification are visual or incomplete.

`components/dashboard/BuyActionWindow.tsx` references `POST /api/orders`, but
no matching `route.ts` handler exists. The active order flow uses the feature
order modal and `placeOrderAction` instead.

## Trading Flow at Audit Baseline

```text
Hardcoded watchlist symbol
  -> Zustand order modal
  -> Order form
  -> placeOrderAction
  -> first Fund document
  -> Order create
  -> Position mutation
  -> path revalidation
```

Buy checks available margin against quantity times client-provided price. Sell
adds available margin and reduces used margin, but sell quantity is not checked
against an owned Position. Orders are marked completed immediately. Product,
exchange, and order category semantics are not fully honored. Market Orders
can use price `0` because no quote lookup exists.

There is no broker, exchange, queue, fill, trade, or Execution record. Fund,
Order, and Position writes are not atomic or concurrency-safe.

## Market Data at Audit Baseline

`components/dashboard/WatchList.tsx` declares hardcoded symbols and prices. A
browser interval applies random drift every three seconds. No REST quote API,
WebSocket, subscription manager, cache, historical OHLC, market-depth service,
reconnection logic, or provider cleanup contract was found. Top-bar indices are
also hardcoded.

## Authentication and Security Findings

- `middleware.ts` and `proxy.ts` inspect cookie presence but do not verify JWT
  signature, expiry, or claims.
- `app/actions/auth.ts` contains a fallback JWT secret.
- Server Actions do not derive a current User or Account.
- Fund, Order, Position, and Holding records have no ownership field and are
  queried globally.
- Action inputs are not strongly validated server-side.
- Client-provided price influences margin and simulated execution.
- Sells lack Position ownership and quantity validation.
- Profile data is not tied to the authenticated User.

## Build, Lint, and Configuration Baseline

The production build fails because Next.js detects both `middleware.ts` and
`proxy.ts`. The inspected lint run completed with 29 errors and 36 warnings,
including loose `any` types, unescaped JSX entities, CommonJS `require` in
seed scripts, unused values, and raw image warnings.

`MONGODB_URI` is required by `lib/mongodb.ts`. `JWT_SECRET` is used by the
authentication action but currently has a fallback. Next defaults to port
3000. No project-specific deployment file, Docker file, CI workflow, or
feature-flag system was found.

Seed scripts target local MongoDB database `yorai` and use destructive
`deleteMany({})` operations. Treat them as development-only and inspect before
running them.

## Git History

The last meaningful commit observed was `cdabc89` on 2026-06-19,
"Implemented Main Dashboard with Dummy 150K". It added dashboard pages,
authentication and trade actions, models, connection helpers, seed scripts,
watchlist/order files, and middleware. Earlier commits added the marketing UI.

The repository therefore appears to have stopped during the transition from a
static UI prototype to a coherent simulated trading product. That is an
inference from the code and history, not an undocumented product decision.

## Recommended Recovery Order

1. Resolve the middleware/proxy build blocker and select one dashboard shell.
2. Centralize verified session parsing and require a real JWT secret.
3. Add User or Account ownership to every trading query and mutation.
4. Define Order, Execution, Ledger Entry, Position, Holding, and Fund
   semantics before extending the trade UI.
5. Make simulated pricing and accounting server-authoritative and consistent.
6. Add tests for authentication, authorization, Order validation, and
   accounting before building personal intelligence.

See [ROADMAP.md](ROADMAP.md) for the complete dependency-driven sequence.

## Phase 1 Stabilization Update (2026-11-30)

The audit above remains the repository's as-found snapshot. Phase 1 has since
been completed:

- Next.js 16 uses `proxy.ts` with lightweight cookie-presence redirects and a
  matcher that skips framework assets, `favicon.ico`, and dotted static paths.
- Dashboard routes now share one terminal shell; the nested dashboard layout
  was removed.
- The unused `BuyActionWindow.tsx` component was removed after confirming it
  had no call sites. The active order modal continues to use
  `placeOrderAction`.
- Lint and production build pass. Full JWT verification remains in Phase 2.

## Phase 2 and Phase 3 Update (2026-11-30)

- Sessions now require `JWT_SECRET`; issued tokens expire after seven days and
  verification checks the HS256 signature, expiry, and User ID claim.
- `requireAuthenticatedAccount()` verifies the session, loads the User, and
  resolves an active Account in MongoDB. Dashboard data loaders and the trade
  action perform this DB-backed check themselves.
- Signup provisions an active simulated Account and an Account-scoped Fund
  with ₹150,000 starting paper cash. Login provisions a missing Account for
  legacy Users. An unassigned legacy Fund is attached to the User's primary
  Account.
- Fund, Order, Position, and Holding operations in application code are
  scoped by `accountId`. Seed scripts create a development User and Account;
  replacing seeded portfolio rows requires the explicit `--reset` flag and is
  limited to that Account.
- Existing Order, Position, and Holding documents still need a one-time
  backfill from their legacy `userId` to the User's active primary Account.
  Those documents remain untouched and are not shown until migrated.
- Phase 4 Execution, Ledger Entry, and accounting consistency work remains
  planned.

## Phase 4 Part 1 Update (2026-12-01)

- Added platform-level `Instrument` catalog records, Account-owned `Execution`
  and append-only `LedgerEntry` schemas, and one-per-Account `Watchlist` schema.
- Extended Order, Position, Holding, and Fund with backward-compatible target
  domain fields and indexes. Legacy dashboard fields and trade action behavior
  remain active; the execution/accounting engine is not implemented.
- Added a shared default catalog of 18 NSE equities plus `NIFTY 50` and
  `SENSEX`. Market Data inserts missing instruments only and does not overwrite
  existing catalog rows.
- Added a replaceable server `MarketDataProvider` backed by deterministic
  simulated quotes, OHLC candles, and five-level market depth. Supplied time
  values produce repeatable, bounded, tick-aligned output.
- Added authenticated JSON GET endpoints for Instrument search, quotes, OHLC,
  and market depth. Unauthenticated calls receive JSON `401`; invalid
  parameters return `400`; unknown or halted symbols return `404`.
- At the Phase 4 Part 1 checkpoint, development seed setup ensured the shared
  Instrument catalog and Watchlist UI wiring remained deferred to Phase 5.
  The server-authoritative accounting transaction is implemented in the Phase
  4 Part 2 update below.

## Phase 4 Part 2 Update (2026-12-01)

- Added pure trading domain modules for paise rounding, tick validation,
  deterministic simulated fees, input validation, weighted average cost,
  realized P&L, signed Ledger construction, and cash/used-margin reconciliation.
- Added a server-only transaction helper. Replica-set deployments use
  Mongoose transactions. Standalone development/test MongoDB logs one warning
  and retries the operation without a session; production fails closed when
  transactions are unsupported.
- Replaced client-priced order mutation with an Account-scoped Order service
  using active EQUITY Instruments and deterministic server quotes. Marketable
  MARKET/LIMIT Orders fill immediately; resting LIMIT buys hold cash and
  resting LIMIT sells reserve inventory.
- Immediate fills append Execution and Ledger records and update the Fund and
  either CNC Holding or MIS Position. Order cancellation releases the exact
  cash or inventory reservation; modification can adjust reservations or
  execute a now-marketable LIMIT Order.
- Added Account-scoped deposit and withdrawal services and Server Actions.
  New simulated accounts now receive an opening DEPOSIT Ledger Entry matching
  their initial paper cash.
- At the Phase 4 Part 2 checkpoint, the Funds and Order actions were not yet
  wired to dashboard controls, and portfolio reporting still used legacy
  fields. Phase 5 below records the completed wiring. Existing local Fund
  balances without Ledger history and legacy portfolio rows still need a
  deliberate append-only/account ownership backfill before full historical
  reconciliation.

## Phase 5 Update (2026-12-01)

- Added Account-scoped portfolio readers for Holdings, active and closed MIS
  Positions, Orders with Executions, dashboard summary, and Funds with recent
  Ledger Entries and cash/margin reconciliation. Server simulated quotes drive
  current values; closed MIS history is reconstructed from scoped fills.
- Connected the dashboard Watchlist to per-Account Instrument references with
  default equities, search/add/remove actions, quote polling, and a simulated
  source label. The index strip also polls the simulated Market Data endpoint.
- Connected the Order ticket to the validated MARKET/LIMIT Server Action with
  quote reference, estimated notional/fees, and MIS/CNC product selection.
  Orders now show open/history states, cancellation, eligible LIMIT
  modification, rejection reasons, and Execution details. Open MIS Positions
  provide a quick-exit action.
- Connected Funds controls to deposit/withdrawal actions and show the recent
  append-only Ledger plus reconciliation differences. Seeded new Funds now
  receive a matching opening DEPOSIT Ledger Entry.
- Validation at the initial Phase 5 checkpoint completed: `npm test`,
  `npm run lint`, and `npm run build` passed. The later MVP Quality Gate update
  below records database-backed coverage. Existing local
  portfolio documents without `accountId` and Funds without an opening Ledger
  Entry still require deliberate migrations; they are not automatically
  rewritten by these readers.

## MVP Quality Gate Update (2026-12-01)

- Added an isolated integration runner using `mongodb-memory-server-core` and
  a MongoDB 7.0.14 single-node `wiredTiger` replica set. The runner injects its
  temporary URI into the test process, runs suites serially, then stops the
  replica set. It does not load `.env.local` or connect to a developer database.
- `npm test` now passes 20 unit tests and 11 database-backed integration tests.
  Coverage includes missing, forged, and expired sessions; explicit
  `JWT_SECRET` enforcement; DB-backed User/Account resolution and opening
  deposit; Account isolation; invalid and underfunded Orders; CNC/MIS fills;
  holds, reservations, cancellation, modification; cash and margin
  reconciliation; Ledger immutability; and transaction rollback.
- Integration tests confirm that MongoDB replica-set transactions are used.
  They also exposed and fixed a missing Holding `reservedQuantity` field and
  paise rounding residue in repeated Fund deltas. Money updates now round
  atomically in MongoDB update pipelines.
- `README.md` now documents the current system, all ten Mongoose models,
  environment setup, safe seed behavior, test commands, and planned phases.
- The legacy Account ownership and opening-ledger backfills remain pending for
  local MongoDB documents created before the Account model and Ledger flow.
