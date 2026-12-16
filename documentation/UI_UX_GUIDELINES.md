# UI/UX Guidelines — Digital Life Planner 2027

> **Sources Inspected:** [design-theme.txt](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/design-theme.txt), [PDF Section 3–4](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/2027_Digital_Life_Planner_Developer_Instructions_Mind_Map.pdf), [code.html](file:///c:/Users/Z0187/Projects/2027-Digital-Life-Planner/reference/code.html), and Images 1–3.

---

## 1. Approved Visual Design System: Aurora Luxe + Vibrant Pastel

> **Locked Decision (C1):** **Aurora Luxe + Vibrant Pastel** (`design-theme.txt`, `PDF p.6`, Reference Image 3) is the **only** design system for this application. Do not mix or combine Warm Ivory Stationery tokens from `code.html` or Images 1–2.

- **Aesthetic Direction:** Signature modern SaaS-meets-editorial identity with soft aurora gradients, floating translucent white cards with subtle elevation, crisp dark-slate contrast on Cloud White backgrounds, and a refined dark-aurora desktop sidebar (`Reference Image 3`).
- **Locked Color Palette (`design-theme.txt`, `PDF p.6`):**
  - **Cloud White (Main Canvas):** `#F8FAFF`
  - **White Surface (Cards & Panels):** `#FFFFFF` (translucent glass variants e.g. `bg-white/90 backdrop-blur-md`)
  - **Electric Violet (Primary Actions & Active States):** `#6D28D9`
  - **Sky Blue (Calendar & Productivity):** `#38BDF8`
  - **Mint Green (Habits & Positive Progress):** `#34D399`
  - **Sunshine (Daily Priorities & Highlights):** `#FBBF24`
  - **Coral Pink (Goals & Achievements):** `#F472B6`
  - **Main Text:** `#172033`
  - **Secondary Text:** `#64748B`
- **Typography (`PDF p.6`):**
  - Selected Large Headings & Editorial Titles: `Playfair Display` (serif)
  - Body, UI Labels & Data: `Inter` (sans-serif, `tabular-nums` for dates, times, counters, and currency)
  - Restrained Script / Italic Accents: `Caveat` or italic serif (`"Life Edition"`, `"Plan it. Live it. Achieve it."`)

### Home Dashboard Responsive Layout
The Home Dashboard renders live database data across:
- **Hero Spread:** `2027` cover card + mini current-month calendar + Planner Index quick-jump tiles.
- **Core Activity & All 6 Approved Widgets:** Today's Priorities, Upcoming Events, **1. Habit Toggles**, **2. Monthly Focus**, **3. Quick Notes**, **4. Habit Streaks**, **5. Financial Snapshot**, and **6. Goals Progress**.
- **Mobile Density Rule:** On `<640px` viewports, stack priority/action cards cleanly with generous spacing and compact horizontal/2-up summaries so mobile screens remain scannable and uncrowded.

---

## 2. Responsive Breakpoints & Layout Architecture

| Breakpoint | Target Devices | Navigation Pattern | Grid Behavior |
|---|---|---|---|
| `< 640px` (Base / Mobile) | iPhone SE–Pro Max, Android phones | Fixed bottom nav (5 items: `Home`, `Calendar`, centered `Quick Add (+)`, `Tasks`, `More` drawer) + compact top header (menu/brand + greeting + bell + avatar) | Single-column stack; compact summaries; touch-optimized cards without overcrowding |
| `640px – 1023px` (`sm` / `md`) | Large phones landscape, iPad Mini/Air portrait, Android tablets | Bottom nav or collapsible drawer + visible header search bar | 2-column widget grid (`md:grid-cols-2`), 4–5 column Planner Index |
| `1024px – 1279px` (`lg`) | iPad landscape, 13" laptops | Persistent collapsible left sidebar (`236px` expanded / `72px` collapsed) + Quick Add button in sidebar footer | 3-column dashboard grid (`lg:grid-cols-3`), 12-column Hero Spread |
| `>= 1280px` (`xl`) | Desktop monitors | Full left sidebar + max-width `1200px` centered canvas + optional right-edge `JAN–DEC` quick month tabs | Spacious editorial padding (`px-8 py-6`), full multi-pane planner layouts |

**Critical Mobile Rule (`PDF p.5`):** *"Do not simply shrink desktop screens for mobile."*
- Monthly/Weekly calendar grids on mobile automatically switch to a **week strip + daily agenda list** (matching Image 2 & Image 3 Android/iPhone screens) rather than squeezing a 7-column dense desktop table into 375px.
- Modals on desktop (`Dialog`) adapt to bottom sheets (`Drawer`/`Sheet`) or full-screen panels on mobile.

---

## 3. Navigation Structure

### Desktop Left Sidebar (`12–13` Items)
1. **Home** (`/`)
2. **Calendar** (`/calendar`) *(added explicitly per `PDF p.3` & Image 3)*
3. **Yearly Planner** (`/planner/yearly`)
4. **Monthly Planner** (`/planner/monthly`)
5. **Weekly Planner** (`/planner/weekly`)
6. **Daily Planner** (`/planner/daily`)
7. **To-Do List** (`/tasks`)
8. **Goals** (`/goals`)
9. **Habits** (`/habits`)
10. **Financial Planner** (`/finance`)
11. **Notes & Journal** (`/notes`)
12. **Analytics** (`/analytics`)
13. **Settings** (`/settings`)
- **Sidebar Footer:** Persistent full-width **Quick Add** primary button (`+ Quick Add`).

### Mobile Bottom Bar + `More` Sheet (Approved 5-Slot Layout)
- Fixed bottom bar (`pb-safe` for iOS home indicator):
  1. `Home` (`/`)
  2. `Calendar` (`/calendar`)
  3. `Quick Add (+)` (Centered Electric Violet `#6D28D9` FAB opening Quick Add modal)
  4. `Tasks` (`/tasks`)
  5. `More` (opens bottom Sheet with Yearly, Monthly, Weekly, Daily, Goals, Habits, Finance, Notes & Journal, Analytics, Settings)

---

## 4. Component Design Guidelines (`shadcn/ui` + `Lucide React`)

1. **Cards & Surfaces:**
   - Rounded corners (`12px`–`20px` per `code.html`), subtle 1px borders, soft ambient shadow (`0 2px 10px rgba(...)`), consistent header/body/footer padding (`20px`–`24px`).
   - Color-coded status dots (`10px` circle) matching the module's pastel/vibrant token.
2. **Required Interactive States (`PDF p.9`):**
   - Every view and widget must handle: **Loading** (skeleton placeholders matching card geometry), **Empty** (friendly illustration/icon + CTA button to create first item), **Error** (clear message + Retry button), **Success** (toast notification), and **Confirmation** (AlertDialog before destructive actions like delete task/account).
3. **Numeric & Date Formatting:**
   - Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) on all dates, times, progress percentages, counters (`1 / 3 done`), and currency figures (`code.html` pattern).
   - Format dates via `date-fns` and currency via `Intl.NumberFormat(locale, { style: 'currency', currency })` — defaulting to **`en-IN`** and **`INR` (`₹`)** with Indian number grouping (`₹2,50,000`), configurable per user in Settings.
