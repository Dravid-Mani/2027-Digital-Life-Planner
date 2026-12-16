# API Specification — Digital Life Planner 2027

> **Base URL:** `/api/v1` (Swagger UI served at `/api/docs` in development/staging; gated or disabled in production if preferred)  
> **Content-Type:** `application/json`  
> **Authentication:** HttpOnly Cookie (`access_token` + `refresh_token`) on every endpoint unless explicitly marked `Public`.

---

## 1. Standard Conventions & Error Format

### Standard Success Envelope
- Single item / action: `{ "data": { ... } }`
- Paginated collection:
```json
{
  "data": [ ... ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```

### Standard Error Response (RFC-style JSON)
```json
{
  "statusCode": 422,
  "error": "ValidationError",
  "message": "Input validation failed",
  "details": [
    { "field": "dueDate", "message": "dueDate must be a valid ISO-8601 date" }
  ],
  "timestamp": "2026-12-15T06:54:01.000Z",
  "path": "/api/v1/tasks"
}
```

### Common HTTP Status Codes
- `200 OK` / `201 Created` / `204 No Content`
- `400 Bad Request` (malformed JSON / query)
- `401 Unauthorized` (missing, expired, or invalid session cookie)
- `403 Forbidden` (authenticated, but action disallowed)
- `404 Not Found` (returned both when record does not exist **and** when record belongs to another user—prevents existence probing)
- `409 Conflict` (duplicate email, duplicate daily habit log, optimistic concurrency conflict)
- `422 Unprocessable Entity` (DTO validation error)
- `429 Too Many Requests` (rate limiter triggered)

---

## 2. Endpoints by Module

### 2.1 Authentication & Sessions (`/auth`)
| Method | Endpoint | Auth | Purpose & Key Payload / Response |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Body: `{ email, password, fullName, timezone?, currencyCode?, locale? }`. Hashes password with Argon2id, creates User + default UserPreference (`INR`, `en-IN`, `Asia/Kolkata` defaults), sets `HttpOnly` auth cookies. Returns `201` with user summary. |
| `POST` | `/auth/login` | Public | Body: `{ email, password }`. Rate-limited (5 req/min/IP+email). Sets `access_token` + `refresh_token` HttpOnly cookies. |
| `POST` | `/auth/refresh` | Cookie (`refresh_token`) | Rotates refresh token in `user_sessions`, issues fresh `access_token` + `refresh_token` cookies. |
| `POST` | `/auth/logout` | Required | Revokes current `user_sessions` row, clears auth cookies. |
| `GET` | `/auth/me` | Required | Returns authenticated user profile + preferences. |
| `GET` | `/auth/sessions` | Required | Lists active devices/sessions (device name, last active, current flag). |
| `DELETE` | `/auth/sessions/:sessionId` | Required | Revokes a specific remote session. |
| `POST` | `/auth/change-password` | Required | Body: `{ currentPassword, newPassword }`. Verifies current password, revokes other sessions. |

### 2.2 User Profile, Preferences & Account Lifecycle (`/users`)
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `PATCH` | `/users/me` | Required | Update `fullName`, `avatarUrl`. |
| `PATCH` | `/users/me/preferences` | Required | Update `timezone`, `currencyCode`, `locale`, `weekStartsOn`, `dailyFocusLimit`, `dashboardLayout`. |
| `GET` | `/users/me/export` | Required | Streams JSON export of all user-owned planner data (`PDF p.7`). |
| `DELETE` | `/users/me` | Required | Body: `{ password }`. Verifies password, cascades delete user & all records, clears cookies. |

### 2.3 Home Dashboard & Global Search (`/dashboard`, `/search`, `/notifications`)
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/dashboard?date=YYYY-MM-DD` | Required | Returns live database-backed home payload: greeting context, `todayPriorities`, `upcomingEvents`, `habitToggles`, `monthlyFocus`, `quickNote`, `habitStreaks`, `financialSnapshot`, and `goalsProgress`. |
| `GET` | `/search?q=keyword&limit=20` | Required | Global search across user's `tasks`, `calendar_events`, `goals`, `notes`, and `journal_entries`. |
| `GET` | `/notifications` | Required | Lists user notifications (unread count + recent items). |
| `PATCH` | `/notifications/:id/read` | Required | Marks notification as read. |

### 2.4 Tasks & Subtasks (`/tasks`)
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/tasks` | Required | Query: `status`, `priority`, `goalId`, `categoryId`, `dueFrom`, `dueTo`, `isDailyPriority`, `search`, `page`, `limit`. |
| `POST` | `/tasks` | Required | Body: `{ title, notes?, priority?, status?, goalId?, categoryId?, isDailyPriority?, priorityDate?, startDate?, dueDate?, scheduledStart?, scheduledEnd?, recurrenceRule?, subtasks?: [{ title }] }`. |
| `GET` | `/tasks/:id` | Required | Single task with subtasks and reminders. |
| `PATCH` | `/tasks/:id` | Required | Partial update; automatically sets/clears `completedAt` when status transitions to/from `DONE`. |
| `DELETE` | `/tasks/:id` | Required | Soft deletes task (`deletedAt`). |
| `POST` | `/tasks/:id/subtasks` | Required | Add subtask. |
| `PATCH` | `/tasks/:id/subtasks/:subtaskId` | Required | Toggle or rename subtask. |
| `DELETE` | `/tasks/:id/subtasks/:subtaskId` | Required | Remove subtask. |
| `GET` | `/task-categories` / `POST` | Required | List or create user's custom task categories. |

