# Yorai Roadmap

## Purpose

This roadmap sequences work from the verified repository baseline toward a
reliable trading terminal and then Personal Trading Intelligence. It is
dependency-driven. See [FEATURES.md](FEATURES.md) for status and
[DATA_MODEL.md](DATA_MODEL.md) for the target domain model.

## Sequence

```text
Understand
  -> Stabilize
  -> Secure
  -> Establish Ownership
  -> Build Trading Foundation
  -> Complete Trading Terminal
  -> Build Personal Intelligence
  -> Build Command Center
  -> Add AI
  -> Production Hardening
```

## Phase 0: Understand

**Goal:** Establish a reproducible baseline.

Tasks:

- Install dependencies and confirm environment variables.
- Reproduce the build and lint results.
- Inspect both route guards and both dashboard layouts.
- Confirm MongoDB and seed behavior.
- Identify active, legacy, and incomplete components.

**Exit criteria:** Current behavior, blockers, database prerequisites, and
quality-check results are documented.

**Do not build yet:** broker integration, AI, or a wholesale UI rewrite.

## Phase 1: Stabilize

**Goal:** Make the current application structurally coherent.

**Status:** Complete (2026-11-30).

- Choose one supported route-guard convention.
- Consolidate the overlapping dashboard layouts.
- Remove or reconnect the legacy `/api/orders` consumer after checking
  references.
- Resolve build and lint failures.

**Exit criteria:** `npm run build` and `npm run lint` pass, and there is one
predictable dashboard shell.

## Phase 2: Secure

**Goal:** Establish a server-authoritative security boundary.

**Status:** Complete (2026-11-30).

- Centralize session parsing and JWT signature/expiry validation.
- Require an explicit production secret; remove the fallback secret.
- Validate Server Action input on the server.
- Resolve the authenticated User and Account in server code.

**Exit criteria:** A forged, stale, or missing session cannot access protected
data, and action authorization does not depend on client values.

## Phase 3: Establish Ownership

**Goal:** Prevent users from sharing one global paper account.

**Status:** Application paths complete (2026-11-30); existing local portfolio
documents still require an Account ownership backfill.

- Add an Account relationship to Fund, Order, Position, and Holding.
- Scope every read and mutation to the authenticated Account.
- Update seed scripts to create explicit development Accounts.
- Avoid destructive seeding unless deliberately requested.

**Exit criteria:** Users can only read and mutate their own Account data.

## Phase 4: Build Trading Foundation

**Goal:** Make simulated trading financially consistent.

**Status:** Complete (2026-12-01). Part 1 established the trading models and
simulated Market Data boundary; Part 2 added server-authoritative execution,
accounting, Funds actions, and Order lifecycle services.

- **Part 1 complete:** define the Instrument catalog, Execution and Ledger
  Entry schemas, backward-compatible Order/Position/Holding/Fund fields, and
  Account Watchlist schema.
- **Part 1 complete:** provide deterministic server Market Data and
  authenticated read-only Instrument, quote, OHLC, and depth API routes.
- **Part 2 complete:** validate MARKET and LIMIT Orders on the server and
  price them from the deterministic simulator.
- **Part 2 complete:** apply Execution, Funds, Position/Holding, and signed
  Ledger Entry changes in one MongoDB transaction where supported.
- **Part 2 complete:** reject invalid or underfunded Orders, reserve cash or
  sell inventory for resting LIMIT Orders, and support scoped cancellation and
  modification.
- **Part 2 complete:** expose Account-scoped deposit and withdrawal actions.

**Exit criteria:** An Order produces a traceable Execution and consistent
Funds, Position or Holding, P&L, and Ledger state. Met for new server Orders;
existing local Fund history and portfolio ownership still need backfills.

## Phase 5: Complete Trading Terminal

**Goal:** Connect the reliable foundation to the dashboard workflow.

**Status:** Complete (2026-12-01). The terminal uses Account-scoped portfolio
services and persistent Watchlist actions with deterministic simulated quotes.

- Persist Account-owned Watchlists and implement the Instrument search UI.
- Connect the dashboard Watchlist UI to the existing catalog and Market Data
  API.
- Complete Order ticket validation and confirmation.
- Add open Order history, cancellation, modification, and Execution details.
- Derive Holdings, Positions, Funds, exposure, and P&L from authoritative
  Account data.
- Connect the Funds page to its deposit and withdrawal actions.

**Exit criteria:** Met for the simulated terminal. A user can search and manage
a Watchlist, place an Order, inspect Executions and portfolio state, and
manage eligible Orders. Unit and database-backed integration tests now cover
the auth boundary, Account isolation, order lifecycle, accounting
reconciliation, append-only Ledger behavior, and replica-set transactions.
Real market data remains future work.

## Phase 6: Personal Intelligence

**Goal:** Capture the user's decision process.

**Status:** Planned.

- Add Journal Entries linked to trading events.
- Add Trade Theses, Goals, and Trading Rules.
- Add derived Analytics such as P&L, win rate, drawdown, and rule adherence.

**Exit criteria:** Yorai can explain a user's trading history, not only render
raw Orders and Positions.

## Phase 7: Command Center

**Goal:** Prioritize what matters to the user now.

**Status:** Planned.

- Aggregate Portfolio changes, open risk, Orders, Alerts, rules, Journal
  tasks, Goals, and Market Radar signals.
- Add daily and weekly review views.
- Keep the Command Center read-oriented over authoritative domain data.

**Exit criteria:** The user can understand important personal context without
opening every individual trading page.

## Phase 8: AI

**Goal:** Add explanation and review over structured personal data.

**Status:** Planned.

- Ground the AI Assistant in Account-owned Orders, Executions, Journal
  Entries, Theses, Goals, Rules, and Analytics.
- Add Trade Replay and behavioral analysis only when history supports it.
- Keep AI advisory; structured application data remains authoritative.

**Exit criteria:** AI assists review and learning without becoming a generic
stock picker or source of financial state.

## Phase 9: Production Hardening

**Goal:** Prepare the system for real users and future integrations.

**Status:** Partial. Unit and replica-set-backed integration coverage is
implemented; production observability and operational hardening remain.

- Add browser-level end-to-end tests for critical user flows.
- Add structured logs, error tracking, metrics, and audit trails.
- Add rate limiting, retry behavior, and database monitoring.
- Document deployment, secrets, and Realtime behavior.
- Add broker or external Market Data adapters only after the internal model
  is stable.

**Exit criteria:** Security, reliability, observability, and recovery behavior
are tested and documented.

## What Not to Build Yet

Before the trading foundation is complete, do not prioritize AI, Trade Replay,
complex Workspaces, broker integrations, advanced indicators, social features,
microservices, or recommendation engines.

## Priority

1. Security and data integrity.
2. Build and runtime stability.
3. Core trading behavior.
4. Portfolio correctness.
5. Market Data.
6. User experience.
7. Personal intelligence.
8. AI and advanced integrations.
