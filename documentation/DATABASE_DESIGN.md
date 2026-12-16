# Database Design — Digital Life Planner 2027

> **Engine:** PostgreSQL (Neon Serverless) · **ORM:** Prisma  
> **Core Rule (`PDF p.7`):** *"Every user-owned record must be scoped to the authenticated user."* Single source of truth—no duplicate records for tasks linked to goals or events projected onto calendar views.

---

## 1. Entity Relationship Overview

```
User (1) ──┬── (1) UserPreference
           ├── (N) UserSession (device/session management)
           ├── (N) Goal ──┬── (N) GoalMilestone
           │              └── (N) Task (optional goalId FK — single record!)
           ├── (N) Task ──┬── (N) Subtask
           │              ├── (N) TaskDependency (Phase 2+)
           │              └── (N) Reminder
           ├── (N) CalendarEvent ──┬── (N) EventAttendee (Phase 2+)
           │                       └── (N) Reminder
           ├── (N) Habit ──── (N) HabitLog (unique per habitId + logDate)
           ├── (N) FinancialAccount ──── (N) FinancialTransaction
           ├── (N) Budget
           ├── (N) SavingsGoal (optionally linked to Goal)
           ├── (N) DebtAccount (or FinancialAccount type = DEBT/LOAN)
           ├── (N) Note
           ├── (N) JournalEntry (unique per userId + entryDate)
           ├── (N) Notification
           ├── (N) AuditEvent
           └── (N) Attachment (Phase 2+ with S3/R2 storage)
```

---

## 2. Enum Definitions

| Enum | Values |
|---|---|
| `TaskPriority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `TaskStatus` | `TODO`, `IN_PROGRESS`, `DONE`, `ARCHIVED` |
| `GoalCategory` | `CAREER`, `HEALTH`, `FINANCE`, `LEARNING`, `PERSONAL`, `RELATIONSHIPS`, `OTHER` |
| `GoalStatus` | `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`, `PAUSED`, `ARCHIVED` |
| `HabitFrequency` | `DAILY`, `WEEKDAYS`, `CUSTOM_DAYS`, `X_PER_WEEK` |
| `TransactionType` | `INCOME`, `EXPENSE`, `TRANSFER` |
| `AccountType` | `CASH`, `CHECKING`, `SAVINGS`, `INVESTMENT`, `CREDIT_CARD`, `LOAN` |
| `BudgetPeriod` | `MONTHLY`, `ANNUAL` |
| `MoodType` | `GREAT`, `GOOD`, `NEUTRAL`, `LOW`, `STRESSED` |
| `ReminderEntityType` | `TASK`, `EVENT`, `HABIT` |
| `NotificationChannel` | `IN_APP`, `EMAIL`, `PUSH` |

---

## 3. Core Tables & Schema Specification

### 3.1 Identity, Preferences & Sessions

#### `users`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `uuid()` | Primary user identifier |
| `email` | `VARCHAR(255)` | UNIQUE, NOT NULL | Normalized lowercase |
| `password_hash` | `TEXT` | NOT NULL | Argon2id hash |
| `full_name` | `VARCHAR(120)` | NOT NULL | Used in personalized greeting |
| `avatar_url` | `TEXT` | NULL | Optional profile image URL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | Auto-updated |

#### `user_preferences`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | UNIQUE, FK -> `users.id` ON DELETE CASCADE | 1:1 with user |
| `timezone` | `VARCHAR(64)` | NOT NULL, default `'Asia/Kolkata'` | IANA timezone (configurable in Settings) |
| `currency_code` | `CHAR(3)` | NOT NULL, default `'INR'` | Default `INR` (`₹`), configurable in Settings |
| `locale` | `VARCHAR(16)` | NOT NULL, default `'en-IN'` | Default `en-IN` (Indian numbering `₹2,50,000`), configurable in Settings |
| `week_starts_on` | `SMALLINT` | NOT NULL, default `0` | `0` = Sunday, `1` = Monday |
| `daily_focus_limit` | `SMALLINT` | NOT NULL, default `3` | Top priorities count |
| `dashboard_layout` | `JSONB` | NULL | Optional dashboard card ordering |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |

#### `user_sessions` (Device & Session Management — `PDF p.7`)
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed |
| `refresh_token_hash` | `TEXT` | NOT NULL | SHA-256 hash of opaque/JWT refresh token |
| `device_name` | `VARCHAR(120)` | NULL | Parsed User-Agent label (e.g., `Safari on iPhone`) |
| `ip_address` | `VARCHAR(45)` | NULL | Truncated/stored for security review |
| `last_active_at` | `TIMESTAMPTZ` | NOT NULL | |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL | Indexed for cleanup |
| `revoked_at` | `TIMESTAMPTZ` | NULL | Non-null = invalidated session |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |

---

### 3.2 Goals & Milestones

#### `goals`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, status)` |
| `title` | `VARCHAR(200)` | NOT NULL | |
| `description` | `TEXT` | NULL | |
| `category` | `GoalCategory` | NOT NULL | |
| `status` | `GoalStatus` | NOT NULL, default `'NOT_STARTED'` | |
| `target_year` | `SMALLINT` | NOT NULL, default `2027` | Supports Yearly Planner |
| `target_quarter` | `SMALLINT` | NULL | `1`–`4` (`Q4` badge in UI) |
| `target_month` | `SMALLINT` | NULL | `1`–`12` for Monthly Goal Allocation |
| `deadline` | `DATE` | NULL | |
| `metric_unit` | `VARCHAR(40)` | NULL | e.g., `books`, `USD`, `%` |
| `target_value` | `DECIMAL(14,2)` | NULL | Optional quantitative target |
| `current_value` | `DECIMAL(14,2)` | NOT NULL, default `0` | Calculated or manual |
| `color_token` | `VARCHAR(32)` | NULL | UI pastel accent token |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |
| `deleted_at` | `TIMESTAMPTZ` | NULL | Soft delete |

