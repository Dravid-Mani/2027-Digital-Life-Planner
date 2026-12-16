# Project Requirements — Digital Life Planner 2027 (Life Edition)

> **Document Status:** Approved Baseline Blueprint (Pre-Implementation — Decisions C1–C8 Locked)  
> **Primary Sources Inspected:**
> - [2027_Digital_Life_Planner_Developer_Instructions_Mind_Map.pdf](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/2027_Digital_Life_Planner_Developer_Instructions_Mind_Map.pdf) (Pages 1–9)
> - [2027_Digital_Life_Planner_Developer_Instructions_Mind_Map.docx](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/2027_Digital_Life_Planner_Developer_Instructions_Mind_Map.docx) (Content matches PDF)
> - [design-theme.txt](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/design-theme.txt)
> - [code.html](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/code.html) (Lines 1–708)
> - [WhatsApp Image 2026-12-14 at 11.42.55 PM.jpeg](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/WhatsApp%20Image%202026-12-14%20at%2011.42.55%20PM.jpeg) (Image 1 — Warm Ivory Desktop Mockup)
> - [WhatsApp Image 2026-12-14 at 11.46.10 PM.jpeg](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/WhatsApp%20Image%202026-12-14%20at%2011.46.10%20PM.jpeg) (Image 2 — Warm Ivory Web + iOS + Android Mockup)
> - [WhatsApp Image 2026-12-14 at 11.49.06 PM.jpeg](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/WhatsApp%20Image%202026-12-14%20at%2011.49.06%20PM.jpeg) (Image 3 — Aurora Luxe Web + iOS + Android Mockup)

---

## 1. Product Vision & Core Architectural Principle

### Source Requirements
- **Product Name:** 2027 Digital Life Planner — Life Edition.
- **Purpose:** Build a premium, cross-platform life management platform—not merely a calendar or To-Do application (`PDF p.1`).
- **Four Pillars (`PDF p.1`):**
  1. **Plan Smart:** Year, month, week, and day planning.
  2. **Stay Productive:** Tasks, priorities, and reminders.
  3. **Achieve Goals:** Milestones, habits, and progress.
  4. **Live Better:** Finance, journal, and insights.
- **Single-Source-of-Truth Data Principle (`PDF p.2, p.7`):**
  - Data must be created once and reused across planning, tasks, calendar, goals, and analytics.
  - Avoid duplicate records for the same activity (e.g., a task linked to a goal must appear in the task list, relevant calendar views, and goal progress calculation without duplicating the underlying record).
  - Recurring tasks and events must use recurrence rules and generated occurrences/instances rather than uncontrolled copies.
- **Final Developer Directive (`PDF p.9`):**
  - Do not merely reproduce a static visual. Every interactive control must perform a real workflow or be clearly marked as not yet available.
  - Priorities: *Beautiful Design + Simple Navigation + Powerful Functionality + Reliable Synchronization + Data Privacy*.

---

## 2. Extracted Functional Requirements

### 2.1 Account, Profile, Preferences & Synchronization
| ID | Requirement | Source |
|---|---|---|
| FR-ACC-01 | Users can register, authenticate, and manage their profiles and preferences. | `PDF p.7, p.9` |
| FR-ACC-02 | One unified user account shared across Web, iOS, and Android. | `PDF p.5` |
| FR-ACC-03 | Provide device/session management, account data export, and account deletion workflows. | `PDF p.7` |
| FR-ACC-04 | Support cloud sync, background sync, offline creation, conflict resolution, retry handling, and a last-synced indicator. | `PDF p.5, p.7` |
| FR-ACC-05 | Prevent duplicate records during calendar synchronization. | `PDF p.5` |

