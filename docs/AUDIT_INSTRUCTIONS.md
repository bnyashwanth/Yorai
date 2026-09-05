# PROJECT RECOVERY + COMPLETE REPOSITORY ANALYSIS

You are analyzing an existing repository for me.

This project is a **Zerodha-inspired trading terminal**, originally based around an application/project called **Yorai**. I worked on this repository several months ago and then stopped. I have now returned to it after roughly 2–3 months and have forgotten almost everything about the implementation.

Your job is to **reconstruct my understanding of this project from the repository itself**.

## CRITICAL RULES

### 1. READ-ONLY ANALYSIS

Do NOT modify the repository.

Do NOT:

* edit source files
* refactor code
* fix bugs
* install packages that modify project files
* create implementation files
* delete anything
* change configuration
* change dependencies
* change database state

You are here to **investigate and document**, not develop.

If something is broken, document it. Do not fix it.

### 2. DO NOT GUESS

Base your conclusions primarily on evidence from:

* source code
* configuration
* package manifests
* database definitions
* API definitions
* documentation
* comments
* TODOs/FIXMEs
* Git history
* commit messages
* branch information
* imports/dependencies
* routes
* schemas/models
* environment variable references

If something is uncertain, explicitly label it:

* `CONFIRMED`
* `LIKELY`
* `UNCERTAIN`
* `UNKNOWN`

Do not present assumptions as facts.

### 3. BE EXHAUSTIVE

Do not give me a generic repository summary.

I want you to inspect the project deeply enough that **I can come back after months away and understand what I built, why it exists, how it works, what state it is currently in, and what I should work on next.**

---

# PHASE 1 — PROJECT DISCOVERY

Start by determining:

* Project name
* Purpose
* What problem it solves
* What kind of trading terminal it is
* Major capabilities
* Target users
* Overall architecture
* Technology stack
* Frontend technology
* Backend technology
* Database
* Authentication system
* State management
* Styling/UI framework
* API layer
* Real-time communication
* WebSockets
* External services
* Trading/data providers
* Build system
* Deployment configuration

Explain the project in **plain English first**, as if you are explaining it to the developer who built it but forgot everything.

---

# PHASE 2 — REPOSITORY STRUCTURE

Create a complete map of the repository.

For every important directory explain:

* What it contains
* Why it exists
* How it connects to the rest of the application
* Whether it appears active, partially implemented, or unused

Identify important files individually.

For example:

```text
project/
├── frontend/
│   ├── components/
│   ├── pages/
│   ├── hooks/
│   └── ...
├── backend/
│   ├── routes/
│   ├── services/
│   ├── models/
│   └── ...
└── ...
```

But do NOT blindly list files.

Explain the role of the important files.

Separate:

* Core files
* Feature files
* Configuration
* Infrastructure
* Utilities
* Tests
* Documentation
* Generated files
* Potentially dead/unused files

---

# PHASE 3 — ARCHITECTURE

Reconstruct the complete architecture.

Explain:

```text
User
 ↓
Frontend
 ↓
State / Hooks
 ↓
API / WebSocket
 ↓
Backend
 ↓
Services
 ↓
Database / External APIs
```

Adapt this to the actual repository.

Identify:

* frontend → backend communication
* backend → database communication
* backend → external APIs
* frontend → external APIs
* real-time data flow
* authentication flow
* order flow
* portfolio flow
* market-data flow

If possible, create ASCII architecture diagrams.

---

# PHASE 4 — FRONTEND DEEP DIVE

Analyze the frontend completely.

Identify:

### Pages / Screens

List every major screen/page and explain:

* Purpose
* Route
* Components used
* Data required
* API calls
* State involved
* User interactions
* Current implementation status

### Components

Identify important reusable components.

For each important component explain:

* Responsibility
* Props
* State
* Dependencies
* Where it is used
* Important behavior
* Whether it is complete

### State Management

Determine:

* What state management approach is used
* Global state
* Local state
* Contexts
* Stores
* Hooks
* Cached state
* Server state

Explain important state flows.

### UI

Document major trading-terminal UI areas such as:

* watchlist
* charts
* portfolio
* holdings
* positions
* orders
* order placement
* market depth
* funds
* profile
* dashboard
* search
* notifications

Only include features that actually exist or appear to be planned.

---

# PHASE 5 — BACKEND DEEP DIVE

Analyze the backend.

Identify:

* server entry point
* routes
* controllers
* services
* middleware
* authentication
* authorization
* validation
* error handling
* database access
* external integrations
* WebSocket handling
* background jobs
* utilities

For every important API endpoint document:

```text
METHOD
PATH
Purpose
Authentication required?
Request parameters/body
Response
Database interaction
External API interaction
Frontend consumers
Current status
```

Create an API inventory.

---

# PHASE 6 — DATABASE

If a database exists, reconstruct it completely.

Identify:

* database technology
* schema
* tables/collections
* models
* relationships
* indexes
* migrations
* seed data
* important queries
* data ownership

