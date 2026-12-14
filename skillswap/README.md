# SkillSwap — Peer Skill Exchange & Time-Credit Platform

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-5B4BFF?style=for-the-badge&logo=vercel)](https://skillswap-lake-three.vercel.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=000)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=fff)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=fff)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=fff)](https://tailwindcss.com)

> **Author:** **Mohit Vishwakarma**  
> **Roll Number:** `2601070059`  
> **MSU ID:** `261812200027`  
> **Live Public URL:** **https://skillswap-lake-three.vercel.app** *(No login or backend required)*

---

## Problem & Time-Credit Economy Overview

Students and peers possess valuable practical skills—Python, Figma prototyping, acoustic guitar, linear algebra, SQL tuning, public speaking—yet 1-on-1 mentorship is often gated by high hourly fees or uncoordinated favors.

**SkillSwap** replaces cash with a transparent **peer-to-peer time-credit economy**:
- **10 Starting Credits:** Every member starts with **10 Credits**.
- **Zero Cash, Whole-Number Credits:** Mentors price `30` or `60`-minute 1-on-1 sessions between **1 and 5 Credits** (always formatted in full `"Credits"`).
- **Ledger-Derived Balance Invariant:** Member balances are never stored as mutable numbers—every balance is strictly computed as `10 + sum(ledger entries for member)`.
- **Zero-Auth Client Persistence:** All state, bookings, ratings, and ledger transactions persist automatically in browser `localStorage` (`skillswap_state_v1`) and survive page refreshes.

---

## Complete Feature Breakdown (5 Core Modules + Extras)

### 1. Skill Marketplace (`src/components/MarketplaceView.tsx`)
- **14 Pre-Seeded Offers** across 6 categories (`Coding & AI`, `Design & Creative`, `Music & Arts`, `Math & Science`, `Communication`, `Productivity & Career`) with `Beginner`, `Intermediate`, and `Advanced` levels, `30`/`60`-minute durations, `1–5` Credit pricing, and upcoming 7-day open slots.
- **Combined Discovery Controls:** Search by skill title, mentor name, or tags; filter by category and level; and sort by **Top Rated**, **Credits: Low to High**, **Credits: High to Low**, or **Most Open Slots**.
- **Built-In Protections:** Displays **Fully Booked** when open future slots = `0` (disabling booking) and **Your Offer** when the active member is the mentor (blocking self-booking).
- **Category Recommendations:** **"Recommended for You"** dynamically recommends open offers matching categories the active member has booked or completed (formatted cleanly via `Intl.ListFormat`).
- **Top Mentors Leaderboard:** Ranks mentors by completed sessions and live average ratings.

### 2. Credit Wallet & Ledger Invariant (`src/components/WalletView.tsx`)
- **Strict Accounting:** Displays **Available Balance** (`10 + net ledger sum`), **Held in Escrow** (sum of active `Booked` sessions), **Total Mentor Earnings**, and **Net Learning Spend**.
- **Immutable Audit Trail:** Logs every `BOOKING_DEBIT`, `CANCELLATION_REFUND`, and `MENTOR_EARNING` with unique Transaction ID (`TX-...`), timestamp, related Session ID (`BK-...`), Offer ID (`OFF-...`), description, and signed whole-number Credit amount.
- **Download CSV:** One-click RFC-4180 CSV export (`skillswap-ledger-<member>.csv`) of the active member's complete ledger.

### 3. Session Booking & 5 Guardrails (`src/store/skillswapStore.ts`)
Every booking attempt runs through `bookSessionTransition`, enforcing all 5 rules with specific error feedback:
1. **Insufficient Credits:** Blocks booking when `balance < offer.creditCost`.
2. **Past or Taken Slot:** Blocks slots where `slot.startTime <= now` or `slot.bookedBySessionId !== null`.
3. **3-Active-Booking Cap:** Blocks learners who already have `3` active (`Booked`) sessions (`"Maximum 3 active bookings allowed..."`).
4. **Time-Overlap Detection:** Blocks conflicting slots (`newStart < existingEnd && newEnd > existingStart`) against any active `Booked` session.
5. **Self-Booking Block:** Blocks learners from booking their own mentored offers.

Valid bookings immediately record a negative ledger entry, lock the slot, issue a unique Booking ID (`BK-...`), and update `localStorage`.

### 4. My Sessions, 2-Hour Refund Rule & Ratings (`src/components/SessionsView.tsx`)
- **Cancellation Policy & Preview Modal:** Only `Booked` sessions can be cancelled. Before confirming, a refund preview modal computes:
  - `>= 2 hours` before start: **100% Refund** (`cost` Credits).
  - `< 2 hours` before start: **50% Refund rounded down** (`Math.floor(cost / 2)` Credits).
- Cancelling transitions status to `Cancelled`, immediately frees the slot for other learners, and appends a `CANCELLATION_REFUND` ledger entry.
- **One-Time Ratings:** After a session is `Completed`, the learner can submit **one** `1–5` star rating, recalculating the offer's live average rating and blocking duplicate submissions.

### 5. Mentor Desk & Evaluator Tools (`src/components/MentorDeskView.tsx`, `src/components/InkHero.tsx`, `src/components/Navbar.tsx`)
- **Validated Offer Creation:** Rejects empty titles/descriptions, non-integer or out-of-range Credit costs (`1–5`), `0` time slots, past slots, or overlapping slots within the same offer.
- **Bookings Queue:** Displays bookings on the mentor's offers sorted ascending by start time.
- **Post-Start-Time Completion:** **Mark Completed** is allowed only when `status === 'Booked'` and `now >= session.startTime`; blocks early completion or `Cancelled` sessions. Credits the mentor's wallet with a `MENTOR_EARNING` entry.
- **Interactive Ink Hero & Evaluator Controls:** Features Kokonut UI's WebGL2 `InkBackground` with colorful coral-pink-indigo gradient ink (`#FF7849` → `#EC4899` → `#5B4BFF`), sticky identity header, **Demo Member Switcher** (5 pre-seeded personas), 1-click **Evaluator Quick-Test Hub**, **Dark/Light Mode**, and **Reset Demo**.

---

## Architecture & Tech Stack

- **Frontend:** React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4
- **Interactive Motion & Shaders:** Kokonut UI `InkBackground` (WebGL2 fluid simulation), Framer Motion, `lucide-react`
- **Single Source of Truth:** [`src/store/skillswapStore.ts`](src/store/skillswapStore.ts) encapsulates all state types, pure state transitions, validation guards, relative-time seed generator, leaderboard/recommendation selectors, CSV formatter, and `localStorage` persistence.

```text
skillswap/
├── index.html
├── package.json
├── vercel.json                        # SPA rewrite rule for Vercel
├── vite.config.ts
└── src/
    ├── App.tsx                        # Workspace shell, Quick-Test Hub & toasts
    ├── index.css                      # Tailwind v4 + light/dark color-scheme
    ├── store/
    │   └── skillswapStore.ts          # Centralized store, rules & seed generator
    └── components/
        ├── kokonutui/ink-background.tsx  # Interactive WebGL2 ink canvas
        ├── InkHero.tsx                # Compact 82vh colorful Ink Hero
        ├── Navbar.tsx                 # Single-row sticky bar + switcher + theme
        ├── MarketplaceView.tsx        # Catalog, filters, recommendations, leaderboard
        ├── SessionsView.tsx           # Bookings, refund preview modal & 1–5 ratings
        ├── WalletView.tsx             # Ledger balance, escrow & CSV download
        └── MentorDeskView.tsx         # Offer creator & post-start completion desk
```

---

## 2-Minute Cold-Link Evaluator Test Guide

Open **https://skillswap-lake-three.vercel.app** (or run locally) and verify all **14 core edge cases** in under 2 minutes:

1. **Identity & Ink Hero:** Confirm **Mohit Vishwakarma**, **Roll No: 2601070059**, and **MSU ID: 261812200027** appear in both the Ink Hero and sticky navbar; move/click on `"SkillSwap"` to ripple the coral-pink-indigo ink.
2. **Search, Filter & Sort:** On **Skill Marketplace**, filter by Category/Level, search `"Python"` or `"Kabir"`, and test sorting (`Top Rated`, `Credits: Low to High`, etc.).
3. **Self-Booking & Fully Booked Guards:** Locate `"UI/UX Prototyping with Figma Auto-Layout"` (`Your Offer` badge) and `"Technical Interview Mock & Resume Tear-Down"` (`Fully Booked` badge, `0` open slots).
4. **Past Slot Guard:** Expand `"Python Data Structures & Fast Problem Solving"` (`OFF-101`) and click **Past Slot** → blocked with past-timestamp error.
5. **Time-Overlap Guard:** As Mohit (`BK-1003` at `now + 45m`), try booking `OFF-101`'s `now + 45m` slot → blocked with overlap error.
6. **3-Active-Booking Cap Guard:** Click **Cap (3) Guard** in the Evaluator Quick-Test Hub (switches to **Priya Sharma**, `3/3` active) → blocked with `"Maximum 3 active bookings allowed..."`.
7. **Low Credits Guard:** Click **Low Credits Guard** (switches to **Aarav Mehta**, `2 Credits`) → blocked with `"Insufficient Credits..."`.
8. **Valid Booking & Ledger Debit:** Switch to **Ananya Iyer** (`10 Credits`), book any open slot → balance updates (`10 → 10 - cost Credits`), Booking ID issued, entry added to **Credit Wallet**.
9. **< 2h Cancellation (50% Rounded Down):** Click **`< 2h Refund (50%)`** → opens refund preview for Mohit's `~45m` session (`BK-1003`, `2 Credits` → `1 Credit` refunded). Confirm cancellation and verify slot reopens + ledger entry logged.
10. **>= 2h Cancellation (100% Refund):** Click **`>= 2h Refund (100%)`** → opens refund preview for Mohit's `~5h` session (`BK-1004`, `3 Credits` → `3 Credits` refunded). Confirm and check balance.
11. **One-Time Rating & Duplicate Block:** Click **`Rate Session`** → click `5` stars on `BK-1009`; confirm offer average updates and clicking `"Locked (1 max)"` blocks duplicate ratings.
12. **Mentor Completion (Post-Start vs Early Block):** Click **`Mentor Completion`** → on **Mentor Desk**, verify upcoming session `BK-1002` (`in 4h`) is blocked before start time, while `BK-1001` (`35m ago`) completes and credits Mohit's wallet (`+3 Credits`).
13. **Offer Creation Validation & CSV Export:** In **Mentor Desk**, test submitting empty fields / `6` Credits / `0` slots (all blocked); then open **Credit Wallet** and click **Download CSV**.
14. **Persistence & Reset Demo:** Refresh the browser page (`F5` / `Cmd+R`) to confirm all changes persist in `localStorage`, then click **Reset Demo** to restore fresh relative-time seed data.

---

## Local Setup

```bash
git clone https://github.com/itsmohit2307-glitch/Problem-solving-in-python.git
cd Problem-solving-in-python/skillswap
npm install
npm run dev
```

To run type-checking and production build verification:
```bash
npx tsc --noEmit
npm run build
```

---

## AI Tools Used & Known Limitations

- **AI Tools Used:** Built and verified with **Antigravity (Google DeepMind)** for TypeScript architecture, WebGL2 ink shader theming, UI/UX layout auditing, and invariant verification.
- **Known Limitations:** State is persisted client-side per browser via `localStorage` without a remote multi-user database. The **Demo Member Switcher** and **Reset Demo** controls allow full multi-member evaluation (learner, mentor, low-credit, and cap-limit flows) from a single browser session.
