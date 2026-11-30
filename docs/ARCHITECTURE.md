# Yorai Architecture

## Purpose

This document describes the current technical architecture and the target
architecture for Yorai. Current statements describe code verified in the
repository. Target statements are proposed design direction and are not
implemented unless explicitly marked otherwise.

See [PROJECT_RECOVERY.md](PROJECT_RECOVERY.md) for the detailed forensic
baseline and [DATA_MODEL.md](DATA_MODEL.md) for domain and schema detail.

## Current Architecture

Yorai is a monolithic Next.js App Router application. React Server Components
render database-backed pages, Client Components provide interactive dashboard
behavior, Server Actions perform authentication and simulated trading
mutations, and Mongoose connects the application to MongoDB.

```text
Browser
  |-- marketing pages
  |-- dashboard pages
  |-- Zustand UI state
  |-- Watchlist search and quote polling
  v
Next.js App Router
  |-- Server Components
  |-- Client Components
  |-- Server Actions
  v
Mongoose -> MongoDB
```

There is no broker integration, external Market Data provider, WebSocket server,
or background job system. Authenticated Market Data handlers and a
deterministic server simulator provide pricing; `lib/trading/` owns simulated
Order execution and accounting.

## Technology Stack

| Area | Current implementation |
| --- | --- |
| Framework | Next.js 16.2.6 App Router |
| UI | React 19.2.4 and TypeScript |
| Styling | Tailwind CSS 4.3.5 and PostCSS |
| Client state | Zustand in `store/ui-store.ts` |
| Database | MongoDB through Mongoose 9.7.0 |
| Authentication | bcryptjs, JWT signing, and an HTTP-only cookie |
| Charts | Chart.js and `react-chartjs-2` |
| Icons | `lucide-react` and `react-icons` |
| Quality tools | ESLint 9 and strict TypeScript |

## Repository Structure

```text
app/
  (marketing)/              Public pages
  (dashboard)/              Dashboard routes and layouts
  api/market/               Authenticated Market Data endpoints
  actions/                  Authentication, trading, Funds, Watchlist Actions
lib/trading/                Validation, accounting, Funds, Orders, transactions
lib/portfolio/              Account-scoped valuation and read services
lib/watchlist/              Watchlist validation and persistence services
components/                 Shared marketing and dashboard UI
features/                   Order ticket UI
lib/market-data/            Catalog, deterministic simulator, API DTOs
models/                     User, Account, trading, market, and audit records
lib/mongodb.ts              Cached Mongoose connection
store/ui-store.ts           Client modal and selection state
public/                     Marketing assets
seed*.js                    Development data scripts
```

## Routing

The public route group contains `/`, `/about`, `/products`, `/pricing`,
`/support`, `/login`, and `/signup`. The dashboard route group contains
`/dashboard`, `/dashboard/orders`, `/dashboard/holdings`,
`/dashboard/positions`, `/dashboard/funds`, `/dashboard/apps`, and
`/dashboard/profile`.

Next.js 16 routing uses the root `proxy.ts` convention. The proxy verifies the
session signature and expiry before redirecting. Dashboard layouts and data
loaders also require a DB-resolved active Account. All dashboard routes use
the single terminal shell in `app/(dashboard)/layout.tsx`.

## Rendering

Dashboard pages use Account-scoped portfolio services during server rendering.
`WatchList.tsx`, market indices, order and funds controls, and order/position
tables are Client Components. Watchlist symbols are persisted per Account;
simulated quotes come from authenticated Market Data routes. Polling refreshes
the Watchlist and indices every four seconds. Server state is not cached
through React Query or an equivalent library.

## Client State

Zustand currently stores selected symbol and side, modal open state, and the
initial local product and quantity for the Order ticket. It is not authoritative
for authentication, Account data, Orders, Executions, Positions, Holdings,
Funds, or Market Data.

## Server Actions

`app/actions/auth.ts` contains signup, login, and logout. It validates inputs,
hashes passwords, provisions an Account and Account-scoped Fund, signs expiring
JWTs, and sets the HTTP-only `yorai_session` cookie. `lib/auth/session.ts`
verifies the token, resolves the User, and requires an active Account before
protected data access.

