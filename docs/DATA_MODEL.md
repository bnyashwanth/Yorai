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
| Fund | `accountId`, legacy `userId`, `availableMargin`, `usedMargin`, `availableCash`, `openingBalance`, `payin`, timestamps. Reads are Account-scoped. | Partial |
| Order | `accountId`, legacy `userId`, `name`, `qty`, `price`, `mode`, `status`, `product`, `exchange`, timestamps. No Execution reference. | Partial |
| Position | `accountId`, legacy `userId`, `product`, `name`, `qty`, `avg`, `price`, `net`, `day`, `isLoss`, timestamps. Mutated by the trade action. | Partial |
| Holding | `accountId`, legacy `userId`, `name`, `qty`, `avg`, `price`, `net`, `day`, timestamps. Reads are Account-scoped; new Orders do not update it. | Partial |

New Fund, Order, Position, and Holding documents require an indexed
`accountId`. The legacy `userId` field remains for compatibility with the
existing Fund unique index and old records; authorization and portfolio reads
use `accountId`. Existing Order, Position, and Holding documents still need a
one-time ownership backfill. Relationships are implicit through stock `name`;
there is no Instrument reference, Execution model, Ledger Entry model, or
transaction definition.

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

## Order

An Order is what the User requested.

```text
Order
  _id
  accountId
  instrumentId
  side: BUY | SELL
  quantity
  orderType: MARKET | LIMIT | STOP | STOP_LIMIT
  limitPrice
  triggerPrice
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
  quantity
  price
  fees
  executedAt
  source: SIMULATOR | BROKER
  metadata
```

Average execution price must be derived from Executions, not accepted from the
browser.

## Position and Holding

A Position represents current trading exposure. A Holding represents longer-
lived owned inventory where product semantics require that distinction.

```text
Position
  _id, accountId, instrumentId, product, quantity, averagePrice
  realizedPnL, unrealizedPnL, lastPrice, openedAt, updatedAt

Holding
  _id, accountId, instrumentId, quantity, averageCost, currentPrice
  marketValue, realizedPnL, unrealizedPnL, updatedAt
```

Both are derived from Executions and must not become unrelated sources of
truth for the same quantity.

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
Order, Execution, Position, Holding, Fund, Ledger Entry,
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

## Migration Order

1. **Application code complete:** add Account ownership to current trading
   records. Backfill existing documents by mapping each record's legacy
   `userId` to that User's active primary Account before restoring visibility.
2. Introduce Instrument references.
3. Define Order fields and legal statuses.
4. Add Execution records.
5. Add Ledger Entries and accounting events.
6. Rebuild Position updates from Executions.
7. Reconcile Holdings and update dashboard queries.
8. Add personal intelligence entities after the trading foundation is stable.

Do not perform a destructive migration until the development database and seed
workflow are understood.