For each model/table explain:

* purpose
* important fields
* relationships
* where it is read
* where it is written

Pay special attention to trading-related data:

* users
* instruments
* orders
* trades
* positions
* holdings
* portfolios
* funds
* watchlists
* transactions

Only document what actually exists.

---

# PHASE 7 — TRADING SYSTEM

This is especially important.

Reconstruct how the trading functionality works.

Explain the complete lifecycle of:

## Order placement

```text
User selects instrument
        ↓
Order form
        ↓
Validation
        ↓
API
        ↓
Backend
        ↓
Order processing
        ↓
Database / broker / simulation
        ↓
Order status
        ↓
Frontend update
```

Adapt this to the actual implementation.

Analyze:

* market orders
* limit orders
* stop-loss
* stop-limit
* buy
* sell
* quantity
* price
* order status
* order history
* execution
* cancellation
* modification

Identify which are:

* fully implemented
* partially implemented
* mocked
* simulated
* placeholders
* planned

Do NOT assume the application connects to a real broker unless the repository proves it.

---

# PHASE 8 — MARKET DATA

Investigate how market data works.

Determine:

* Where instrument data comes from
* Where prices come from
* Whether data is real or mocked
* REST APIs
* WebSockets
* polling
* subscriptions
* caching
* price updates
* OHLC data
* historical data
* market depth

Explain the complete data flow.

---

# PHASE 9 — REAL-TIME SYSTEM

If WebSockets or another real-time mechanism exists, deeply analyze it.

Document:

* connection initialization
* authentication
* channels
* events
* subscriptions
* messages
* reconnection
* state updates
* cleanup
* error handling

Explain:

```text
Server event
   ↓
Transport
   ↓
Frontend handler
   ↓
State update
   ↓
UI update
```

---

# PHASE 10 — AUTHENTICATION & SECURITY

Document:

* login
* signup
* sessions
* JWT
* cookies
* tokens
* password handling
* protected routes
* authorization
* roles
* middleware
* environment secrets

Also identify obvious security concerns such as:

* exposed secrets
* insecure token handling
* missing validation
* overly permissive APIs
* client-trusted values
* dangerous defaults

Do NOT exploit anything.

Just document concerns.

---

# PHASE 11 — ENVIRONMENT & CONFIGURATION

Find every environment variable and configuration mechanism.

Create a table:

| Variable | Purpose | Required? | Used Where | Example/Expected Format |
| -------- | ------- | --------- | ---------- | ----------------------- |

Do NOT expose actual secrets/tokens/passwords.

If secrets are present, report only:

`SECRET PRESENT — VALUE REDACTED`

Also document:

* development configuration
* production configuration
* ports
* URLs
* API endpoints
* feature flags
* build configuration
* deployment configuration

---

# PHASE 12 — DEPENDENCIES

Analyze package manifests.

Group dependencies into:

* frontend
* backend
* database
* authentication
* UI
* charts
* trading
* networking
* testing
* build tooling
* development tooling

For important dependencies explain why they are used.

Identify:

* suspicious dependencies
* unused dependencies
* outdated-looking architecture
* duplicated libraries
* unnecessary packages

Do not modify package files.

---

# PHASE 13 — GIT HISTORY

If Git metadata is available, inspect it carefully.

Use Git history to reconstruct development context.

Analyze:

* recent commits
* oldest commits
* commit chronology
* branches
* merge history
* commit messages
* files changed over time
* abandoned branches
* unfinished feature branches
* last meaningful development activity

Pay particular attention to:

### THE LAST DEVELOPMENT PHASE

Try to determine:

* What feature I was working on
* What files I was touching
* What changed immediately before I stopped
* Whether the last work appears complete
* What appears unfinished
* What the next logical task would have been

Do not claim certainty unless Git evidence supports it.

---

# PHASE 14 — TODO / FIXME / INCOMPLETE WORK

Search the entire repository for:

* TODO
* FIXME
* HACK
* XXX
* WIP
* TEMP
* placeholder
* mock
* dummy
* coming soon
* not implemented
* console warnings
* commented-out implementations

Group findings by:

### Critical

Blocks core functionality.

### High

Important missing functionality.

### Medium

Incomplete but non-blocking.

### Low

Cleanup / polish.

---

# PHASE 15 — BUGS & TECHNICAL RISKS

Identify likely:

* runtime bugs
* logic bugs
* broken imports
* missing dependencies
* incorrect API assumptions
* race conditions
* state synchronization issues
* error handling problems
* edge cases
* null/undefined problems
* inconsistent data models
* security risks
* performance problems
* architectural problems

For every issue provide:

```text
Issue
Evidence
Why it matters
Affected files
Severity
Likely fix direction
```

Do NOT fix anything.

---

# PHASE 16 — DEAD / UNUSED CODE

Identify:

* unused components
* unused functions
* unused imports
* abandoned features
* duplicate implementations
* old API endpoints
* dead routes
* stale configuration
* commented-out code
* legacy code