`app/actions/trade.ts` exposes `placeOrderAction`, `cancelOrderAction`, and
`modifyOrderAction`; each resolves the active Account and delegates to
`lib/trading/order-service.ts`. `app/actions/funds.ts` exposes deposit and
withdrawal actions backed by `lib/trading/fund-service.ts`. Watchlist Server
Actions derive the Account from the session and persist Instrument references.
Actions ignore client prices, return safe typed responses, and revalidate
affected dashboard routes. The Funds controls call the deposit and withdrawal
actions.

## Database Layer

The current model set includes `User`, `Account`, `Instrument`, `Fund`,
`Order`, `Execution`, `Position`, `Holding`, `LedgerEntry`, and `Watchlist`.
The simulator inserts missing default Instruments without overwriting
existing catalog entries. Fund, Order, Position, Holding, Execution,
LedgerEntry, and Watchlist schemas carry Account ownership. The trading
service writes Executions, append-only Ledger Entries, Funds, and the matching
Holding or Position together in a MongoDB transaction where supported. Legacy
portfolio records still need Account and Instrument backfills.

The test runner starts an isolated MongoDB 7.0.14 single-node `wiredTiger`
replica set, sets `MONGODB_URI` only in the test child process, and runs tests
serially. This exercises real MongoDB transaction commit and rollback
behavior without using `.env.local`. The deterministic test provider implements
the same `MarketDataProvider` contract as the application simulator. The
current suite runs 20 unit tests and 11 database-backed integration tests.

## Authentication

The current flow stores an expiring JWT in an HTTP-only `yorai_session` cookie.
`proxy.ts` verifies its HS256 signature, expiry, and required claims for route
redirects. The server-only session module then resolves the User and active
Account in MongoDB. `JWT_SECRET` is required; there is no fallback. Server
Actions and Server Components enforce the DB-backed Account check themselves.

## Authorization

Dashboard data loaders and trade, funds, and Watchlist Server Actions derive
the current User and active Account on the server and scope Account-owned
operations by `accountId`. Client input cannot select an Account. Existing
documents without `accountId` remain inaccessible until migrated.

## Trading Flow

The current server flow is:

```text
Watchlist symbol
  -> Zustand modal state
  -> Order modal form
  -> placeOrderAction (legacy input is normalized; client price is ignored)
  -> active Instrument and deterministic server quote
  -> validated MARKET/LIMIT Order
  -> Execution + signed Ledger Entries + Fund + Holding/Position
  -> path revalidation
```

The Watchlist, market index strip, and Order modal read authenticated simulated
quotes. The modal sends side, quantity, order type, and product intent; server
services still validate these values and choose the execution price.

Marketable Orders fill immediately at the current simulated quote. Nonmarketable
LIMIT buys hold cash and nonmarketable LIMIT sells reserve inventory. Open
Orders can be cancelled or modified by account-scoped actions. The dashboard
shows open and historical Orders, cancellation and eligible LIMIT modification
controls, rejection reasons, and Execution details. This is a simulated
execution engine; it has no exchange order queue or background matching loop.

## Market Data

`lib/market-data/` defines a replaceable `MarketDataProvider` and a
`DeterministicMarketDataSimulator`. Its 20-Instrument catalog is ensured in
MongoDB using insert-only upserts. Prices are bounded and tick-aligned, and
quotes, OHLC candles, and five-level depth are reproducible for a supplied
time. The values are simulated and are not exchange prices.

The authenticated GET endpoints are `/api/market/instruments`,
`/api/market/quotes`, `/api/market/ohlc`, and `/api/market/depth`. Each
resolves the session and active Account before returning JSON; API requests
receive JSON `401` responses rather than route redirects. Input validation
returns `400`, and unknown or halted instruments return `404`.

The dashboard Watchlist and index strip poll the simulated quote endpoint.
Prices remain deterministic simulator output, not live exchange prices.

## Realtime

Realtime infrastructure is Missing. The browser timer is not a realtime
Market Data implementation. A future simulator or provider must define quote
ownership, update delivery, cleanup, reconnection, and error behavior.

## Portfolio

