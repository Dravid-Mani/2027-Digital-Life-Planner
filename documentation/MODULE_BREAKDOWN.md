# Module Breakdown — Digital Life Planner 2027

> **Basis:** Extracted from [PDF Sections 1–3](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/2027_Digital_Life_Planner_Developer_Instructions_Mind_Map.pdf), [code.html](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/code.html), and the three UI mockups. Each module notes its **Source Scope** and a recommended **2-Day MVP vs. Phase 2+** boundary.

---

## 1. Module Inventory & MVP Classification

| # | Module | Source Domain | 2-Day MVP Priority | Deferred / Phase 2+ Scope |
|---|---|---|---|---|
| **M0** | **Auth, Profile & Settings** | Platform / Security | **P0 (Must-Have)** | OAuth social login, Passkeys/WebAuthn, full JSON/CSV archive background job |
| **M1** | **Home Dashboard** | Overview | **P0 (Must-Have)** | Drag-and-drop configurable card layout |
| **M2** | **Yearly Planner** | Planning | **P1 (Core)** | Travel itinerary sub-module, automated year-end PDF export |
| **M3** | **Monthly Planner** | Planning | **P1 (Core)** | Agenda/goals sub-tabs if time-constrained (Calendar + List first) |
| **M4** | **Weekly Planner** | Planning | **P1 (Core)** | Drag-and-drop time-block resizing, automated workload analytics |
| **M5** | **Daily Planner** | Planning | **P0 (Must-Have)** | Rich end-of-day wizard |
| **M6** | **To-Do & Task Management** | Productivity | **P0 (Must-Have)** | Task dependency DAGs, S3 file attachments, bulk actions |
| **M7** | **Goals & Milestones** | Personal Growth | **P0 (Must-Have)** | Supporting document uploads, standalone Projects entity |
| **M8** | **Habit Tracker** | Personal Growth | **P0 (Must-Have)** | Full-year GitHub-style heatmap (monthly grid/streak in MVP), push reminders |
| **M9** | **Financial Planner** | Finance | **P0 (Core) / P2 (Advanced)** | Investments portfolio, loan amortization calculator, multi-currency FX |
| **M10** | **Notes & Journal** | Life Journal | **P1 (Core)** | Full rich-text WYSIWYG/attachments, PIN-locked private vault |
| **M11** | **Calendar & Events** | Planning / Core | **P0 (Must-Have)** | External Google/iCal two-way sync, attendee email invitations |
| **M12** | **Analytics** | Analytics | **P1 (Core)** | Exportable annual achievement report |
| **M13** | **Intelligence (AI)** | Intelligence | **Deferred (Phase 2)** | Excluded from MVP UI & nav; no fake controls |

---

## 2. Detailed Module Specifications

### M0 · Authentication, Profile, Preferences & Settings
- **Screens:**
  - `/login` — Email & password sign-in, validation errors, redirect to `/`.
  - `/register` — Full name, email, password (strength rules), default currency (`INR`) / locale (`en-IN`) / timezone initialization.
  - `/settings` — Profile editor (name, avatar URL/initials, timezone, currency default `INR`, locale default `en-IN`, week-start day), Active Sessions/Devices list (revoke session), Security (change password), Account Export (JSON download), Account Deletion (explicit confirmation dialog + password re-authentication).
- **Workflows:** Register -> Issue HttpOnly session/refresh cookie -> Hydrate `/auth/me` -> Manage profile/sessions -> Logout / Delete account.
- **Dependencies:** Foundational to all other modules (`userId` ownership).

