# System Architecture — Digital Life Planner 2027

> **Purpose:** Define a clean, secure, maintainable architecture aligned with the user's proposed stack and hosting plan, while explicitly flagging compatibility constraints and differences from the source PDF.

---

## 1. High-Level System Context

```
+-----------------------------------------------------------------------+
|  User Devices (Desktop Browsers · iOS Safari/PWA · Android Chrome/PWA)|
+-----------------------------------+-----------------------------------+
                                    | HTTPS (TLS 1.3)
                                    v
+-----------------------------------------------------------------------+
|  Cloudflare Pages (CDN + Static SPA + Optional /api/* Reverse Proxy)  |
|  React 18+ · Vite · TypeScript · Tailwind CSS · shadcn/ui · PWA       |
+-----------------------------------+-----------------------------------+
                                    | HTTPS (Same-Origin via CF Proxy or
                                    | Subdomain api.<domain>.com)
                                    v
+-----------------------------------------------------------------------+
|  Render Web Service (Node.js 20/22 LTS · NestJS · TypeScript)         |
|  REST API · Swagger (/api/docs) · Auth Guards · Prisma Client         |
+-----------------------------------+-----------------------------------+
                                    | TLS PostgreSQL (Pooled + Direct)
                                    v
+-----------------------------------------------------------------------+
|  Neon Serverless PostgreSQL (Managed DB · Branching · Automated PITR) |
+-----------------------------------------------------------------------+
```

---

## 2. Proposed Technology Stack Compatibility Audit

| Layer | Proposed Technology | Compatibility Verdict | Risks / Actions Required Before Implementation |
|---|---|---|---|
| **Web Frontend** | React, Vite, TypeScript, Tailwind CSS, shadcn/ui, React Router, TanStack Query, React Hook Form + Zod, Lucide React, Recharts, `date-fns`, `vite-plugin-pwa` | **Approved & Locked** | React + Vite SPA confirmed (no Next.js). Standardized on **Lucide React** and **Aurora Luxe + Vibrant Pastel**. PWA provides installability on desktop, Android, and iOS browsers; native apps/widgets/background sync are out of scope. |
| **Backend** | Node.js, NestJS, TypeScript, REST API, Prisma ORM, Argon2id, HttpOnly cookies, DTO validation, Auth Guards, Swagger | **Compatible** | 1. **Native `argon2` build**: Use `argon2` (or `@node-rs/argon2`) pinned to Node 20/22 LTS so Render builds cleanly.<br>2. **DTO Validation**: NestJS uses `class-validator` + `class-transformer` with `@nestjs/swagger`; frontend uses `Zod`. Keep field constraints synchronized (or evaluate `nestjs-zod` if desired). |
| **Database** | PostgreSQL (Neon), Prisma ORM, Migrations | **Compatible with Config Adjustment** | **Neon Pooler vs. Prisma Migrate**: Neon's `-pooler` endpoint uses PgBouncer (transaction mode), which breaks `prisma migrate`. Must configure `DATABASE_URL` (pooled) and `DIRECT_URL` (non-pooled) in `prisma/schema.prisma`, and expect ~1–3s cold wake-up if Neon free tier scales to zero. |
| **Hosting** | Cloudflare Pages (FE), Render (BE), Neon (DB), GitHub (SCM) | **Approved with `/api/*` Proxy** | **Resolved:** Cloudflare Pages Functions (`functions/api/[[path]].ts`) act as a same-origin `/api/*` reverse proxy to Render, ensuring `HttpOnly` auth cookies work reliably on iOS Safari and Android Chrome. Note Render free-tier cold start and ephemeral disk (S3/R2 attachments deferred to Phase 2). |

---

## 3. Frontend Architecture (`apps/web` or `frontend/`)

