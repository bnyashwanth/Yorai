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
  |-- browser-side watchlist simulation
  v
Next.js App Router
  |-- Server Components
  |-- Client Components
  |-- Server Actions
  v
Mongoose -> MongoDB
```

There is no general REST API layer, broker integration, external Market Data
provider, WebSocket server, Execution service, or background job system.
Authenticated Market Data route handlers and a deterministic server-side
simulator provide the internal Market Data boundary.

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
  actions/                  Authentication and trade Server Actions
components/                 Shared marketing and dashboard UI
features/                   Incomplete watchlist feature pieces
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

Dashboard pages query MongoDB during server rendering. `WatchList.tsx` and
the active order modal are Client Components. The watchlist stores hardcoded
symbols and prices locally and applies random drift on a three-second timer.
The authenticated `/api/market/*` handlers provide a separate server-side
simulated data boundary; the existing watchlist UI has not been rewired to it.
Server state is not cached through React Query or an equivalent library.

## Client State

Zustand currently stores selected symbol, selected order type, and order modal
state. It is not authoritative for authentication, Account data, Orders,
Executions, Positions, Holdings, Funds, or Market Data.

## Server Actions

`app/actions/auth.ts` contains signup, login, and logout. It validates inputs,
hashes passwords, provisions an Account and Account-scoped Fund, signs expiring
JWTs, and sets the HTTP-only `yorai_session` cookie. `lib/auth/session.ts`
verifies the token, resolves the User, and requires an active Account before
protected data access.

`app/actions/trade.ts` contains `placeOrderAction`. It resolves the active
Account before reading or writing Fund, Order, or Position records and
revalidates dashboard paths. Pricing and accounting remain simulated and
incomplete: the action still uses client-provided prices, marks Orders
completed immediately, and does not create an Execution or Ledger Entry.

## Database Layer

The current model set includes `User`, `Account`, `Instrument`, `Fund`,
`Order`, `Execution`, `Position`, `Holding`, `LedgerEntry`, and `Watchlist`.
The simulator inserts missing default Instruments without overwriting
existing catalog entries. Fund, Order, Position, Holding, Execution,
LedgerEntry, and Watchlist schemas carry Account ownership. The execution and
accounting models are not yet written by the trade action. Legacy records
still need an explicit backfill before they appear under Account-scoped reads.

## Authentication

The current flow stores an expiring JWT in an HTTP-only `yorai_session` cookie.
`proxy.ts` verifies its HS256 signature, expiry, and required claims for route
redirects. The server-only session module then resolves the User and active
Account in MongoDB. `JWT_SECRET` is required; there is no fallback. Server
Actions and Server Components enforce the DB-backed Account check themselves.

## Authorization

Dashboard data loaders and the trade Server Action derive the current User and
active Account on the server and scope Fund, Order, Position, and Holding
operations by `accountId`. Client input cannot select an Account. Existing
documents without `accountId` remain inaccessible until migrated.

## Trading Flow

The current flow is:

```text
Watchlist symbol
  -> Zustand modal state
  -> Order modal form
  -> placeOrderAction
  -> Account-scoped Fund mutation
  -> Order create
  -> Position mutation
  -> path revalidation
```

Orders are marked completed immediately. There is no separate Execution,
matching process, cancellation flow, modification flow, atomic accounting, or
server-authoritative quote lookup. Holdings are not updated by new orders.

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

The current Watchlist UI still uses its browser-side random timer. Connecting
it to the new API is deferred to Phase 5.

## Realtime

Realtime infrastructure is Missing. The browser timer is not a realtime
Market Data implementation. A future simulator or provider must define quote
ownership, update delivery, cleanup, reconnection, and error behavior.

## Portfolio

Current Holdings are seeded and read-only from the trade action. Positions and
Funds are mutated separately from Orders, so the dashboard can become
inconsistent. The target portfolio flow is:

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
5. **Phase 4 Part 2 pending:** write Orders, Executions, Ledger Entries, Funds,
   Positions, and Holdings as one consistent server-authoritative operation.
6. Complete terminal workflows, then add Journal, Analytics, Command Center,
   and AI capabilities.