### M1 · Home Dashboard (`/`)
- **Screens & Widgets (`code.html` + Images 1–3):**
  - Top Header: Greeting (`Good morning/afternoon/evening, <FirstName>`), formatted current date, Global Search bar (queries tasks, events, notes, goals), Notification bell popover, User profile pill.
  - Hero Cover Card: Year title (`2027`), tagline (`Plan it. Live it. Achieve it.`), motivational prompt, mini current-month calendar widget with today highlighted and link to Monthly Planner.
  - Planner Index Strip: Color-coded quick-jump tiles to core modules (`Calendar`, `Weekly`, `Daily`, `To-Do`, `Goals`, `Finance`, `Habits`, `Notes`, `Journal`).
  - Core Widgets (all powered by live PostgreSQL records—zero hardcoded data):
    - **Today's Priorities / Focus** (top tasks due/prioritized today, checkbox toggle, `+ Add Task`).
    - **Upcoming Events** (today's scheduled events/appointments with time & location/context).
    - **1. Habit Toggles** (one-tap today's habit check-offs).
    - **2. Monthly Focus** (current month's objective statement + remaining budget in `en-IN`/`INR` or user currency).
    - **3. Quick Notes** (autosaved scratchpad note synced to Notes module).
    - **4. Habit Streaks** (active streak badges across habits).
    - **5. Financial Snapshot** (current month Income, Expenses, Net Savings, and `% Saved` Recharts donut chart).
    - **6. Goals Progress** (active goals with live computed `%` progress bars and quarter badge).
  - *Responsive Mobile Rule:* Prioritize `Today's Priorities`, `Habit Toggles`, `Upcoming`, and compact summary cards vertically on `<640px` viewports so mobile screens stay clean and uncrowded.
- **Dependencies:** Consumes aggregated read models from M3, M5, M6, M7, M8, M9, M10, M11.

### M2 · Yearly Planner (`/planner/yearly`)
- **Screens & Features:**
  - Year selector (default 2027, supports 2026–2030).
  - 12-month overview grid showing key milestones/major events per month.
  - Yearly Objectives list, Annual Financial Target summary (linked to M9), Monthly Goal Allocation view (assign goals to quarters/months), and Year-End Review reflection card.
- **Workflows:** Create yearly objective -> Link to measurable goal (M7) -> View milestones plotted across Jan–Dec.
- **Dependencies:** M7 (Goals/Milestones), M9 (Annual Budget/Targets), M11 (Major Events).

### M3 · Monthly Planner (`/planner/monthly`)
- **Screens & Features:**
  - Month switcher (with optional right-edge Jan–Dec stationery tabs on wide desktop).
  - View switcher (`PDF p.3`): **Calendar**, **List**, **Agenda**, and **Goals** views.
  - Monthly Focus statement, monthly objectives, scheduled events & task due dates, monthly budget summary (M9), habit consistency summary (M8), and monthly reflection.
- **Dependencies:** M6 (Tasks with due dates), M7 (Goals), M8 (Habit logs), M9 (Monthly budget), M11 (Calendar events).

### M4 · Weekly Planner (`/planner/weekly`)
- **Screens & Features:**
  - 7-day grid (respecting user's `weekStartsOn` preference: Sunday or Monday).
  - Weekly top priorities, time-blocking slots (linking tasks/events to start–end times), daily habit check strip, workload distribution indicator (tasks/hours per day), and Weekly Review note.
- **Dependencies:** M6 (Tasks), M8 (Habits), M11 (Events/Time blocks).

### M5 · Daily Planner (`/planner/daily`)
- **Screens & Features:**
  - Date picker (prev/next day + today jump).
  - **Top 3 Priorities** selector/toggles (pulled from M6 tasks flagged as daily priorities).
  - **Hourly Schedule** (time blocks & calendar events for the selected day).
  - Today's Habits checklist (M8), Reminders list, Daily Scratchpad/Reflection & End-of-Day Review (`JournalEntry` for that date in M10).
- **Dependencies:** M6, M8, M10, M11.

### M6 · To-Do & Task Management (`/tasks`)
- **Screens & Features:**
  - Filterable/sortable task list (status, priority `LOW | MEDIUM | HIGH | URGENT`, category, due date range, linked goal, search).
  - Task detail drawer/modal: title, description, priority, category, start date, due date/time, recurrence rule, subtasks/checklist items, linked Goal (M7), reminders, notes, and status (`TODO | IN_PROGRESS | DONE | ARCHIVED`).
  - *Phase 2+:* Task dependencies (`blockedBy`), file attachments, multi-select bulk actions.
- **Data Rule:** Tasks with a due date or scheduled time block automatically appear in Daily/Weekly/Monthly/Calendar views; tasks linked to a Goal automatically contribute to that Goal's progress.
- **Dependencies:** M7 (Goal linking), M11 (Calendar projection).

### M7 · Goals & Milestones (`/goals`)
- **Screens & Features:**
  - Goal cards grouped by category (`Career`, `Health`, `Finance`, `Learning`, `Personal`, custom) and timeframe/quarter (`Q1`–`Q4` / `2027`).
  - Goal Detail View: target metric (e.g., `24 books`, `$10,000`, or task-completion-based `%`), current value, deadline, status lifecycle (`NOT_STARTED | IN_PROGRESS | COMPLETED | PAUSED | ARCHIVED`), ordered **Milestones** checklist, and **Linked Tasks** (create or attach tasks from M6).
  - Progress Calculation: Automated percentage from completed linked tasks/milestones or numeric `currentValue / targetValue` (and optionally linked to a Savings Goal in M9!).
- **Dependencies:** M6 (Linked Tasks), M9 (Optional Financial Savings Goal link).

### M8 · Habit Tracker (`/habits`)
- **Screens & Features:**
  - Habit list with frequency (`DAILY`, `WEEKDAYS`, `CUSTOM_DAYS`, `X_PER_WEEK`), target count, color/icon, reminder time, current streak, and best streak.
  - One-tap daily completion toggle (dashboard & daily/habit views).
  - Monthly calendar grid / heatmap per habit showing completed, missed, and skipped days, completion `%`, and habit notes.
- **Dependencies:** M1, M3, M4, M5, M12 (Analytics).

### M9 · Financial Planner (`/finance`)
- **Screens & Features:**
  - **Overview:** Monthly Income, Expenses, Net Cash Flow, Savings Rate `%`, and Category Breakdown (Recharts Donut & Bar charts).
  - **Transactions:** Log and filter Income & Expense entries by category, account, date, and search.
  - **Budgets:** Monthly/annual budget limits per category with progress & variance alerts.
  - **Savings & Debt (`PDF p.3`):** Financial Accounts (Cash/Bank/Savings/Investment/Debt), Savings Goals & Emergency Fund trackers, Debt/Loan balances & repayment logs, Net Worth calculation (`Assets - Liabilities`).
- **Dependencies:** M1 (Financial Snapshot), M2/M3 (Targets & Monthly Budget), M7 (Optional Goal link), M12 (Financial Reports).

### M10 · Notes & Journal (`/notes`)
- **Screens & Features:**
  - Two coordinated tabs sharing one clean workspace:
    1. **Notes:** Pinning, color/tag organization, full-text search, markdown/structured notes, and quick-note scratchpad sync with Home Dashboard.
    2. **Daily Journal:** Date-based journal entries with **Mood** selector, **Gratitude** prompts, **Daily Reflection**, and a **Private** flag (protected by `userId` isolation and rendered with a privacy blur / hidden preview toggle in list and preview cards—no separate PIN lock in MVP).
- **Dependencies:** M1 (Quick Notes), M5 (Daily Reflection).

### M11 · Calendar & Events (`/calendar`)
- **Screens & Features:**
  - Unified calendar supporting **Year, Month, Week, Day, and Agenda** views (`PDF p.3`).
  - Aggregates **Calendar Events / Appointments** + **Tasks with due dates/time blocks** + **Goal Milestones** + **Habit schedules** from a single shared data query (no duplicate records).
  - Event CRUD: title, description, start/end datetime, all-day toggle, location/video link, color/category, recurrence rule (`RRULE`-compatible), reminder offset, and optional attendees list.
- **Dependencies:** Core aggregator for M1, M2, M3, M4, M5, M6, M7.

### M12 · Analytics (`/analytics`)
- **Screens & Features:**
  - Date-range selector (`This Week`, `This Month`, `Quarter`, `2027 Full Year`).
  - Real database-computed metrics (`PDF p.9`):
    - **Productivity:** Tasks completed vs. created, completion rate by priority/category, weekly trend chart.
    - **Goals & Habits:** Goal completion progress, habit consistency `%`, streak leaderboard.
    - **Finance:** Income vs. Expense cash-flow trend, budget variance by category, savings rate & net worth trend.
    - **Life Balance / Mood:** Journal mood distribution over time (M10).
- **Dependencies:** Read-only aggregation across M6, M7, M8, M9, M10.

### M13 · Intelligence (Deferred to Phase 2)
- **Scope:** Excluded from MVP navigation and UI so no placeholder or fake AI control appears (`PDF p.9` & approved scope). May be introduced cleanly in Phase 2 as a dedicated NestJS module.

### Global Quick Add (Cross-Cutting Modal)
- **Trigger:** Persistent button in desktop sidebar footer, keyboard shortcut (`Cmd/Ctrl + K` or `N`), and mobile bottom nav / FAB (`+`).
- **Behavior:** Context-aware preselection (e.g., opening from Finance preselects `Expense`; from Daily preselects `Task` with today's date), inline validation, saves directly via REST API and invalidates relevant TanStack Query caches so current screen updates immediately without navigation.
- **Supported Types (`PDF p.5`):** Task, Event, Goal, Habit, Note, Journal Entry, Expense, Income, Reminder.

---

## 3. Inter-Module Dependency Graph

```
                    +-----------------------+
                    |  M0: Auth & Settings  |
                    +-----------+-----------+
                                | (userId scope on all records)
        +-----------------------+-----------------------+
        |                       |                       |
        v                       v                       v
+---------------+       +---------------+       +---------------+
| M6: Tasks     |<----->| M7: Goals     |       | M9: Finance   |
| & Reminders   |       | & Milestones  |<----->| (Budgets,     |
+-------+-------+       +-------+-------+       | Savings, Debt)|
        |                       |               +-------+-------+
        +-----------+-----------+                       |
                    |                                   |
                    v                                   |
        +-----------------------+                       |
        | M11: Unified Calendar |<----+                 |
        | & Recurrence Engine   |     |                 |
        +-----------+-----------+     |                 |
                    |                 |                 |
        +-----------+-----------+     |                 |
        |     |           |     |     |                 |
        v     v           v     v     |                 |
      [M2]  [M3]        [M4]  [M5]    |                 |
      Year  Month       Week  Daily   |                 |
                                ^     |                 |
                                |     |                 |
                        +-------+-----+---+     +-------+-------+
                        | M8: Habits      |     | M10: Notes    |
                        | & Streak Logs   |     | & Journal     |
                        +--------+--------+     +-------+-------+
                                 |                      |
                                 +----------+-----------+
                                            |
                                            v
                        +-----------------------------------+
                        | M1: Home Dashboard & M12:Analytics|
                        +-----------------------------------+
```
