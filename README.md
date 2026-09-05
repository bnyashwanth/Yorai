# Yorai

Yorai is a Zerodha-inspired simulated trading terminal with a public
marketing site and an authenticated dashboard.

> **Complete Trading Terminal + Personal Trading Intelligence**

> **Your personal trading command center.**

The product direction connects market discovery, research, decisions,
execution, monitoring, review, and learning in one workspace. The current
repository is an early database-backed demo, not a production broker.

## Current State

The repository currently contains:

- Next.js App Router pages for marketing and dashboard experiences.
- Signup, login, and logout Server Actions using bcrypt and a JWT cookie.
- MongoDB and Mongoose models for users, funds, orders, holdings, and
  positions.
- Seeded dashboard views and a simulated buy/sell flow.
- A browser-side watchlist with hardcoded instruments and random price drift.

Important limitations remain: trading records are not account-scoped, session
guards do not verify JWTs, holdings are not updated by new orders, there is no
execution or ledger layer, and the production build is currently blocked by
both `middleware.ts` and `proxy.ts` being present.

See [PROJECT_RECOVERY.md](docs/PROJECT_RECOVERY.md) for the verified repository
baseline.

## Technology

- Next.js 16 App Router, React 19, and TypeScript.
- Tailwind CSS, PostCSS, Zustand, Chart.js, and `react-chartjs-2`.
- MongoDB through Mongoose.
- bcryptjs and JSON Web Tokens for the current demo authentication flow.

## Development

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

The default local URL is `http://localhost:3000`. Database-backed features
require the environment configuration expected by `lib/mongodb.ts`, including
`MONGODB_URI`.

Available quality checks are:

```bash
npm run lint
npm run build
```

The known baseline results and blockers are recorded in
[PROJECT_RECOVERY.md](docs/PROJECT_RECOVERY.md).

## Documentation

- [PROJECT_RECOVERY.md](docs/PROJECT_RECOVERY.md): verified repository facts.
- [ARCHITECTURE.md](docs/ARCHITECTURE.md): current and target technical design.
- [FEATURES.md](docs/FEATURES.md): feature status and product scope.
- [ROADMAP.md](docs/ROADMAP.md): dependency-driven implementation sequence.
- [DATA_MODEL.md](docs/DATA_MODEL.md): current models and proposed domain model.
- [AGENT_INSTRUCTIONS.md](docs/AGENT_INSTRUCTIONS.md): coding-agent rules.

The detailed documents distinguish current implementation from proposed or
planned behavior. Do not treat target architecture as implemented functionality.





