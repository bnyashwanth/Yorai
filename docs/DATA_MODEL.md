# Yorai Data Model

## Purpose

This document separates the current repository models from the proposed
domain model. Current schemas describe what exists today. Target schemas are
proposed and must not be treated as implemented.

See [PROJECT_RECOVERY.md](PROJECT_RECOVERY.md) for the forensic model
inventory and [ARCHITECTURE.md](ARCHITECTURE.md) for data flow.

## Current Models

The repository currently contains these Mongoose models:

| Model | Current fields and behavior | Status |
| --- | --- | --- |
| User | `name`, unique `email`, password, timestamps. Passwords are expected to be bcrypt hashes. | Partial |
| Account | `userId`, `name`, `type`, `baseCurrency`, `status`, timestamps. Signup creates an active simulated Account. | Present |
| Instrument | Platform catalog with unique symbol, exchange/type, currency, base price, tick/lot sizes, and status. | Present |
| Fund | `accountId`, legacy `userId`, cash/margin balances, `payout`, `realizedPnL`, `charges`, timestamps. Reads are Account-scoped. | Partial |
| Order | Legacy fields remain; target Instrument, symbol, side, quantity/fill, reserved quantity/amount, order type, execution price, rejection, and submission fields are written by the trading service. | Present; dashboard includes lifecycle controls and executions |
| Execution | Account-owned simulated fill record with Order/Instrument references, symbol, side, quantity, price, fees, source, and execution time. | Present; simulated |
| Position | Legacy fields remain and are synchronized with target Instrument, symbol, quantity, reservation, average price, P&L, and last price fields by MIS fills. | Present; dashboard uses account-scoped valuations and Execution history |
| Holding | Legacy fields remain and are synchronized with target Instrument, symbol, quantity, reserved quantity, average cost, current price, market value, and P&L fields by CNC fills. `reservedQuantity` defaults to zero. | Present; dashboard uses account-scoped valuations |
| LedgerEntry | Account-owned signed financial event with polymorphic reference, immutable creation time, and append-only writers. | Present |
| Watchlist | One Account-owned list of Instrument references. | Present |

New Account-owned trading records require `accountId`; the legacy `userId`
fields and dashboard-facing Order/Position/Holding fields remain during the
transition. Unique Instrument/Position/Holding/Fund indexes prevent duplicate
records. Position and Holding uniqueness filters require an ObjectId
`instrumentId`, so legacy records without one do not conflict. Existing Order,
Position, and Holding documents still need a one-time ownership and
Instrument-reference backfill before they can participate in the new flow.

## Target Domain Relationship

```text
User
  -> Account
      -> Order
          -> Execution
              -> Ledger Entry
                  -> Funds
                  -> Position / Holding
                      -> Analytics
      -> Journal Entry / Trade Thesis / Goal / Trading Rule / Alert / Workspace
```

The User-to-Account relationship is implemented. A single simulated Account
per User is provisioned initially; retaining `accountId` keeps future broker
support possible.

## User

Represents application identity.

```text
User
  _id
  name
  email
  passwordHash
  preferences
  createdAt
  updatedAt
```

Rules: email is unique, passwords are never stored in plaintext, and identity
comes from a verified server session rather than client input.

## Account

Represents a User-owned trading boundary.

```text
Account
  _id
  userId
  name
  type: SIMULATED | BROKER
  baseCurrency
  status: ACTIVE | SUSPENDED | CLOSED
  createdAt
  updatedAt
```

The initial implementation should support `SIMULATED` only unless a broker
decision is made explicitly.

## Instrument

Represents a tradable asset shared by Accounts.

```text
Instrument
  _id
  symbol
  name
  exchange
  type
  currency
  tickSize
  lotSize
  status
  createdAt
  updatedAt
```

Instrument is platform data; it does not need `accountId`.

The current default catalog contains 18 equities and the `NIFTY 50` and
`SENSEX` indices. The catalog is shared with development seed scripts and
inserted with non-destructive upserts. Catalog `basePrice` values are simulator
inputs, not live exchange prices.

## Order

An Order is what the User requested.

```text
Order
  _id
  accountId
  instrumentId
  symbol
  side: BUY | SELL
  quantity
  filledQuantity
  reservedQuantity
  reservedAmount
  orderType: MARKET | LIMIT | STOP | STOP_LIMIT
  limitPrice
  triggerPrice
  averageExecutionPrice
  rejectionReason
  product
  exchange
  status
  submittedAt
  updatedAt
  metadata
```

Suggested statuses are `CREATED`, `OPEN`, `PARTIALLY_FILLED`, `FILLED`,
`CANCELLED`, and `REJECTED`.

## Execution

An Execution is what actually filled. One Order may have multiple Executions.

```text
Execution
  _id
  accountId
  orderId
  instrumentId
  symbol
  side: BUY | SELL
  quantity
  price
  fees
  executedAt
  source: SIMULATOR | BROKER
  metadata
```

Average execution price must be derived from Executions, not accepted from the
browser.

The trading service writes an Execution for each immediate simulated fill.
An open LIMIT Order has no Execution until a modification crosses the current
server quote. There is no background matcher or exchange connection.

## Position and Holding

A Position represents current trading exposure. A Holding represents longer-
lived owned inventory where product semantics require that distinction.

```text
Position
  _id, accountId, instrumentId, symbol, product, quantity, reservedQuantity, averagePrice
  realizedPnL, unrealizedPnL, lastPrice, openedAt, updatedAt

Holding
  _id, accountId, instrumentId, symbol, quantity, reservedQuantity, averageCost, currentPrice
  marketValue, realizedPnL, unrealizedPnL, updatedAt
```

Both are derived from Executions and must not become unrelated sources of
truth for the same quantity.