### 2.2 Product Modules (`PDF pp. 3–4`)
| Module # | Module Name | Extracted Functional Requirements |
|---|---|---|
| **01** | **Home Dashboard** | Personalized greeting, current date, global search (`tasks, notes, events` in `code.html`), notifications, today's priorities (top priorities with completion counter), upcoming events/appointments, daily schedule, goals progress, habit streaks/toggles, financial snapshot (`Income`, `Expenses`, `Savings`, `% Saved` in Images 2 & 3; `Monthly Budget Remaining` in `code.html`), quick notes, and configurable dashboard cards. |
| **02** | **Yearly Planner** | Annual calendar, yearly objectives, milestones, major events, travel plans, financial targets, monthly goal allocation, and year-end review. |
| **03** | **Monthly Planner** | Month calendar, objectives, events, task deadlines, monthly budget, habit overview, and monthly reflection. Must provide **calendar, list, agenda, and goals views**. |
| **04** | **Weekly Planner** | Seven-day view, weekly priorities, time blocking, task scheduling, appointments, habit overview, workload distribution, and weekly review. |
| **05** | **Daily Planner** | Top three priorities, hourly schedule, tasks, appointments, habits, notes, reminders, daily reflection, and end-of-day review. |
| **06** | **To-Do & Task Management** | Create, edit, complete, and delete tasks; priority, category, start/due dates, recurrence, subtasks, checklists, dependencies, attachments, notes, filters, and bulk actions. |
| **07** | **Goals & Milestones** | Goal categories, measurable targets, deadlines, milestones, linked projects and tasks, progress percentage, supporting documents, and lifecycle tracking. |
| **08** | **Habit Tracker** | Custom habits, frequency, reminders, streaks, calendar heatmap, completion percentage, missed habits, notes, and monthly reports. |
| **09** | **Financial Planner** | Income, expenses, categories, monthly/annual budgets, savings, emergency fund, debt, loan repayment, investments, net worth, and cash-flow reports. |
| **10** | **Notes & Journal** | Quick notes, rich text, tags, pinning, search, attachments, daily journal, gratitude, mood, reflections, and private entries. |
| **11** | **Calendar & Events** | Unified year/month/week/day/agenda calendar connected to tasks, goals, habits, appointments, and personal events; recurrence, reminders, attendees, and external integrations. |
| **12** | **Analytics** | Real data (never hardcoded demo values) for task completion, goals achieved, habit consistency, time utilization, savings, budget variance, weekly progress, and annual achievement reports. |
| **13** | **Intelligence (Future-Ready)** | *Optional* AI assistant for natural-language task capture, priority suggestions, schedule adjustment, weekly summaries, and trend insights. |

### 2.3 Cross-Platform UX & Global Quick Add (`PDF p.5`)
| ID | Requirement | Source |
|---|---|---|
| FR-QA-01 | Persistent **Global Quick Add** action accessible from any screen without navigating away. | `PDF p.5`, `code.html` |
| FR-QA-02 | Must support creating: **task, event, goal, habit, note, journal entry, expense, income, or reminder** (9 types). | `PDF p.5` |
| FR-QA-03 | Capture the current date by default, preselect the relevant module based on context, and save in place. | `PDF p.5` |
| FR-UX-01 | Web navigation: collapsible left sidebar, top header, search, notifications, profile, contextual widgets, and responsive content grid. | `PDF p.5` |
| FR-UX-02 | Mobile (iOS/Android) navigation: bottom navigation bar, floating Quick Add / FAB, touch-friendly date/time pickers, and responsive phone/tablet layouts. | `PDF p.5`, Images 2 & 3 |
| FR-UX-03 | All data-driven views must implement **loading, empty, error, success, and confirmation states**. | `PDF p.9` |

---

## 3. Non-Functional Requirements

### Source Requirements (`PDF pp. 5, 7, 9`)
1. **Security & Privacy:**
   - Secure authentication and password hashing.
   - Strict authorization and user-level data isolation on every API operation (every user-owned record scoped to the authenticated user).
   - Encrypted connections (HTTPS/TLS in transit).
   - Strict input validation, rate limiting, and secure file-upload validation.
   - Extra protection/access controls for financial and private journal data.
   - Audit records for important changes; database transactions for multi-step updates.
2. **Reliability & Data Integrity:**
   - Normalized relational schema with foreign keys, indexes, timestamps, and soft deletion where appropriate.
   - Accurate, test-covered financial calculations.
   - Automated backups, recovery procedures, structured logging, and monitoring.
   - Offline edit/concurrent update resolution without silently losing user data.
3. **Accessibility & Responsiveness:**
   - Readable contrast, scalable text, full keyboard navigation on Web, accessible ARIA labels, clear focus states, and minimum 44×44 px touch targets (`code.html` uses `min-h-[44px]`).
   - True responsive layouts across desktop, laptop, tablet, iOS browsers, and Android browsers (do not simply shrink desktop screens).
   - Motion must respect `prefers-reduced-motion` and never delay task completion (`PDF p.6`).
4. **Testing & Quality (`PDF p.9`):**
   - Critical workflows covered by automated unit, integration, and end-to-end tests.

### Project Objectives & Constraints (User Request)
- Must run responsively on **desktop, Android browsers, and iOS browsers**.
- Maintainable frontend, backend, and database architecture suitable for a **technical interview demonstration**.
- Version-controlled via **GitHub**.
- Realistic for a **two-day implementation deadline** without compromising essential security.

---

## 4. User Roles & Permissions

### Source Observations
- The supplied PDF/DOCX describes a **single-user-per-account personal life management model** ("shared user account and central data platform"; "Every user-owned record must be scoped to the authenticated user").
- No multi-tenant teams, admin back-office portal, or RBAC hierarchy is specified in the source documents.
- `Calendar & Events` mentions "attendees" (`PDF p.3, p.7`), and `Notes & Journal` mentions "private entries" (`PDF p.3`).