### 3.1 Layered Structure
```
apps/web/
├── functions/
│   └── api/
│       └── [[path]].ts     # Cloudflare Pages Function same-origin reverse proxy -> Render API
├── public/                 # PWA icons & static assets
└── src/
    ├── app/                # App bootstrap, Router, QueryClientProvider, AuthProvider
    ├── components/
    │   ├── ui/             # shadcn/ui primitives (Button, Card, Dialog, Tabs, Sheet, etc.)
    │   ├── layout/         # AppShell, Sidebar, TopHeader, MobileBottomNav, MoreDrawer, QuickAddModal
    │   └── shared/         # EmptyState, LoadingSkeleton, ErrorBanner, ConfirmDialog, DateNavigator
    ├── features/           # Domain-colocated modules (UI + hooks + Zod schemas + API calls)
    │   ├── auth/
    │   ├── dashboard/
    │   ├── planner/        # Yearly, Monthly, Weekly, Daily views sharing planner hooks
    │   ├── calendar/       # Unified Month/Week/Day/Agenda calendar
    │   ├── tasks/
    │   ├── goals/
    │   ├── habits/
    │   ├── finance/
    │   ├── notes/
    │   ├── analytics/
    │   └── settings/
    ├── lib/
    │   ├── api-client.ts   # Typed fetch wrapper with credentials: 'include' & 401 refresh lock (NO localStorage tokens)
    │   ├── date.ts         # date-fns helpers respecting user timezone & weekStartsOn
    │   ├── currency.ts     # Intl.NumberFormat helper (defaults: en-IN / INR ₹, user-configurable)
    │   └── utils.ts
    └── main.tsx
```

### 3.2 State Management & Caching Strategy
- **Server State (`TanStack Query`):** All persisted planner entities (`tasks`, `events`, `goals`, `habits`, `finance`, `notes`, `dashboard`, `analytics`). Optimistic UI updates for high-frequency actions (task checkbox, habit daily toggle) with automatic rollback on failure and cross-module cache invalidation (e.g., toggling a task linked to a goal invalidates `['tasks']`, `['goals']`, `['calendar']`, and `['dashboard']`).
- **UI State (`React Context` / Local State):** Sidebar collapsed state, Quick Add modal open + preselected module/date, active date cursor, view mode (`calendar | list | agenda`).
- **Form State (`React Hook Form` + `Zod`):** Schema-validated forms with accessible inline error messaging.
- **PWA / Offline Readiness (`vite-plugin-pwa`):** Caches static app shell (`Workbox` `GenerateSW`) and displays an explicit offline banner when `navigator.onLine === false` so users never experience silent data loss. *(Full IndexedDB mutation queue + conflict resolution is scoped to Phase 2+ unless approved for extended scope.)*

---

## 4. Backend Architecture (`apps/api` or `backend/`)

### 4.1 Approved Same-Origin Reverse Proxy (iOS & Android Cookie Compatibility)
Because the application must work reliably on **iOS Safari** and **Android Chrome**, deploying separate origins (`*.pages.dev` and `*.onrender.com`) would trigger third-party cookie blocking by Safari ITP.

**Approved Implementation:**
- Deploy a **Cloudflare Pages Function** at `apps/web/functions/api/[[path]].ts` that forwards all `/api/*` requests from `https://<app>.pages.dev/api/*` to the Render NestJS backend (`process.env.API_UPSTREAM_URL`), forwarding `Cookie`, `Set-Cookie`, `Origin`, and client headers transparently.
- Both SPA and API share the same origin (`<app>.pages.dev`), enabling strict **`HttpOnly; Secure; SameSite=Lax`** cookies with zero `localStorage` token storage.

### 4.2 Modular NestJS Structure
```
src/
├── common/
│   ├── decorators/         # @CurrentUser(), @Public()
│   ├── filters/            # Global HttpExceptionFilter (standardized JSON errors)
│   ├── guards/             # JwtAuthGuard (global default), ThrottlerGuard
│   ├── interceptors/       # RequestLoggingInterceptor (structured JSON logs, no PII/secrets)
│   └── pipes/              # Global ValidationPipe (whitelist: true, forbidNonWhitelisted: true)
├── prisma/                 # PrismaModule & PrismaService (lifecycle hooks)
├── modules/
│   ├── auth/               # Register, login, refresh, logout, sessions, password change
│   ├── users/              # Profile, preferences, export, account deletion
│   ├── dashboard/          # Aggregated home summary endpoint (reduces mobile waterfall)
│   ├── tasks/              # Tasks, subtasks, reminders, recurrence expansion
│   ├── goals/              # Goals, milestones, auto-progress calculation from linked tasks/savings
│   ├── habits/             # Habits, daily completion logs, streak calculation
│   ├── calendar/           # Events + unified projection (events + tasks + milestones + habits)
│   ├── finance/            # Accounts, transactions, budgets, savings goals, debts, summary
│   ├── notes/              # Notes & private daily journal entries
│   └── analytics/          # Real-data aggregations across productivity, habits, goals, finance
├── app.module.ts
└── main.ts                 # Helmet, CORS, cookie-parser, Swagger setup, graceful shutdown
```