Explain whether each appears genuinely unused or simply difficult to trace.

---

# PHASE 17 — FEATURE MATRIX

Create a complete feature matrix.

Example:

| Feature   | Exists | Complete | Real/Mocked | Main Files | Notes |
| --------- | ------ | -------- | ----------- | ---------- | ----- |
| Login     | ✅      | ✅        | Real        | ...        | ...   |
| Watchlist | ✅      | ⚠️       | ...         | ...        | ...   |
| Orders    | ✅      | ⚠️       | Mocked      | ...        | ...   |
| Portfolio | ...    | ...      | ...         | ...        | ...   |

Include every meaningful feature discovered.

---

# PHASE 18 — PROJECT STATE

This is one of the most important sections.

Give me a snapshot of the repository **as it exists today**.

Use:

## COMPLETED

Features that appear genuinely complete.

## PARTIALLY COMPLETE

Features that are implemented but unfinished.

## BROKEN

Features that appear implemented but currently have problems.

## MOCKED / SIMULATED

Features that look real in the UI but are actually mocked/simulated.

## PLANNED

Features indicated by TODOs, comments, branches, UI placeholders, etc.

## UNKNOWN

Things that cannot confidently be determined.

---

# PHASE 19 — WHERE I STOPPED

Try to reconstruct exactly where development stopped.

Look at:

* last commits
* unfinished functions
* TODOs
* half-built components
* inconsistent code
* recent file modifications
* branches
* commented-out code
* incomplete UI
* missing API connections

Then answer:

> **“What was I probably working on when I stopped?”**

Give evidence.

Then answer:

> **“What should I probably do next?”**

Again, distinguish evidence from inference.

---

# PHASE 20 — HOW EVERYTHING CONNECTS

Give me several end-to-end flows.

At minimum, if applicable:

### User authentication

```text
Login → API → Auth → Session → Frontend state → Protected UI
```

### Viewing market data

```text
Instrument → API/WebSocket → State → Chart/Watchlist
```

### Placing an order

```text
Instrument → Order form → Validation → API → Backend → Execution → DB → UI
```

### Portfolio

```text
Trade → Position/Holding → Portfolio calculation → API → UI
```

Adapt these to the actual implementation.

---

# PHASE 21 — DEVELOPER ONBOARDING

Pretend I am the original developer returning after 3 months.

Write a section called:

# "WELCOME BACK"

Explain in simple language:

1. What this project is
2. What I built
3. How it works
4. Where the important code lives
5. What is already done
6. What is unfinished
7. What is broken
8. What I was probably working on
9. What I should understand first
10. What I should do next

Do not make this generic.

Make it specific to this repository.

---

# PHASE 22 — RESUME PLAN

Create a practical development roadmap.

### STEP 0 — Understand

What should I read first?

### STEP 1

What should I inspect/fix first?

### STEP 2

What comes next?

Continue until the project reaches its next logical milestone.

Prioritize based on dependencies.

For every step include:

* files to inspect
* what to understand
* expected outcome
* dependencies/blockers

Do not suggest random improvements.

The roadmap should be based on the repository's actual current state.

---

# PHASE 23 — IMPORTANT FILES

Create a "START HERE" list.

Rank approximately 10–20 files/directories by importance.

For each:

```text
Rank
Path
Why it matters
What I should understand from it
```

This should allow me to regain context quickly.

---

# PHASE 24 — FINAL EXECUTIVE SUMMARY

End with an extremely concise summary:

```text
PROJECT:
PURPOSE:
STACK:

CURRENT STATE:
X% complete (ONLY estimate if you can justify it)

WORKING:
- ...

INCOMPLETE:
- ...

BROKEN:
- ...

MOCKED:
- ...

LAST DEVELOPMENT AREA:
- ...

MOST IMPORTANT FILES:
- ...

BIGGEST BLOCKER:
- ...

RECOMMENDED NEXT ACTION:
- ...
```

Do NOT invent a percentage if it cannot reasonably be estimated.

---

# OUTPUT QUALITY REQUIREMENTS

The final report should be:

* evidence-based
* exhaustive
* structured
* easy to scan
* technically detailed
* beginner-friendly where appropriate
* useful to an experienced developer
* specific to this repository

Avoid generic statements such as:

> "The frontend handles the UI."

Instead say:

> "The `X` component calls `Y` through `Z`, stores the result in `A`, and the watchlist consumes that state through `B`."

Whenever possible, mention exact:

* file paths
* function names
* component names
* API routes
* models
* hooks
* services
* variables
* configuration keys

---

# IMPORTANT: DO NOT STOP EARLY

Do not produce the report after inspecting only the top-level files.

Trace important functionality across the repository.

If you discover something important while investigating one area, follow that dependency into the relevant files.

Think of this as **reverse-engineering a project you need to take ownership of**, not as generating a README.

The goal is:

> **By the end of this report, I should be able to return to this repository after months away and understand it well enough to continue development confidently without having to rediscover everything myself.**

Do not modify the repository.

Only analyze and report.