#### `goal_milestones`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Explicit tenant isolation |
| `goal_id` | `UUID` | FK -> `goals.id` ON DELETE CASCADE | Indexed `(goal_id, sort_order)` |
| `title` | `VARCHAR(200)` | NOT NULL | |
| `target_date` | `DATE` | NULL | Projected onto Calendar/Yearly views |
| `is_completed` | `BOOLEAN` | NOT NULL, default `false` | |
| `completed_at` | `TIMESTAMPTZ` | NULL | |
| `sort_order` | `INTEGER` | NOT NULL, default `0` | |

---

### 3.3 Tasks, Subtasks & Reminders

#### `task_categories`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Unique `(user_id, name)` |
| `name` | `VARCHAR(60)` | NOT NULL | |
| `color_token` | `VARCHAR(32)` | NOT NULL | |

#### `tasks`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, due_date, status)` |
| `goal_id` | `UUID` | NULL, FK -> `goals.id` ON DELETE SET NULL | **Single record links task -> goal** |
| `category_id` | `UUID` | NULL, FK -> `task_categories.id` ON DELETE SET NULL | |
| `title` | `VARCHAR(240)` | NOT NULL | |
| `notes` | `TEXT` | NULL | |
| `priority` | `TaskPriority` | NOT NULL, default `'MEDIUM'` | |
| `status` | `TaskStatus` | NOT NULL, default `'TODO'` | |
| `is_daily_priority` | `BOOLEAN` | NOT NULL, default `false` | Shows in "Today's Priorities / Focus" |
| `priority_date` | `DATE` | NULL | Date pinned as priority |
| `start_date` | `DATE` | NULL | |
| `due_date` | `DATE` | NULL | Shows in Daily/Weekly/Monthly/Calendar |
| `scheduled_start` | `TIMESTAMPTZ` | NULL | For Weekly/Daily time blocking |
| `scheduled_end` | `TIMESTAMPTZ` | NULL | |
| `recurrence_rule` | `VARCHAR(255)` | NULL | RFC 5545 `RRULE` string (e.g., `FREQ=WEEKLY;BYDAY=MO,WE`) |
| `parent_task_id` | `UUID` | NULL, FK -> `tasks.id` ON DELETE SET NULL | Optional template reference for recurrence exception |
| `completed_at` | `TIMESTAMPTZ` | NULL | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |
| `deleted_at` | `TIMESTAMPTZ` | NULL | Soft delete |

#### `subtasks`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | |
| `task_id` | `UUID` | FK -> `tasks.id` ON DELETE CASCADE | Indexed `(task_id, sort_order)` |
| `title` | `VARCHAR(200)` | NOT NULL | |
| `is_completed` | `BOOLEAN` | NOT NULL, default `false` | |
| `sort_order` | `INTEGER` | NOT NULL, default `0` | |

#### `reminders`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, remind_at, is_sent)` |
| `entity_type` | `ReminderEntityType` | NOT NULL | `TASK`, `EVENT`, `HABIT` |
| `task_id` | `UUID` | NULL, FK -> `tasks.id` ON DELETE CASCADE | |
| `event_id` | `UUID` | NULL, FK -> `calendar_events.id` ON DELETE CASCADE | |
| `habit_id` | `UUID` | NULL, FK -> `habits.id` ON DELETE CASCADE | |
| `remind_at` | `TIMESTAMPTZ` | NOT NULL | |
| `is_sent` | `BOOLEAN` | NOT NULL, default `false` | |