4. **Icons (`PDF p.6` + User Stack):**
   - Use **Lucide React** consistently (`16px`–`20px` inside buttons/nav, `strokeWidth={1.75}` for a refined editorial feel). Do not mix Material Symbols and Lucide.
5. **Motion (`PDF p.6`):**
   - Fast micro-interactions (`120ms–240ms`), zero blocking splash animations, honor `@media (prefers-reduced-motion: reduce)`.

---

## 5. Accessibility Requirements (`PDF p.5, p.6`)

- **Color Contrast:** Maintain WCAG 2.1 AA minimum (`>= 4.5:1` for body text, `>= 3:1` for large text and UI components). Note: pastel backgrounds (`#FBBF24`, `#38BDF8`, `#34D399`, `#F472B6`) must pair with dark text (`#172033`), never white text on bright pastels.
- **Touch Targets:** Minimum `44 × 44 px` clickable area on all buttons, checkboxes, nav links, and icon buttons on both desktop and mobile (`code.html` enforces `min-h-[44px]`).
- **Keyboard Navigation:** Full Tab/Shift+Tab traversal, Escape to close modals/drawers, visible `focus-visible:outline-2` focus rings, skip-to-content link.
- **Semantic HTML & ARIA:** Proper `<nav>`, `<main>`, `<aside>`, `<header>`, `<fieldset>/<legend>` for priority groups, `aria-pressed` on habit toggle buttons, `aria-current="page"` on active nav items, and `aria-live="polite"` on dynamic counters/save indicators.
- **Safe Area Support:** Use `viewport-fit=cover` and `env(safe-area-inset-bottom)` for iOS Safari bottom bar clearance.
