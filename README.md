# Yorai

Yorai is a Zerodha-inspired multi-tenant paper trading terminal built with Next.js 16 App Router, TypeScript, Mongoose 9, and MongoDB. It provides an authenticated, account-scoped dashboard for deterministic simulated market data and paper order workflows.

## Engineering Highlights

- JWT sessions require an explicit `JWT_SECRET`; protected server entry points resolve the User and active Account from MongoDB.
- Trading reads and writes are scoped to `accountId`; browser supplied prices and ownership IDs are not trusted.
- A replaceable `MarketDataProvider` supplies deterministic server quotes. These prices are simulations, not exchange data.
- Marketable orders write `Order -> Execution -> append-only LedgerEntry -> Fund/Position/Holding` in a MongoDB transaction. Resting limit orders reserve cash or inventory until cancellation or modification.
- The quality gate includes 20 unit tests and 11 database-backed integration tests. The integration suite uses an isolated MongoDB replica set and verifies transaction rollback.

## System Architecture

```mermaid
flowchart LR
  Browser --> Proxy["Next.js proxy.ts<br/>JWT route redirects"]
  Proxy --> Public["Public pages"]
  Proxy --> Protected["Server Components<br/>Server Actions<br/>Market API routes"]
  Protected --> Session["lib/auth/session.ts<br/>JWT + User + active Account"]
  Session --> Portfolio["Portfolio services"]
  Session --> Trading["Trading, Funds,<br/>Watchlist services"]
  Portfolio --> Mongoose["Mongoose models"]
  Trading --> Mongoose
  Trading --> Market["Deterministic<br/>MarketDataProvider"]
  Market --> Instruments["Instrument catalog"]
  Mongoose --> Mongo[("MongoDB")]
  Instruments --> Mongo
```

`proxy.ts` performs lightweight signature and expiry checks for route redirects. The server session module is the authoritative boundary: it verifies the token, loads the User, and resolves the active Account before protected data access.

## Data Model

```mermaid
erDiagram
  User ||--o{ Account : owns
  Account ||--|| Fund : has
  Account ||--o{ Order : places
  Account ||--o{ Execution : records
  Account ||--o{ Position : owns
  Account ||--o{ Holding : owns
  Account ||--o{ LedgerEntry : records
  Account ||--|| Watchlist : has
  Order ||--o{ Execution : fills
  Instrument ||--o{ Order : identifies
  Instrument ||--o{ Execution : identifies
  Instrument ||--o{ Position : values
  Instrument ||--o{ Holding : values
  Watchlist }o--o{ Instrument : references

  User {
    ObjectId _id PK
    string name
    string email UK
    string password
  }
  Account {
    ObjectId _id PK
    ObjectId userId FK
    string name
    string type
    string baseCurrency
    string status
  }
  Instrument {
    ObjectId _id PK
    string symbol UK
    string exchange
    string type
    float basePrice
    float tickSize
    int lotSize
    string status
  }
  Fund {
    ObjectId _id PK
    ObjectId accountId FK
    ObjectId userId FK
    float availableCash
    float availableMargin
    float usedMargin
    float realizedPnL
  }
  Order {
    ObjectId _id PK
    ObjectId accountId FK
    ObjectId userId FK
    ObjectId instrumentId FK
    string side
    int quantity
    string orderType
    string status
    float limitPrice
  }
  Execution {
    ObjectId _id PK
    ObjectId accountId FK
    ObjectId orderId FK
    ObjectId instrumentId FK
    string side
    int quantity
    float price
    float fees
  }
  Position {
    ObjectId _id PK
    ObjectId accountId FK
    ObjectId userId FK
    ObjectId instrumentId FK
    string product
    int quantity
    int reservedQuantity
    float averagePrice
    float realizedPnL
  }
  Holding {
    ObjectId _id PK
    ObjectId accountId FK
    ObjectId userId FK
    ObjectId instrumentId FK
    int quantity
    int reservedQuantity
    float averageCost
    float realizedPnL
  }
  LedgerEntry {
    ObjectId _id PK
    ObjectId accountId FK
    string type
    float amount
    string referenceType
    ObjectId referenceId
    date createdAt
  }
  Watchlist {
    ObjectId _id PK
    ObjectId accountId FK
    ObjectId instrumentIds
  }
```

`LedgerEntry.referenceId` is a polymorphic reference and is not a Mongoose relation. Ledger entries are append-only through the Mongoose model hooks.

## Local Setup

Use Node.js 20.19 or newer and start a local MongoDB instance. Create `.env.local` in the repository root:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/yorai
JWT_SECRET=replace-with-a-long-random-secret
```

Install and run the app:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. For the development seed scripts, also set `SEED_USER_EMAIL` and `SEED_USER_PASSWORD` (at least 8 characters); `SEED_USER_NAME` is optional.

## Verification

```bash
npm test
npm run lint
npm run build
```

`npm test` starts an isolated MongoDB 7.0.14 replica set, overrides `MONGODB_URI` only in the test child process, and stops the database after the suite. The first run downloads the MongoDB test binary; it does not read `.env.local` or connect to the developer database.

## Safe Development Seeds

The seed scripts create or use the explicit development User and Account selected by the seed environment. `node seed.js` seeds sample Holdings; `node seedOrder.js` and `node seedOrders.js` seed sample Order rows; `node seedFunds.js` interactively provisions or verifies the Account Fund and its opening ledger record. Existing seed rows cause a safe refusal by default. Use `--reset` only when you intend to replace the seed Account's rows in that script's collection; it does not clear the database.

Seeded legacy display Orders are examples, not a complete execution and Ledger history. Use fresh service-created orders when checking financial reconciliation.

## Current Scope and Planned Roadmap

| Area | Status | Scope |
| --- | --- | --- |
| Phases 1–5: Stabilize through Complete Trading Terminal | Implemented | Authenticated dashboard, Account-scoped workflows, deterministic pricing, simulated order lifecycle, portfolio views, Funds, and Watchlists. |
| Market Data and execution | Simulated | Server-generated deterministic quotes and immediate simulated fills; no exchange, broker, live pricing, or background order matching. |
| Phase 6: Personal Intelligence | Planned | Journal, trade theses, goals, rules, and derived trading analytics. |
| Phase 7: Command Center | Planned | Daily context, open risk, reviews, alerts, and personal priorities. |
| Phase 8: AI | Planned | Advisory review grounded in structured Account-owned history. |
| Broker adapters and production operations | Planned | External providers, deployment hardening, monitoring, rate limits, and browser-level end-to-end coverage. |

### Known Migration Work

Existing local Orders, Positions, and Holdings without `accountId` are not visible through scoped readers until deliberately backfilled. Legacy Funds without an opening LedgerEntry also need a deliberate append-only baseline before historical cash reconciliation is complete. No automatic migration runs at login or during tests.

## Project Documentation

- [Features](docs/FEATURES.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Data model](docs/DATA_MODEL.md)
- [Project recovery](docs/PROJECT_RECOVERY.md)
- [Roadmap](docs/ROADMAP.md)
- [Agent instructions](docs/AGENT_INSTRUCTIONS.md)