The trading service writes both target fields and legacy display fields. CNC
Orders update Holdings; MIS Orders update Positions. Sells can use only
unreserved quantity. The dashboard reads account-scoped service DTOs and uses
the deterministic simulator to value open inventory. Fully closed MIS rows
are reconstructed from the Account's MIS Order executions because the active
Position is removed after the close.

## Fund and Ledger Entry

Fund represents current Account financial state. Ledger Entry preserves the
history of financial changes.

```text
Fund
  _id, accountId, availableCash, usedMargin, availableMargin
  openingBalance, payin, payout, realizedPnL, charges, updatedAt

LedgerEntry
  _id, accountId, type, amount, currency
  referenceType, referenceId, description, createdAt
```

Possible Ledger Entry types include `DEPOSIT`, `WITHDRAWAL`, `ORDER_HOLD`,
`ORDER_RELEASE`, `TRADE_DEBIT`, `TRADE_CREDIT`, `FEE`, `REALIZED_PNL`, and
`ADJUSTMENT`.

`LedgerEntry` is append-only at the Mongoose model boundary and has an
immutable `createdAt`. New simulated accounts receive an opening DEPOSIT
entry matching their initial paper cash. Trading and Funds services append
entries with these signed amounts:

| Type | Signed amount | Counts toward available cash |
| --- | --- | --- |
| `DEPOSIT` | `+amount` | Yes |
| `WITHDRAWAL` | `-amount` | Yes |
| `ORDER_HOLD` | `-reservedAmount` | Yes |
| `ORDER_RELEASE` | `+releasedAmount` | Yes |
| `TRADE_DEBIT` | `-buyNotional` | Yes |
| `TRADE_CREDIT` | `+sellNotional` | Yes |
| `FEE` | `-fees` | Yes |
| `ADJUSTMENT` | signed | Yes |
| `REALIZED_PNL` | `(fillPrice - averageCost) * quantity` | No |

The reconciliation formulas are `Fund.availableCash = sum(cash-impacting
LedgerEntry.amount)` and `Fund.usedMargin = -sum(ORDER_HOLD.amount +
ORDER_RELEASE.amount)`. Realized P&L is an audit event and is not added to cash a
second time.

## Watchlist

The current `Watchlist` schema stores one Account-owned list of Instrument
ObjectIds. A unique `accountId` index allows one list per Account. Server
Actions initialize a default list from the equity catalog, search active
equities, and add/remove Instrument references. The client polls authenticated
simulated quotes; quote and Watchlist state are not authoritative client data.

## Deterministic Market Data

The `MarketDataProvider` contract returns quotes, OHLC candles, five-level
market depth, and Instrument summaries. The server simulator derives bounded,
tick-aligned values from the Instrument's symbol, base price, and time bucket.
An explicit time produces repeatable data. The provider is simulated and does
not connect to an exchange or broker.

Authenticated GET routes expose Instrument search, quotes, OHLC, and depth.
They resolve the session and active Account for authorization; Market Data
itself remains platform-level data and is not duplicated per Account.

## Personal Trading Intelligence

These target entities depend on trustworthy Account data:

```text
TradeThesis: accountId, instrumentId, orderId, thesis, setup, riskPlan, status
JournalEntry: accountId, trade reference, content, emotions, rules, review
Goal: accountId, type, target, currentValue, dates, status
TradingRule: accountId, condition, severity, action, enabled
Alert: accountId, type, instrumentId, condition, threshold, enabled
Workspace: accountId, layout, widgets, watchlists, settings
```

These entities are Planned and do not exist in the current repository.

## Validation and Ownership Rules

The server must validate Account ownership, Instrument validity, side,
quantity, price, Order type, product, exchange, available Funds, and Position
availability. The browser must not determine User identity, final price,
available balance, Position ownership, or Order authorization.

Every Account-owned document must include a reliable ownership boundary:

```text
Order, Execution, Position, Holding, Fund, Ledger Entry, Watchlist,
Trade Thesis, Journal Entry, Goal, Trading Rule, Alert, Workspace
```

## Accounting Flow

```text
Order
  -> Execution
  -> Ledger Entry
  -> Fund update
  -> Position / Holding update
  -> Portfolio metrics
```

Related financial writes should be one logical operation using a transaction
or another explicit consistency strategy supported by the deployment.

The test suite starts an isolated single-node `wiredTiger` replica set and
exercises transaction commit and rollback. Integration coverage checks Account
isolation, session-token rejection, cash and margin reconciliation,
execution-derived inventory and P&L, sell reservations, order modification,
and the Mongoose append-only Ledger hooks. Existing local documents without
ownership or ledger baselines still require a deliberate migration; test
setup never uses the configured developer database.

## Migration Order

1. **Application code complete:** add Account ownership to current trading
   records. Backfill existing documents by mapping each record's legacy
   `userId` to that User's active primary Account before restoring visibility.
2. **Part 1 complete:** add the platform Instrument catalog, references and
   backward-compatible target fields, plus Execution, LedgerEntry, and
   Watchlist schemas.
3. **Part 1 complete:** establish the deterministic server Market Data
   provider and authenticated read-only API routes.
4. **Part 2 complete:** validate and execute simulated MARKET/LIMIT Orders;
   append Executions and signed Ledger events; update Funds and inventory;
   support scoped cancellation and modification; and expose Funds actions.
5. **Phase 5 complete:** connect dashboard controls and views to Account-scoped
   services, persistent Watchlists, simulated quotes, and the Funds Ledger.
6. Backfill legacy Fund opening balances and Account-owned Order, Position,
   and Holding rows before relying on complete historical reconciliation.

Do not perform a destructive migration until the development database and seed
workflow are understood.
