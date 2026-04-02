# FPU Situation Desk — Financial Peace Command Center

A comprehensive personal finance dashboard built on Dave Ramsey's **Financial Peace University** principles. Styled as a "situation desk" — a military-style command center for your financial life.

## Features

### Command Center Dashboard
- Live KPI cards: Monthly Income, Expenses, Net, Net Worth
- Income vs Expenses bar chart (YTD)
- Baby Steps progress tracker (all 7 Baby Steps with progress indicators)
- Debt Snowball target highlight
- Cash on Hand summary
- YTD snapshot with savings rate

### Data Entry
- Track income and expenses for:
  - **Household (joint)**
  - **Spouse 1 / Spouse 2** (individual)
  - **College Student** (separate income/expense tracking)
- 60+ income and expense categories with tax-deductible tagging
- FPU Envelope tracking system
- Tax category auto-assignment

### Financial Reports
| Report | Description |
|--------|-------------|
| Monthly Review | Detailed breakdown with pie charts, per-person summary, envelope tracking |
| Month-Over-Month | Side-by-side comparison with delta indicators |
| Year to Date | Cumulative chart, category breakdown table, savings rate |
| Year-End Review | Financial Health Score (0–100), Ramsey budget allocation vs actual, spending radar, goal checklist |

### Debt Snowball (Baby Step 2)
- Add all debts (credit cards, student loans, car loans, medical, etc.)
- Automatic smallest-to-largest ordering
- "TARGET" debt highlighted with glowing border
- Mark debts paid off → Victory Wall
- Mortgage tracked separately (Baby Step 6)

### Net Worth / Balance Sheet
- Cash accounts: Checking, Savings, Money Market, Emergency Fund
- Assets: Real estate, vehicles, retirement, investment accounts
- Liabilities pulled from debt tracker
- Live Net Worth calculation (Assets + Cash − Debt)

### Tax Summary
- Income by tax category (W-2, 1099, rental, investment, etc.)
- Deductions by tax category (Schedule A, above-the-line)
- Standard vs Itemized deduction comparison (MFJ 2024 threshold)
- Form references: 1040, Schedule A/C/E, Form 8863, 8889, 2441
- Student-specific tax items (AOTC, student loan interest, scholarships)
- Monthly deductible tracker

### Household Profile
- Name your household and both spouses
- Set current Baby Step
- Emergency Fund goal amount
- Retirement contribution target (%)
- Notes / goals

## Tech Stack
- **Frontend:** React + TypeScript + Tailwind CSS + shadcn/ui + Recharts
- **Backend:** Express.js + Drizzle ORM + SQLite (better-sqlite3)
- **Build:** Vite

## Running Locally

```bash
npm install
npm run dev
```

Opens at `http://localhost:5000`

## About Dave Ramsey's 7 Baby Steps

1. **BS1** — Save $1,000 starter emergency fund
2. **BS2** — Pay off all debt (debt snowball: smallest to largest)
3. **BS3** — Save 3–6 months of expenses (full emergency fund)
4. **BS4** — Invest 15% of household income in retirement
5. **BS5** — Save for children's college (529/ESA)
6. **BS6** — Pay off the home early
7. **BS7** — Build wealth and give generously

> ⚠️ This app is a personal finance tracking tool. Consult a qualified CPA or financial advisor for tax filing and investment decisions.

---
Built with [Perplexity Computer](https://perplexity.ai) · GitHub: [marez8505](https://github.com/marez8505)
