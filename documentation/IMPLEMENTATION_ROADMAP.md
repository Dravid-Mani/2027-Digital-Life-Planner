# Implementation Roadmap — Digital Life Planner 2027

> **Context:** Balances the source PDF's 7-phase enterprise blueprint (`PDF pp. 7–8`) against the project's **two-day technical interview deadline** without compromising security, data isolation, or visual polish.

---

## 1. Scope Strategy: 2-Day Interview MVP vs. Phase 2+ Roadmap

> **Guiding Rule (`PDF p.9`):** *"Do not merely reproduce a static visual. Every interactive control must perform a real workflow or be clearly marked as not yet available."*  
> It is far better in a technical interview to deliver **100% real, secure, end-to-end working modules** for the core life-planner flows than 13 half-wired screens.

### MVP Scope (Approved for 2-Day Build — 100% Real Data & Workflows)
1. **Auth, Security & Settings (`M0`):** Register, Login, Logout, Refresh Token Rotation via `HttpOnly` cookies (through Cloudflare Pages `/api/*` reverse proxy), Argon2id hashing, User Preferences (`INR` / `en-IN` / timezone / week start), Active Sessions list/revoke, JSON Account Export, and Secure Account Deletion (password re-authentication + explicit confirmation dialog).
2. **Home Dashboard (`M1`):** Live database-backed view—greeting, mini calendar, Planner Index, Today's Priorities, Upcoming Events, plus all **6 approved widgets**: **Habit Toggles**, **Monthly Focus**, **Quick Notes**, **Habit Streaks**, **Financial Snapshot** (`₹` / `en-IN` Recharts donut), and **Goals Progress**; Global Search + Global Quick Add modal.
3. **Core Planning Suite (`M2`, `M3`, `M4`, `M5`, `M11`):**
   - **Calendar (`M11`):** Dedicated sidebar entry + Month, Week, Day, and Agenda views powered by single-source-of-truth feed (Events + dated Tasks + Milestones), Event CRUD, basic recurrence (`DAILY`, `WEEKLY`, `MONTHLY`).
   - **Yearly, Monthly, Weekly & Daily Planners:** Separate screens reading/writing the *same* underlying tasks, events, goals, habits, and `PlannerReview` focus/reflection records.
4. **Productivity & Personal Growth (`M6`, `M7`, `M8`):**
   - **To-Do & Tasks:** Full CRUD, priority, status, due dates, time-block, subtasks, link to Goal, filters.
   - **Goals & Milestones:** Full CRUD, category, quarter/year, milestones checklist, auto-calculated `%` progress from milestones/linked tasks.
   - **Habit Tracker:** Full CRUD, daily completion toggle, current/best streak engine, monthly completion grid.
5. **Personal Management & Insights (`M9`, `M10`, `M12`):**
   - **Financial Planner:** Accounts, Income & Expense transactions (`Decimal(14,2)` with atomic `$transaction` balance updates), Monthly/Annual Budgets & variance, Savings Goals / Emergency Fund, Net Worth & Cash-Flow reports (`₹` / `en-IN`).
   - **Notes & Private Journal:** Notes CRUD (pinning, tags, search, quick scratchpad) + Daily Journal (mood, gratitude, reflection, `isPrivate` flag with privacy blur / hidden preview toggle—no PIN lock in MVP).
   - **Analytics:** Real database-computed charts for task completion, habit consistency, goal progress, and income vs. expenses.
6. **PWA & Responsive Polish:** Installable `vite-plugin-pwa`, mobile 5-slot bottom nav (`Home`, `Calendar`, `+`, `Tasks`, `More` drawer), responsive desktop + iOS Safari + Android Chrome verification, Swagger API docs, CI/CD deployment.