### 4.3 Single-Source-of-Truth Aggregation Rule
- **Unified Calendar Feed (`GET /api/v1/calendar/feed?from=...&to=...`):** Queries `CalendarEvent`, `Task` (with `dueDate` or `scheduledStart`), `GoalMilestone` (with `targetDate`), and `Habit` schedules in parallel for `userId`, expanding recurrence rules into virtual occurrences in memory for the requested date window without creating duplicate DB rows.
- **Unified Dashboard Feed (`GET /api/v1/dashboard?date=YYYY-MM-DD`):** Single endpoint returning today's priorities, upcoming events, active goals progress, today's habits + streaks, current month financial snapshot, and quick note—minimizing mobile network round-trips.

---

## 5. Authentication & Authorization Flow

```
[Browser / PWA]                    [CF Proxy / NestJS Auth]              [PostgreSQL]
      |                                      |                                 |
      |--- POST /api/v1/auth/login --------->|                                 |
      |    (email, password)                 |--- Find User by email --------->|
      |                                      |<-- User + argon2id hash --------|
      |                                      |--- Verify Argon2id password     |
      |                                      |--- Create Session row (hash) -->|
      |<-- 200 OK ---------------------------|                                 |
      |    Set-Cookie: access_token (15m, HttpOnly, Secure, SameSite=Lax)      |
      |    Set-Cookie: refresh_token (7d, HttpOnly, Secure, SameSite=Lax, /api/v1/auth)
      |                                      |                                 |
      |--- GET /api/v1/tasks --------------->|                                 |
      |    (Cookie: access_token)            |--- JwtAuthGuard validates JWT   |
      |                                      |--- Service queries WHERE        |
      |                                      |    userId = req.user.id ------->|
      |<-- 200 OK (User's tasks only) -------|<-- Scoped records --------------|
```

- **Global Default-Deny Guard:** `JwtAuthGuard` is registered globally (`APP_GUARD`). Only `/auth/login`, `/auth/register`, `/auth/refresh`, and `/health` carry `@Public()`.
- **Refresh Token Rotation:** Every `POST /auth/refresh` verifies the refresh token hash against `UserSession`, marks/rotates the token, and revokes the session family if reuse is detected.
- **Strict Ownership Enforcement:** Every repository/Prisma query requires `userId` from the verified JWT payload (`@CurrentUser()`), never from request body/params.

---

## 6. Database Architecture (Neon PostgreSQL + Prisma)

- **Connection Pattern:**
  - `DATABASE_URL`: Neon pooled connection string (`?pgbouncer=true&sslmode=require`) for NestJS runtime queries.
  - `DIRECT_URL`: Neon direct connection string (`?sslmode=require`) used exclusively by `prisma migrate deploy`.
- **Integrity Guarantees:**
  - UUID primary keys (`@id @default(uuid())`) to prevent IDOR enumeration.
  - Composite indexes starting with `(userId, ...)` on every user-owned table for fast tenant-scoped queries.
  - Multi-step mutations (e.g., recording a transaction and updating account balance, or deleting an account) wrapped in `prisma.$transaction(...)`.
  - `Decimal(14, 2)` for all monetary amounts—never floating point `Float`/`Double`.
  - Soft deletes (`deletedAt`) on core planner entities (`Task`, `CalendarEvent`, `Note`, `Goal`, `FinancialTransaction`) for safe recovery and auditability; hard cascade delete on explicit user account deletion (`GDPR`-style workflow).
