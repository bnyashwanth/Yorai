# Yorai Agent Instructions

## Purpose

This is the operating manual for coding agents working on Yorai. Read it with
the other documentation documents:

- [README.md](../README.md): what Yorai is.
- [PROJECT_RECOVERY.md](PROJECT_RECOVERY.md): what the repository contains.
- [ARCHITECTURE.md](ARCHITECTURE.md): current and target technical design.
- [FEATURES.md](FEATURES.md): feature status.
- [ROADMAP.md](ROADMAP.md): implementation order.
- [DATA_MODEL.md](DATA_MODEL.md): current and target domain model.

## Operating Rules

1. Read the relevant documentation before changing code.
2. Inspect the implementation and references before assuming a feature is
   missing.
3. Preserve useful existing work and make the smallest coherent change.
4. Do not modify application code for a documentation-only task.
5. Do not claim behavior is implemented without a source or test to support
   the claim.
6. Ask before destructive migrations or ambiguous product decisions.

## Current Priority

Use this order unless an explicit decision changes it:

```text
Security
  -> Data integrity
  -> Build and runtime stability
  -> Authorization and ownership
  -> Trading behavior
  -> Portfolio correctness
  -> Market Data
  -> User experience
  -> Personal intelligence
  -> AI
```

Phase 1 Stabilize, Phase 2 Secure, and Phase 3 Establish Ownership completed
on 2026-11-30. Phase 4 Build Trading Foundation completed on 2026-12-01 with
server-authoritative simulated execution and accounting. Phase 5 Complete
Trading Terminal completed on 2026-12-01 with Account-scoped portfolio views,
persistent Watchlists, and connected Order and Funds controls. The next phase
is Phase 6 Personal Intelligence. Existing local portfolio records still need
Account and Instrument backfills, and legacy Funds without opening Ledger
Entries need a deliberate baseline migration.

## Authentication and Authorization

Authentication is server-authoritative:

```text
Session cookie
  -> verify signature and expiry
  -> resolve User
  -> resolve Account
  -> authorize resource
  -> execute operation
```

Never treat cookie presence as authentication. Never trust client-supplied
`userId` or `accountId` as proof of ownership. Every read and mutation of
Account-owned data must be scoped to the authenticated Account.

## Security and Secrets

- Require an explicit production JWT or session secret.
- Never add fallback secrets.
- Never commit or print credentials, API keys, tokens, or database secrets.
- Validate all Server Action input on the server.
- Do not expose sensitive errors to clients.

## Trading and Accounting Rules

The domain distinction is mandatory:

```text
Order = what the User requested.
Execution = what actually filled.
Position = current trading exposure.
Holding = owned inventory where applicable.
Ledger Entry = financial event history.
```

The browser may submit intent, but the server must determine final price,
Funds, margin, Position availability, authorization, and Execution state.
Financial changes to Executions, Funds, Positions, Holdings, and Ledger Entries
must be consistent and auditable. Prefer transactions or an explicit
consistency strategy for related writes.

## Market Data

Browser-side random price movement was removed from the terminal. Future
pricing must use the replaceable server-side simulator or provider boundary.
Realtime and broker integrations are Planned and must not be implied by UI
behavior.

## Code Structure

- Keep financial and authorization logic in Server Actions or domain modules.
- Keep React components focused on input, presentation, interaction, and local
  UI state.
- Use Zustand for UI state, not as the source of truth for Account data,
  Orders, Executions, Funds, Positions, Holdings, or Market Data.
- Reuse existing components and helpers where practical.
- Do not introduce a service or dependency without a concrete requirement.
- Check references before deleting legacy or duplicate code.

## Testing and Quality Gates

For meaningful changes, run relevant tests and both quality gates:

```bash
npm run lint
npm run build
```

Trading changes require happy-path and failure-path coverage. Prioritize tests
for authentication, authorization, invalid quantity or price, insufficient
Funds, wrong Account, unavailable sell quantity, Order lifecycle, Execution,
Positions, Holdings, and accounting consistency.

## Documentation Rules

Update the correct document when behavior changes:

| Change | Document |
| --- | --- |
| Current repository fact | `PROJECT_RECOVERY.md` |
| Technical boundary or architecture | `ARCHITECTURE.md` |
| Feature status or scope | `FEATURES.md` |
| Implementation order | `ROADMAP.md` |
| Schema or domain relationship | `DATA_MODEL.md` |
| Agent operating rule | `AGENT_INSTRUCTIONS.md` |

Use `Present`, `Partial`, `Simulated`, `Broken`, `Missing`, and `Planned`
consistently. Keep current and target behavior explicitly labeled.

## Do Not Build Yet

Do not prioritize AI, Trade Replay, complex Workspaces, broker integrations,
advanced recommendation engines, social features, or microservices before the
trading and accounting foundation is reliable.

## Completion Report

Report what changed, what was tested, build and lint results, known issues, and
anything that could not be verified. Never report a feature as complete when
only its UI, schema draft, or simulated placeholder exists.
