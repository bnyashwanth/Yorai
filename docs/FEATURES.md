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
| Signup and login | Partial | Server Actions, bcrypt hashes, JWT cookie; verification is incomplete. |
| Logout | Present | Server Action clears the session cookie. |
| Dashboard routes | Partial | Overview, Orders, Holdings, Positions, Funds, Apps, Profile. |
| Orders | Partial | Orders can be displayed and a simulated action can create them. |
| Positions | Partial | A trade action mutates Positions, without ownership or full validation. |
| Holdings | Partial | Seeded Holdings are displayed but are not updated by new Orders. |
| Funds | Partial | A global Fund record is displayed and mutated by the action. |
| Charts | Partial | Holdings chart uses Chart.js; historical Market Data is absent. |
| Support | Partial | UI exists; ticket persistence is not confirmed. |

## Simulated Features

| Feature | Status | Limitation |
| --- | --- | --- |
| Watchlist prices | Simulated | Hardcoded instruments and browser-side random drift. |
| Indices | Simulated | Values are hardcoded or locally simulated. |
| Order fills | Simulated | Orders are marked completed without an Execution layer. |
| Portfolio history | Simulated | Seed data is not a complete accounting history. |
| Profile data | Simulated | Dashboard profile values are hardcoded. |

## Broken Features

| Feature | Status | Reason |
| --- | --- | --- |
| Production build | Broken | Both `middleware.ts` and `proxy.ts` are present. |
| Legacy order API path | Broken | `BuyActionWindow.tsx` calls `/api/orders`, but no route handler exists. |
| Multi-user trading data | Broken | Fund, Order, Position, and Holding data is global. |
| Dashboard composition | Broken | Parent and nested layouts can duplicate terminal UI. |

## Missing Features

- Verified session parsing and Account ownership.
- Instrument catalog and functional search/filtering.
- Execution and fill records.
- Ledger Entries and atomic portfolio accounting.
- Order cancellation, modification, and complete lifecycle handling.
- Server-authoritative quotes, historical OHLC, Realtime, and market depth.
- Consistent Holdings, Positions, Funds, and P&L derived from Executions.
- Functional notifications, support tickets, Funds actions, and profile data.
- Test infrastructure and automated authorization/accounting coverage.

## MVP

The first reliable MVP should include:

- Verified sessions and Account-scoped data.
- A deterministic server-side Market Data simulator.
- Instrument search and a usable Watchlist.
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