# Yorai Features

## Purpose

This document inventories product functionality by implementation status. It
does not convert target or planned capabilities into current features.
Repository facts are detailed in [PROJECT_RECOVERY.md](PROJECT_RECOVERY.md).

## Product Definition

Yorai is **Complete Trading Terminal + Personal Trading Intelligence**.

Its tagline is **Your personal trading command center.**

The intended product loop is:

```text
Discover -> Research -> Decide -> Execute -> Monitor -> Review -> Learn
```

## Status Vocabulary

| Status | Meaning |
| --- | --- |
| Present | A meaningful implementation exists. |
| Partial | Some implementation exists, but important behavior is incomplete. |
| Simulated | Demo behavior exists without real provider or execution infrastructure. |
| Broken | Present but unusable or blocked in the current repository. |
| Missing | No implementation was found. |
| Planned | Intended future capability, not current functionality. |

## Current Features

| Area | Status | Current evidence |
| --- | --- | --- |
| Marketing site | Present | Home, About, Products, Pricing, Support, Login, Signup routes. |
| Signup and login | Present | Validated Server Actions, bcrypt hashes, expiring JWTs with explicit `JWT_SECRET`, and active Account provisioning. |
| Logout | Present | Server Action clears the session cookie. |
| Dashboard routes | Present | Overview, Orders, Holdings, Positions, Funds, Apps, and Profile use the authenticated terminal shell. |
| Dashboard shell | Present | Dashboard routes share one terminal layout with navigation and Watchlist. |
| Account ownership | Partial | New dashboard reads and trade writes are scoped to the authenticated `accountId`; pre-existing records still need a backfill. |
| Orders | Present (Simulated) | Server-priced MARKET/LIMIT Orders, open/history views, cancellation, modification, rejection reasons, and Execution details are account-scoped. |
| Positions | Present (Simulated) | Account-scoped MIS positions use simulated quotes; closed MIS cycles are reconstructed from scoped Executions. |
| Holdings | Present (Simulated) | Account-scoped CNC holdings use server quote valuation and P&L calculations. |
| Funds | Present (Simulated) | Deposit and withdrawal controls, recent append-only Ledger Entries, cash/margin reconciliation, and account-scoped balances are connected. |
| Watchlist | Present (Simulated) | Per-Account Instrument list with a default catalog, search/add/remove actions, and simulated quote polling. |
| Instrument catalog | Present | Shared 18-equity and two-index catalog is ensured in MongoDB without overwriting existing entries. |
| Market Data API | Present (Simulated) | Authenticated Instrument search, quote, OHLC, and five-level market-depth routes use a replaceable server provider. |
| Execution and Ledger | Present (Simulated) | Immediate fills create Executions; signed append-only Ledger Entries record cash and realized P&L. |
| Automated backend coverage | Present | 20 unit tests and 11 database-backed integration tests cover sessions, Account isolation, order lifecycle, Ledger reconciliation, append-only writes, and replica-set transactions. |
| Charts | Partial | Holdings chart uses Chart.js; historical Market Data is absent. |
| Support | Partial | UI exists; ticket persistence is not confirmed. |

## Simulated Features

| Feature | Status | Limitation |
| --- | --- | --- |
| Watchlist prices | Simulated | Quotes poll the deterministic server simulator; they are not exchange prices. |
| Indices | Simulated | Dashboard `NIFTY 50` and `SENSEX` values poll the deterministic server simulator. |
| Order fills | Simulated | Marketable Orders fill at deterministic server quotes; resting LIMIT Orders hold funds or reserve shares until modified or cancelled. There is no background matching loop or exchange. |
| Portfolio history | Simulated | Seed data is not a complete accounting history. |
| Profile data | Present | Profile shows the authenticated User and active Account details. |

## Known Limitations

| Feature | Status | Reason |
| --- | --- | --- |
| Legacy portfolio visibility | Partial | Existing Order, Position, and Holding documents without `accountId` need a deliberate backfill. |
| Legacy Fund reconciliation | Partial | Existing Funds with no opening Ledger Entry need a one-time append-only opening adjustment before full historical reconciliation. |

## Missing Features

- One-time backfill of legacy trading records to an Account.
- Realtime/exchange Market Data; the current quote, OHLC, and depth API is simulated.
- Functional notifications and support tickets.
- One-time append-only ledger baseline and Account ownership backfills for legacy local MongoDB documents.

## MVP

The first reliable MVP should include:

- Verified sessions and Account-scoped data.
- A deterministic server-side Market Data simulator.
- Instrument search and a persistent, Account-owned Watchlist.
- Validated MARKET and LIMIT Orders.
- Order lifecycle and separate Executions.
- Consistent Funds, Positions, Holdings, P&L, and Ledger Entries.
- Order history and cancellation for eligible Orders.
- Tests for authentication, authorization, trading, and accounting.

## V1

After the trading foundation is reliable, build the personal layer:

- Journal Entries linked to Orders or Executions.
- Trade Theses, Goals, and Trading Rules.
- Derived trading and behavioral Analytics.
- Alerts, Market Radar, and a Personal Command Center.
- Research workspace and user-owned notes.

## V2

Only after V1 data is trustworthy, consider:

- AI Assistant grounded in user-owned history.
- Trade Replay and behavioral insights.
- Custom Workspaces and advanced research.
- Broker and external service integrations.
- More advanced notifications and recommendations.

## Feature Dependencies

```text
Authentication
  -> Account ownership
  -> trading data model
  -> Order and Execution
  -> accounting
  -> Portfolio
  -> Market Data
  -> Trading Terminal
  -> Journal Entry and Trade Thesis
  -> Analytics
  -> Command Center
  -> AI Assistant
```

Do not present the AI Assistant, broker integration, or advanced
intelligence as current functionality.