### Explicitly Deferred to Phase 2 (No Fake UI Controls in MVP)
- **AI Assistant (`M13` Intelligence).**
- **S3 / R2 file attachments** on tasks, goals, or notes.
- **Advanced task dependency DAGs** (`blockedBy` graphs).
- **Loan amortization schedules & live investment feeds.**
- **Attendee email invitations** & external calendar integrations (Google/Apple Calendar).
- **Advanced offline mutation synchronization** & multi-device conflict resolution UI.
- **Native iOS/Android Expo apps**, APNs/FCM push notifications, widgets, and biometric/PIN journal locks.

---

## 2. Two-Day Execution Plan

### Day 1 — Foundation, Database, Auth & Core Productivity APIs + Frontend Shell

| Block | Phase | Tasks | Priority | Testing Checkpoint |
|---|---|---|---|---|
| **Day 1 Morning (Hours 1–3)** | **Phase 1: Repo, DB & Auth Foundation** | • Initialize monorepo (`apps/web`, `apps/api`) + GitHub repo + CI lint/typecheck.<br>• Provision **Neon PostgreSQL** (`DATABASE_URL` + `DIRECT_URL`).<br>• Author `prisma/schema.prisma` & run initial migration.<br>• Implement NestJS `AuthModule` (Argon2id, JWT + refresh session rotation, `HttpOnly` cookies, `JwtAuthGuard`, `ThrottlerGuard`, Swagger). | **P0** | Unit tests for Argon2id + auth service; integration test proving unauthenticated `GET /tasks` returns `401` and cross-user access returns `404`. |
| **Day 1 Afternoon (Hours 4–6)** | **Phase 2: Core Domain APIs** | • Implement `UsersModule` (preferences, export, delete).<br>• Implement `TasksModule` (CRUD, subtasks, goal link).<br>• Implement `GoalsModule` (CRUD, milestones, progress calc).<br>• Implement `HabitsModule` (CRUD, idempotent daily log, streak engine).<br>• Implement `CalendarModule` (events + unified feed). | **P0** | API integration tests for task-goal progress sync, habit streak calculation, and calendar feed single-source projection. |
| **Day 1 Evening (Hours 7–9)** | **Phase 3: Frontend Shell, Aurora Luxe Design System & Auth UI** | • Configure Tailwind + **Aurora Luxe + Vibrant Pastel** tokens + `shadcn/ui` + Lucide + `Playfair Display`/`Inter`/`Caveat`.<br>• Build responsive `AppShell` (dark-aurora desktop sidebar with 13 entries, header search, 5-slot mobile bottom nav, `More` drawer).<br>• Build `/login`, `/register`, protected route guard, and `QuickAddModal`.<br>• Wire `TanStack Query` + `api-client.ts` (cookie-only, no `localStorage`). | **P0** | Verify login/register persistence across page refresh; test responsive layout at `375px` (iOS/Android) and `1280px` (desktop). |

### Day 2 — Finance, Notes, Planners, Analytics, Polish & Cloud Deployment

| Block | Phase | Tasks | Priority | Testing Checkpoint |
|---|---|---|---|---|
| **Day 2 Morning (Hours 10–12)** | **Phase 4: Finance, Notes & Analytics APIs** | • Implement `FinanceModule` (accounts, atomic `$transaction` income/expense, budgets, savings goals, summary).<br>• Implement `NotesModule` & `JournalModule`.<br>• Implement `DashboardModule` (`/dashboard` aggregator) & `AnalyticsModule` (`/analytics/overview`).<br>• Implement `PlannersModule` (`planner_reviews`). | **P0 / P1** | Unit tests for financial balance arithmetic, budget variance, and savings rate; verify zero floating-point drift. |
| **Day 2 Afternoon (Hours 13–16)** | **Phase 5: Frontend Modules & Views** | • Build **Home Dashboard** (all live widgets + Recharts donut).<br>• Build **Tasks**, **Goals**, **Habits**, and **Calendar** (Month/Week/Day/Agenda) pages.<br>• Build **Daily / Weekly / Monthly / Yearly** planner views.<br>• Build **Financial Planner**, **Notes & Journal**, **Analytics**, and **Settings** pages. | **P0 / P1** | Manual E2E walkthrough of every button/link; verify loading, empty, error, and confirmation states on all pages. |
| **Day 2 Evening (Hours 17–18)** | **Phase 6: PWA, E2E Verification & Production Deploy** | • Configure `vite-plugin-pwa` manifest & icons.<br>• Deploy Cloudflare Pages Function `/api/*` reverse proxy to Render.<br>• Deploy Backend -> Render, Frontend -> Cloudflare Pages, run `prisma migrate deploy` + optional demo seed script.<br>• Run automated test suite (auth, ownership isolation, CRUD) + verify real cookie/auth & UI flows on **iOS Safari** and **Android Chrome**. | **P0** | All auth/IDOR/CRUD tests pass; verify deployed cookie auth, `₹`/`en-IN` formatting, and mobile bottom nav on real iOS Safari & Android browsers. |

