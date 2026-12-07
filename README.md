# 🏠 SoHin's Home 2.0 (Full-Stack Next.js PWA)

Upgraded from the single-file `Home App.html` into a modern **Next.js (App Router) + TypeScript + Tailwind CSS v4 + Recharts + Firebase PWA**, keeping **100% live compatibility** with your existing `home-app-data` Firestore & Storage collections.

## ✨ Reference-App Design & Features

| Module | Inspired By | Highlights |
| --- | --- | --- |
| **庫存與採買 (Inventory & Shopping)** | **Bring! × AnyList** | Clickable KPI alerts (low stock, expiring in 7d, expired), Bring! visual shopping tiles + AnyList checklist toggle, 1-tap frequent presets, expiry countdown badges, stock health bars, room management, one-tap Restock → Ledger + auto-complete chore, CSV export |
| **家務與週期 (Chores & Recurring)** | **Sweepy × Todoist** | Daily cleanliness progress bar, 14-day family points leaderboard, recurring maintenance countdowns (`已逾期` / `剩 X 天`), one-tap cycle completion or add-to-today |
| **每日記帳 (Daily Budget)** | **Copilot Money** | Dynamic daily allowance hero card, natural-language quick-add via `/api/parse-expense`, live category override, frequent shortcuts, member attribution, fixed monthly bills & custom categories |
| **月度報表 (Monthly Reports)** | **Copilot Money** | Month switcher, KPI cards (Expense / Income / Net Cashflow / Remaining / Daily Avg), interactive Recharts Daily Bar Chart with budget target line, Category Donut Chart, Family Member spend breakdown, Excel-ready UTF-8 CSV export |
| **健身訓練 (Gym Tracker)** | **Hevy × Strong** | Live active workout mode with elapsed timer, previous-session reference, automatic PR (1RM) detection, Warmup & Cooldown checklists, floating Web Audio Rest Timer, shared family templates (`gym_shared_templates`), Recharts 1RM & bodyweight progression charts |
| **家庭成員與 PWA** | **Native iOS / Linear** | Installable PWA (`manifest.webmanifest` + `sw.js`), OLED Dark / Crisp Light theme toggle, responsive Desktop Sidebar Rail + Mobile Glassmorphic Bottom Dock, Firebase Storage avatar upload, optional 4–6 digit Family Profile PIN lock (`/api/auth/pin`) |

## 🛠️ Architecture

- **Frontend**: Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts
- **Backend API Routes**:
  - `GET /api/health` — service & Firebase project health check
  - `POST /api/parse-expense` — natural-language Traditional Chinese / English expense parser
  - `POST /api/export/csv` — UTF-8 BOM Excel-compatible CSV export
  - `POST /api/auth/pin` — server-side salted SHA-256 PIN hashing & timing-safe verification
- **Database & Storage**: Existing Firebase project (`home-app-data`) across all 10 collections (`inventory`, `custom_shopping`, `chores`, `recurring_tasks`, `ledger`, `income`, `custom_categories`, `members`, `gym_data`, `gym_shared_templates`) + offline localStorage fallback
- **Legacy Reference**: Original single-file `Home App.html` is preserved untouched in the repository root.

## 🚀 Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables (Optional)

Copy `.env.example` to `.env.local` if you want to point to a different Firebase project (otherwise it connects directly to your existing `home-app-data` Firebase project):

```bash
cp .env.example .env.local
```

### Deployment

Ready for 1-click deployment on **Vercel** or **Firebase App Hosting**:

```bash
npm run build
npm run start
```