The trading service updates legacy dashboard fields and target fields on
Holdings and Positions. `lib/portfolio/service.ts` reads account-owned
Holdings, open and reconstructed closed MIS Positions, Orders, Executions,
Funds, and Ledger Entries. It derives server quote valuations and cash/margin
reconciliation. Closed MIS cycles are reconstructed from scoped Execution
history because a fully closed Position row is removed by the trade service.
The portfolio flow is:

```text
Order -> Execution -> Ledger Entry -> Funds -> Position/Holding -> Analytics
```

## Personal Command Center

The Command Center is Planned. It should consume trustworthy Account,
Portfolio, Journal Entry, Goal, Trading Rule, Alert, and Analytics data. It
must not be implemented as a second source of truth for trading state.

## AI

The AI Assistant is Planned. It should operate above structured user-owned
trading history and explain patterns, reviews, and rule adherence. It must not
be authoritative for balances, Position quantities, Order status, or Execution
state.

## Target Architecture

The near-term target remains a modular monolith:

```text
Next.js
  |-- route groups and UI
  |-- verified session and Account boundary
  |-- domain modules for trading and portfolio
  |-- Server Actions or route handlers where justified
  v
MongoDB
```

The target domain flow is:

```text
User -> Account -> Order -> Execution -> Ledger Entry -> Portfolio
                                                     |-> Position
                                                     |-> Holding
                                                     v
                                      Journal / Goals / Rules / Alerts
                                                     v
                                           Command Center -> AI Assistant
```

Introduce separate services only when broker, Market Data, Realtime, or
background-processing requirements justify them. Do not introduce
microservices as a prerequisite for the MVP.

## Architectural Principles

- The server is authoritative for identity, authorization, pricing, Funds,
  Positions, Holdings, and Execution state.
- Every Account-owned record is scoped to the authenticated Account.
- Order intent and Execution history remain separate concepts.
- Financial mutations must preserve consistent state and remain auditable.
- UI components collect input and render state; domain logic stays server-side.
- Personal intelligence depends on trustworthy trading history.

## Migration Path

1. **Complete:** adopt Next.js 16 `proxy.ts` routing and consolidate the
   dashboard shell.
2. **Complete:** centralize JWT verification, require an explicit secret, and
   resolve the authenticated User and Account.
3. **Complete in application code:** scope Fund, Order, Position, and Holding
   queries and mutations to `accountId`; backfill existing documents before
   restoring their dashboard visibility.
4. **Phase 4 Part 1 complete:** add Instrument, Execution, Ledger Entry, and
   Watchlist schemas; backward-compatible target fields and indexes; and the
   deterministic Market Data provider and authenticated API.
5. **Phase 4 Part 2 complete:** validate server-side Orders, price from the
   deterministic simulator, and write Executions, signed Ledger Entries,
   Funds, Positions, and Holdings in one transaction where supported.
6. **Phase 5 complete:** wire persistent Watchlist, simulated quote polling,
   Order lifecycle controls, account portfolio views, and Funds actions to the
   server services.
7. Backfill legacy Account-owned portfolio records and legacy Funds without
   opening Ledger Entries before relying on complete historical reconciliation.
8. Add Journal, Analytics, Command Center, and AI capabilities after the
   trading data is trustworthy.

## Trading Accounting

All cash values use INR rounded to paise. Ledger amounts are signed: deposits
and order releases are positive; withdrawals, order holds, buy debits, and
fees are negative; sell credits are positive; adjustments retain their sign.
`REALIZED_PNL` records `(fillPrice - averageCost) * quantity` but is excluded
from cash reconciliation because sale proceeds and fees already settle cash.
`availableCash` reconciles to the sum of cash-impacting entries;
`usedMargin` reconciles to the negated sum of `ORDER_HOLD` and
`ORDER_RELEASE` entries.
Simulated fees use brokerage at 0.03% capped at ₹20 plus a 0.01% statutory
estimate, rounded to paise.

Financial writes use MongoDB transactions. A standalone MongoDB server is
allowed to use a warned non-atomic fallback only in development and test;
production throws if transactions are unsupported. The development fallback
is intended for local iteration, not production accounting guarantees.
Fund deltas use MongoDB update pipelines that round resulting balances to
paise. The integration gate checks rollback, Account scoping, Ledger
reconciliation, and append-only behavior against a replica set.