---

### 3.4 Calendar & Events

#### `calendar_events`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, start_at, end_at)` |
| `goal_id` | `UUID` | NULL, FK -> `goals.id` ON DELETE SET NULL | Optional link to major goal milestone |
| `title` | `VARCHAR(240)` | NOT NULL | |
| `description` | `TEXT` | NULL | |
| `location` | `VARCHAR(200)` | NULL | e.g., `Video Call`, `Calm Studio` |
| `start_at` | `TIMESTAMPTZ` | NOT NULL | |
| `end_at` | `TIMESTAMPTZ` | NOT NULL | Check constraint: `end_at >= start_at` |
| `is_all_day` | `BOOLEAN` | NOT NULL, default `false` | |
| `color_token` | `VARCHAR(32)` | NOT NULL, default `'sky-blue'` | |
| `recurrence_rule` | `VARCHAR(255)` | NULL | RFC 5545 `RRULE` |
| `recurrence_exceptions` | `JSONB` | NULL | Array of excluded ISO dates |
| `external_uid` | `VARCHAR(255)` | NULL | Unique `(user_id, external_uid)` prevents sync duplicates (`PDF p.5`) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |
| `deleted_at` | `TIMESTAMPTZ` | NULL | |

#### `event_attendees` *(Phase 2+ or lightweight label list in MVP)*
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | |
| `event_id` | `UUID` | FK -> `calendar_events.id` ON DELETE CASCADE | |
| `name` | `VARCHAR(120)` | NOT NULL | |
| `email` | `VARCHAR(255)` | NULL | |
| `rsvp_status` | `VARCHAR(24)` | NOT NULL, default `'PENDING'` | |

---

### 3.5 Habits & Completion Logs

#### `habits`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, is_archived)` |
| `name` | `VARCHAR(120)` | NOT NULL | e.g., `Hydrate 2L`, `Walk 30m` |
| `icon` | `VARCHAR(40)` | NULL | Lucide icon name |
| `color_token` | `VARCHAR(32)` | NOT NULL, default `'mint-green'` | |
| `frequency` | `HabitFrequency` | NOT NULL, default `'DAILY'` | |
| `target_days_of_week` | `SMALLINT[]` | NULL | `[1,2,3,4,5]` for weekdays |
| `target_per_week` | `SMALLINT` | NULL | Used when `X_PER_WEEK` |
| `reminder_time` | `TIME` | NULL | Optional daily reminder time |
| `notes` | `TEXT` | NULL | |
| `is_archived` | `BOOLEAN` | NOT NULL, default `false` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |

#### `habit_logs`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | |
| `habit_id` | `UUID` | FK -> `habits.id` ON DELETE CASCADE | |
| `log_date` | `DATE` | NOT NULL | Unique `(habit_id, log_date)` prevents duplicate daily check-ins |
| `completed` | `BOOLEAN` | NOT NULL, default `true` | |
| `note` | `TEXT` | NULL | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |

---

### 3.6 Financial Planner

#### `financial_accounts`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, type)` |
| `name` | `VARCHAR(120)` | NOT NULL | e.g., `Main Checking`, `Emergency Reserve`, `Student Loan` |
| `type` | `AccountType` | NOT NULL | Assets (`CASH, CHECKING, SAVINGS, INVESTMENT`) vs Liabilities (`CREDIT_CARD, LOAN`) |
| `balance` | `DECIMAL(14,2)` | NOT NULL, default `0` | Updated atomically inside transactions |
| `interest_rate` | `DECIMAL(5,2)` | NULL | Optional APR for loans/savings |
| `is_archived` | `BOOLEAN` | NOT NULL, default `false` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |

#### `financial_transactions`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, transaction_date, type)` |
| `account_id` | `UUID` | FK -> `financial_accounts.id` ON DELETE RESTRICT | |
| `type` | `TransactionType` | NOT NULL | `INCOME`, `EXPENSE`, `TRANSFER` |
| `category` | `VARCHAR(80)` | NOT NULL | e.g., `Salary`, `Housing`, `Groceries`, `Wellness` |
| `amount` | `DECIMAL(14,2)` | NOT NULL | Check constraint: `amount > 0` |
| `transaction_date` | `DATE` | NOT NULL | |
| `description` | `VARCHAR(240)` | NULL | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |
| `deleted_at` | `TIMESTAMPTZ` | NULL | Soft delete |

