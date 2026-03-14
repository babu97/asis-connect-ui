# ASIS Connect — UI

React 19 front-end for the ASIS Connect call-centre SaaS platform.

## Stack

- **React 19** + **TypeScript** + **Vite**
- **SIP.js** — WebRTC browser-based calling
- **Axios** — HTTP client with JWT interceptors
- **Vitest** + **happy-dom** + **Testing Library** — unit tests

## Setup

```bash
npm install
cp .env.local.example .env.local   # set VITE_API_BASE_URL
npm run dev                         # default port 5173
```

## Environment Variables

- `VITE_API_BASE_URL` — Base URL of the Flask API (e.g. `http://localhost:5000`)

## Available Scripts

- `npm run dev` — Start Vite dev server
- `npm run build` — Production build
- `npm run preview` — Preview production build
- `npm test` — Run Vitest tests (34 tests)
- `npm run test:watch` — Run Vitest in watch mode
- `npm run test:coverage` — Run tests with coverage report

## Project Layout

```text
src/
  components/          # Reusable UI components
  pages/               # Route-level page components
  services/
    tenantApiService.ts  # REST client (auth, leads, users)
    sessionGuard.ts      # Multi-tab session conflict detection
  __tests__/
    setup.ts                    # Vitest global setup
    tenantApiService.test.ts    # 25 tests
    sessionGuard.test.ts        # 9 tests
```

## Key Services

### `tenantApiService.ts`

Wraps all API calls. Storage keys:

- `asis_tenant_token` — JWT
- `asis_tenant_user` — serialised user object
- `asis_tenant_info` — serialised tenant object

Key methods: `login()`, `listUsers()`, `createUser()`, `listLeads()`, `createLead()`,
`importLeads()`, `getLeadStats()`, `isAuthenticated()`, `clearAuth()`.

### `sessionGuard.ts`

Prevents two browser tabs from running the same agent session simultaneously.
Uses `BroadcastChannel('asis-connect-session')` for inter-tab messaging.

Messages: `SESSION_PING`, `SESSION_PONG`, `SESSION_CLAIM`, `SESSION_TAKEOVER`, `SESSION_RELEASE`.
Heartbeat every 2 000 ms.

## Running Tests

```bash
npm test                 # 34 tests — no browser or API needed

npm run test:coverage    # with coverage report
```

## Feature Branches

See the [project README](../README.md) for the full feature roadmap and acceptance criteria.

Each feature branch is named `feat/<slug>` and is cut from `main`.