---

## 3. Mapping to Source PDF's 7 Development Phases (`PDF pp. 7–8`)

| PDF Phase | Alignment in This Plan |
|---|---|
| `1 · Foundation` | Day 1 Morning & Evening |
| `2 · Planning` | Day 1 Afternoon (Calendar API) + Day 2 Afternoon (Dashboard & Yearly/Monthly/Weekly/Daily UI) |
| `3 · Productivity` | Day 1 Afternoon (Tasks/Goals/Habits API) + Day 2 Afternoon (UI) |
| `4 · Personal management` | Day 2 Morning (Finance/Notes API) + Day 2 Afternoon (UI) |
| `5 · Insights` | Day 2 Morning & Afternoon (Analytics real-data charts; AI assistant deferred to Phase 2) |
| `6 · Mobile` | Responsive Web + PWA (`vite-plugin-pwa`) in Day 2 Evening; native Expo + full offline sync deferred to Phase 2+ |
| `7 · Release` | Day 2 Evening (Cloudflare Pages + Render + Neon deployment, verification, and security checklist) |

---

## 4. Approved Project Folder Structure

```
2027-Digital-Life-Planner/
├── .github/
│   └── workflows/
│       └── ci.yml                 # Typecheck, lint, unit & integration tests
├── documentation/                 # Approved technical & security blueprints
├── reference/                     # Original supplied briefs & UI references (read-only)
├── apps/
│   ├── api/                       # NestJS + Prisma REST Backend (Render)
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/
│   │   │   └── seed.ts            # Optional demo account seed script
│   │   ├── src/
│   │   │   ├── common/            # Guards, decorators, pipes, exception filters, logging
│   │   │   ├── prisma/            # PrismaService & module
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   ├── users/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── tasks/
│   │   │   │   ├── goals/
│   │   │   │   ├── habits/
│   │   │   │   ├── calendar/
│   │   │   │   ├── planners/
│   │   │   │   ├── finance/
│   │   │   │   ├── notes/
│   │   │   │   └── analytics/
│   │   │   ├── app.module.ts
│   │   │   └── main.ts
│   │   └── test/                  # Auth, ownership isolation (IDOR) & CRUD integration tests
│   └── web/                       # React + Vite + TS PWA Frontend (Cloudflare Pages)
│       ├── functions/
│       │   └── api/
│       │       └── [[path]].ts    # Same-origin /api/* reverse proxy -> Render
│       ├── public/                # PWA manifest icons & headers (_headers)
│       └── src/
│           ├── app/               # Router, QueryClient, AuthProvider
│           ├── components/        # ui/ (shadcn), layout/ (AppShell, MobileNav, QuickAdd), shared/
│           ├── features/          # auth, dashboard, planner, calendar, tasks, goals, habits, finance, notes, analytics, settings
│           ├── lib/               # api-client.ts, currency.ts (en-IN/INR), date.ts
│           └── main.tsx
└── package.json                   # Workspace scripts
```