### Defined Roles (Source + Architect Clarification)
| Role | Scope & Permissions | Status |
|---|---|---|
| **Authenticated Owner (`USER`)** | Full CRUD access exclusively to records where `userId === authenticatedUser.id`. Can manage own profile, preferences, active sessions/devices, export own data, and delete own account. | **Required (Source)** |
| **Unauthenticated Visitor (`GUEST`)** | Access only to public landing/auth routes (`/login`, `/register`, `/forgot-password` if implemented) and health check. Zero access to any planner data. | **Required (Inferred for Auth)** |
| **Admin / Moderator (`ADMIN`)** | Not specified in source documents. | **Out of Scope (Not Requested)** |
| **Shared Event Attendee (External / Guest)** | Mentioned via "attendees" on calendar events (`PDF p.3`), without sharing/collaboration permissions specified. | **Unclear — Requires Clarification** |

---

## 5. Approved Decisions & Resolved Source Conflicts

All conflicts identified between supplied artifacts have been reviewed and resolved by stakeholder approval:

| # | Conflict Area | Approved Decision |
|---|---|---|
| **C1** | **Visual Theme & Color System** | **Resolved:** Use **Aurora Luxe + Vibrant Pastel** exclusively (`#6D28D9`, `#38BDF8`, `#34D399`, `#FBBF24`, `#F472B6`, `#F8FAFF`, `#FFFFFF`, `#172033`, `#64748B`). `design-theme.txt`, PDF p.6, and Reference Image 3 take precedence over `code.html` and Images 1–2. Do not combine themes. |
| **C2** | **Platform Architecture** | **Resolved:** Responsive **React + Vite + TypeScript** web application with `vite-plugin-pwa` installability for desktop, Android browsers, and iOS browsers. Native Expo/iOS/Android apps and app-store deployment are out of scope. |
| **C3** | **Web Frontend Framework & Icon Set** | **Resolved:** Keep **React + Vite + TypeScript** (do not migrate to Next.js) with **Lucide React** icons. |
| **C4** | **Default Currency & Locale** | **Resolved:** Default currency **INR (`₹`)** and default locale **`en-IN`** with Indian number formatting (`₹2,50,000`), configurable in Settings. Monetary values stored using PostgreSQL `Decimal`. |
| **C5** | **Sidebar & Navigation Structure** | **Resolved:** Include **Calendar** as a separate sidebar entry alongside Home, Yearly, Monthly, Weekly, Daily, To-Do List, Goals, Habits, Financial Planner, Notes & Journal, Analytics, and Settings. |
| **C6** | **Home Dashboard Widget Set** | **Resolved:** Include Today's Priorities, Upcoming Events, plus all six widgets: **Habit Toggles**, **Monthly Focus**, **Quick Notes**, **Habit Streaks**, **Financial Snapshot**, and **Goals Progress**, arranged cleanly across responsive breakpoints. |
| **C7** | **Global Quick Add & MVP Scope** | **Resolved:** Global Quick Add supports MVP entities (`task`, `event`, `goal`, `habit`, `note`, `journal entry`, `expense`, `income`, `reminder` if implemented cleanly without push). Deferred Phase 2 items (AI Assistant, S3/R2 attachments, dependency DAGs, loan amortization/live investments, attendee email invites, offline mutation sync, external calendar sync) must not show fake controls. |
| **C8** | **Mobile Bottom Navigation** | **Resolved:** Fixed 5-slot mobile bar: **Home**, **Calendar**, **Quick Add (`+`)**, **Tasks**, **More** (drawer/sheet for remaining modules). |

---

## 6. Deferred / Phase 2 Boundaries (Approved Exclusions)

The following items from the source PDF are explicitly **out of scope for the 2-day MVP** and will not be mocked or stubbed with fake UI controls:
1. **AI Assistant (`M13` Intelligence)** — deferred to Phase 2.
2. **S3 / R2 File Attachments** on tasks, goals, or notes — deferred to Phase 2.
3. **Advanced Task Dependency DAGs** (`blockedBy` graphs) — deferred to Phase 2.
4. **Loan Amortization Schedules & Live Investment Feeds** — deferred to Phase 2 (basic accounts, savings goals, and net-worth balance tracking stay in MVP).
5. **External Calendar Integrations & Attendee Email Invitations** — deferred to Phase 2.
6. **Advanced Offline Mutation Synchronization & Conflict UI** — deferred to Phase 2 (MVP provides PWA shell caching + explicit offline status awareness).
7. **Additional PIN Lock on Private Journal** — deferred to Phase 2 (MVP protects private entries via authenticated `userId` isolation + privacy blur / hidden preview toggle).