#### `budgets`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Unique `(user_id, category, period, year, month)` |
| `category` | `VARCHAR(80)` | NOT NULL | |
| `period` | `BudgetPeriod` | NOT NULL, default `'MONTHLY'` | |
| `year` | `SMALLINT` | NOT NULL | |
| `month` | `SMALLINT` | NULL | `1`–`12` for monthly, `NULL` for annual |
| `limit_amount` | `DECIMAL(14,2)` | NOT NULL | Check constraint: `limit_amount >= 0` |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |

#### `savings_goals`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | |
| `linked_goal_id` | `UUID` | NULL, FK -> `goals.id` ON DELETE SET NULL | Optional tie-in to M7 Goal |
| `name` | `VARCHAR(160)` | NOT NULL | e.g., `Emergency Savings Fund` |
| `is_emergency_fund` | `BOOLEAN` | NOT NULL, default `false` | |
| `target_amount` | `DECIMAL(14,2)` | NOT NULL | |
| `current_amount` | `DECIMAL(14,2)` | NOT NULL, default `0` | |
| `target_date` | `DATE` | NULL | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |

---

### 3.7 Notes, Journal & Planners

#### `notes`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, is_pinned, updated_at)` |
| `title` | `VARCHAR(200)` | NOT NULL | |
| `content` | `TEXT` | NOT NULL | Markdown/plain text |
| `tags` | `TEXT[]` | NOT NULL, default `'{}'` | GIN index for fast tag search |
| `is_pinned` | `BOOLEAN` | NOT NULL, default `false` | |
| `is_quick_scratchpad` | `BOOLEAN` | NOT NULL, default `false` | Syncs with Home Dashboard Quick Notes |
| `color_token` | `VARCHAR(32)` | NULL | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |
| `deleted_at` | `TIMESTAMPTZ` | NULL | |

#### `journal_entries`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Unique `(user_id, entry_date)` |
| `entry_date` | `DATE` | NOT NULL | Ties to Daily Planner end-of-day review |
| `mood` | `MoodType` | NULL | |
| `gratitude` | `TEXT` | NULL | |
| `reflection` | `TEXT` | NULL | |
| `is_private` | `BOOLEAN` | NOT NULL, default `false` | Blurs/hides preview in UI; strict `user_id` isolation |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |
| `deleted_at` | `TIMESTAMPTZ` | NULL | |

#### `planner_reviews` (Yearly / Monthly / Weekly Focus & Reflections)
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Unique `(user_id, scope_type, period_key)` |
| `scope_type` | `VARCHAR(16)` | NOT NULL | `'YEAR'`, `'MONTH'`, `'WEEK'` |
| `period_key` | `VARCHAR(16)` | NOT NULL | `'2027'`, `'2027-01'`, `'2027-W03'` |
| `focus_statement` | `TEXT` | NULL | Powers Monthly Focus card & planner headers |
| `reflection_text` | `TEXT` | NULL | Year-end / Monthly / Weekly review |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | |

---

### 3.8 Notifications, Audit & Future-Ready Tables

#### `notifications`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, read_at, created_at)` |
| `title` | `VARCHAR(160)` | NOT NULL | |
| `body` | `TEXT` | NOT NULL | |
| `link_path` | `VARCHAR(255)` | NULL | Deep link to entity |
| `read_at` | `TIMESTAMPTZ` | NULL | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |

#### `audit_events`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users.id` ON DELETE CASCADE | Indexed `(user_id, created_at)` |
| `action` | `VARCHAR(80)` | NOT NULL | e.g., `AUTH_LOGIN`, `PASSWORD_CHANGED`, `ACCOUNT_EXPORTED`, `FINANCE_TX_DELETED` |
| `entity_type` | `VARCHAR(50)` | NULL | |
| `entity_id` | `UUID` | NULL | |
| `metadata` | `JSONB` | NULL | Non-sensitive context only |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | |

#### Phase 2+ Tables (Deferred from 2-Day MVP; Schema-Ready)
- `task_dependencies` (`task_id`, `depends_on_task_id`)
- `attachments` (`id`, `user_id`, `entity_type`, `entity_id`, `object_key`, `mime_type`, `size_bytes`) — requires S3/Cloudflare R2
- `achievements` & `user_achievements`
- `sync_checkpoints` (`user_id`, `device_id`, `last_synced_at`)

---

## 4. Data Isolation & Index Checklist
1. Every table above (except `users` itself) contains a non-nullable `user_id` foreign key with `ON DELETE CASCADE`.
2. Every composite index leads with `user_id` so PostgreSQL satisfies tenant filtering cleanly at scale.
3. No API endpoint accepts `userId` in the request payload; `userId` is always injected from the verified authentication context.
