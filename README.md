# SplitLKR

**Live App:** [splitlkr.vercel.app](https://splitlkr.vercel.app)

An offline-first, full-stack Progressive Web App (PWA) for splitting trip, apartment, and shared group expenses in **Sri Lankan Rupees (LKR)** — built with React, Tailwind CSS, Supabase Realtime, Vercel Serverless Functions, and Gemini Vision receipt scanning.

---

## Key Features

- **Flexible Expense Splitting (6 Modes):**
  - Equal split with exact integer-cent rounding (Largest Remainder Method)
  - Exact LKR amounts, percentages, custom shares, multiple payers, and itemized receipt splits with proportional service charge & tax/VAT allocation
  - Built-in quick amount calculator (`2500 + 850`, `1200 * 3`) and multi-currency to LKR conversion
- **AI Receipt Scanning:**
  - Snap or upload a restaurant or grocery bill photo to extract merchant, date, category, individual line items, service charge, and taxes via a secure Vercel Serverless Function (`/api/scan-receipt`) powered by Gemini Vision
  - Automatically verifies extracted totals against the printed receipt grand total
- **Smart Debt Simplification & Settle Up:**
  - Greedy min-cash-flow algorithm reduces group transfers to the minimum number of payments, with a live toggle between simplified and direct debts
  - Record full or partial settlements tagged by payment method (Bank Transfer, Cash, FriMi/Genie, LankaQR)
  - Save optional member bank/payment details for 1-tap copy inside Balances and Settle Up
- **Real-Time Cloud Sync & Offline PWA:**
  - Works 100% locally offline out of the box (`localStorage` + Workbox service worker)
  - Optional Email/Password or Google sign-in via Supabase Auth unlocks real-time multi-user sync, 6-character invite codes, shareable WhatsApp invite links (`/?join=CODE`), and Row-Level Security (RLS)
- **Insights, Budgets & Exports:**
  - Interactive category spending donut chart and Paid vs. Fair Share member breakdown
  - Optional group budgets with visual progress bars and 80% / over-budget alerts
  - Monthly recurring bill templates for quick 1-tap logging
  - Printable A4 PDF statement export, clean WhatsApp settlement summaries, CSV export, and JSON backup/restore
- **Mobile-First UX:**
  - Installable standalone PWA with automatic background updates, light/dark mode, animated slide-out navigation drawer, floating quick-add button, and native-style hardware Back button navigation

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, Lucide Icons |
| **PWA & Offline** | `vite-plugin-pwa`, Workbox (`autoUpdate` precaching) |
| **Backend & Sync** | Supabase (PostgreSQL, Row-Level Security, Auth, Realtime) |
| **AI Receipt OCR** | Vercel Functions (`/api/scan-receipt`), Gemini Vision (`gemini-3.5-flash-lite`) |
| **Exports & Testing** | `jsPDF` + `jspdf-autotable` (lazy-loaded), Vitest |
| **Deployment** | Vercel |

---

## Project Structure

```text
├── api/
│   └── scan-receipt.js        # Serverless Gemini Vision receipt parser + custom metrics
├── public/
│   ├── favicon.svg
│   └── icons/                 # PWA app icons (192px, 512px, maskable, Apple touch)
├── supabase/
│   └── schema.sql             # Postgres tables, RLS policies, invite-code RPC, Realtime
└── src/
    ├── lib/
    │   ├── currency.js        # LKR formatting, cent math, quick calculator, FX defaults
    │   ├── splitEngine.js     # Pure split calculation engine (all 6 modes)
    │   ├── debtSimplifier.js  # Min-cash-flow & direct pairwise debt engines
    │   ├── receiptScanner.js  # Image optimization, scanner client, total verification
    │   ├── exporters.js       # WhatsApp summary & CSV generators
    │   └── pdfExporter.js     # Lazy-loaded printable A4 PDF statement builder
    ├── data/
    │   ├── storage.js         # Local-first persistence adapter
    │   ├── supabaseClient.js  # Supabase client setup
    │   ├── cloudStorage.js    # Cloud CRUD, Realtime subscriptions & local->cloud upload
    │   └── constants.jsx      # Categories, group types, payment methods, vector icons
    ├── hooks/
    │   ├── usePwa.js          # Service worker autoUpdate, install prompt, online status
    │   └── useTheme.js        # Light/Dark mode persistence
    └── components/            # Modular mobile-first React UI screens & modals
```

---

## Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional for offline-only use):**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-publishable-key
   GEMINI_API_KEY=your-gemini-api-key
   ```
   To enable cloud sync in your own Supabase project, run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   *(To test the `/api/scan-receipt` serverless endpoint locally, run `vercel dev`.)*

4. **Run unit tests & production build:**
   ```bash
   npm test
   npm run build
   ```

---

## Author

Built by **Nadun Deshitha** — [nadundeshitha.online](https://nadundeshitha.online) · [GitHub](https://github.com/nadundeshitha)