### 2.5 Goals & Milestones (`/goals`)
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/goals` | Required | Query: `year`, `quarter`, `month`, `category`, `status`. Returns goals with computed `progressPercent`, milestone counts, and linked task counts. |
| `POST` | `/goals` | Required | Create goal + optional initial milestones. |
| `GET` | `/goals/:id` | Required | Goal detail including milestones and linked tasks (`M6`). |
| `PATCH` | `/goals/:id` | Required | Update goal fields or lifecycle status. |
| `DELETE` | `/goals/:id` | Required | Soft deletes goal; unlinks tasks (`goalId = null`). |
| `POST` | `/goals/:id/milestones` | Required | Add milestone (`title`, `targetDate`). |
| `PATCH` | `/goals/:id/milestones/:milestoneId` | Required | Toggle `isCompleted`, edit title/date. |
| `DELETE` | `/goals/:id/milestones/:milestoneId` | Required | Delete milestone. |

### 2.6 Habits (`/habits`)
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/habits?date=YYYY-MM-DD&month=YYYY-MM` | Required | Lists active habits with today's status, current/best streaks, and monthly completion logs. |
| `POST` | `/habits` | Required | Create habit (`name`, `frequency`, `targetDaysOfWeek?`, `targetPerWeek?`, `colorToken?`, `icon?`, `reminderTime?`). |
| `PATCH` | `/habits/:id` | Required | Update or archive habit. |
| `DELETE` | `/habits/:id` | Required | Delete habit and logs. |
| `PUT` | `/habits/:id/logs/:date` | Required | Idempotent upsert of completion (`{ completed: true|false, note? }`) for `YYYY-MM-DD`. |

### 2.7 Calendar & Unified Planner Views (`/calendar`, `/planners`)
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/calendar/feed?from=ISO&to=ISO&types=event,task,milestone,habit` | Required | **Single-source-of-truth feed** projecting events (with RRULE expansion), dated tasks, goal milestones, and habit instances for Month/Week/Day/Year/Agenda views. |
| `POST` | `/calendar/events` | Required | Create event (`title`, `description?`, `location?`, `startAt`, `endAt`, `isAllDay?`, `colorToken?`, `recurrenceRule?`, `goalId?`). |
| `PATCH` | `/calendar/events/:id` | Required | Update event. |
| `DELETE` | `/calendar/events/:id` | Required | Soft delete event. |
| `GET` | `/planners/reviews?scope=YEAR|MONTH|WEEK&periodKey=2027-01` | Required | Fetch planner focus statement and reflection for Yearly/Monthly/Weekly views. |
| `PUT` | `/planners/reviews` | Required | Upsert `{ scopeType, periodKey, focusStatement?, reflectionText? }`. |

### 2.8 Financial Planner (`/finance`)
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/finance/summary?year=2027&month=1` | Required | Returns monthly/annual `totalIncome`, `totalExpenses`, `netSavings`, `savingsRatePercent`, `budgetRemaining`, `netWorth`, and category breakdown. |
| `GET` / `POST` | `/finance/accounts` | Required | List or create accounts (`Checking`, `Savings`, `Investment`, `Loan`, etc.). |
| `PATCH` | `/finance/accounts/:id` | Required | Update account metadata/archive. |
| `GET` / `POST` | `/finance/transactions` | Required | Query (`from`, `to`, `type`, `category`, `accountId`, `page`, `limit`) or create transaction inside DB `$transaction` updating account balance. |
| `PATCH` / `DELETE` | `/finance/transactions/:id` | Required | Edit or soft-delete transaction while atomically reconciling account balance. |
| `GET` / `PUT` | `/finance/budgets` | Required | List monthly/annual budgets with actual spend; upsert budget limit for `(category, period, year, month)`. |
| `GET` / `POST` / `PATCH` | `/finance/savings-goals` | Required | Manage emergency fund & savings targets. |

### 2.9 Notes & Journal (`/notes`, `/journal`)
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/notes?search=&tag=&pinned=` | Required | List user notes ordered by `isPinned DESC, updatedAt DESC`. |
| `POST` | `/notes` | Required | Create note (`title`, `content`, `tags?`, `isPinned?`, `isQuickScratchpad?`). |
| `PATCH` | `/notes/:id` | Required | Update note (supports debounced autosave from Dashboard Quick Notes). |
| `DELETE` | `/notes/:id` | Required | Soft delete note. |
| `GET` | `/journal?from=YYYY-MM-DD&to=YYYY-MM-DD` | Required | List daily journal entries (`mood`, `gratitude`, `reflection`, `isPrivate`). |
| `PUT` | `/journal/:date` | Required | Upsert daily journal entry for `YYYY-MM-DD`. |
| `DELETE` | `/journal/:date` | Required | Soft delete journal entry. |

### 2.10 Analytics (`/analytics`)
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/analytics/overview?from=YYYY-MM-DD&to=YYYY-MM-DD` | Required | Computes real database metrics (`PDF p.9`): task completion rate & weekly series, goal progress summary, habit consistency `%` & streaks, income vs. expense series, budget variance, and journal mood counts. |

---

## 3. Validation & Rate Limiting Rules
- **Global `ValidationPipe`:** `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`. Rejects unknown fields to prevent mass-assignment.
- **UUID Param Validation:** `ParseUUIDPipe` on all `:id` route parameters.
- **Rate Limiting (`@nestjs/throttler`):**
  - Default API: `120 requests / minute / IP`.
  - Auth endpoints (`/auth/login`, `/auth/register`, `/auth/refresh`): Strict `5–10 requests / minute / IP`.
