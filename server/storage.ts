
import { drizzle } from "drizzle-orm/better-sqlite3";
import BetterSqlite3 from "better-sqlite3";
import { eq, and } from "drizzle-orm";
import * as schema from "@shared/schema";

const sqlite = new BetterSqlite3("fpu.db");
export const db = drizzle(sqlite);

// Create tables
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS household_profile (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL DEFAULT 'My Household',
    spouse1_name TEXT NOT NULL DEFAULT '',
    spouse2_name TEXT NOT NULL DEFAULT '',
    baby_step INTEGER NOT NULL DEFAULT 1,
    emergency_fund_goal REAL NOT NULL DEFAULT 1000,
    debt_snowball_json TEXT NOT NULL DEFAULT '[]',
    retirement_goal_pct REAL NOT NULL DEFAULT 15,
    mortgage_balance REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS cash_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    account_type TEXT NOT NULL DEFAULT 'checking',
    owner TEXT NOT NULL DEFAULT 'household',
    balance REAL NOT NULL DEFAULT 0,
    last_updated TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    asset_type TEXT NOT NULL DEFAULT 'real_estate',
    owner TEXT NOT NULL DEFAULT 'household',
    value REAL NOT NULL DEFAULT 0,
    loan_balance REAL NOT NULL DEFAULT 0,
    last_updated TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS debts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    debt_type TEXT NOT NULL DEFAULT 'credit_card',
    owner TEXT NOT NULL DEFAULT 'household',
    balance REAL NOT NULL DEFAULT 0,
    minimum_payment REAL NOT NULL DEFAULT 0,
    interest_rate REAL NOT NULL DEFAULT 0,
    is_mortgage INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_paid_off INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS monthly_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    owner TEXT NOT NULL DEFAULT 'household',
    category TEXT NOT NULL,
    subcategory TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    amount REAL NOT NULL DEFAULT 0,
    entry_type TEXT NOT NULL DEFAULT 'expense',
    is_tax_deductible INTEGER NOT NULL DEFAULT 0,
    tax_category TEXT NOT NULL DEFAULT '',
    is_envelope INTEGER NOT NULL DEFAULT 0,
    envelope_name TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    transaction_date TEXT NOT NULL DEFAULT '',
    is_recurring INTEGER NOT NULL DEFAULT 0,
    recurring_frequency TEXT NOT NULL DEFAULT '',
    recurring_end_date TEXT NOT NULL DEFAULT '',
    recurring_group_id TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS debt_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    debt_id INTEGER NOT NULL,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    is_principal INTEGER NOT NULL DEFAULT 1,
    notes TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    category TEXT NOT NULL,
    owner TEXT NOT NULL DEFAULT 'household',
    budgeted_amount REAL NOT NULL DEFAULT 0
  );
`);

// Migrate existing databases — add new columns if they don't exist yet
const migrateColumns = [
  `ALTER TABLE monthly_entries ADD COLUMN transaction_date TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE monthly_entries ADD COLUMN is_recurring INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE monthly_entries ADD COLUMN recurring_frequency TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE monthly_entries ADD COLUMN recurring_end_date TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE monthly_entries ADD COLUMN recurring_group_id TEXT NOT NULL DEFAULT ''`,
];
for (const sql of migrateColumns) {
  try { sqlite.exec(sql); } catch (_) { /* column already exists */ }
}

// Seed default profile if empty
const existing = db.select().from(schema.householdProfile).get();
if (!existing) {
  db.insert(schema.householdProfile).values({
    name: "My Household",
    spouse1Name: "",
    spouse2Name: "",
    babyStep: 1,
    emergencyFundGoal: 1000,
    debtSnowballJson: "[]",
    retirementGoalPct: 15,
    mortgageBalance: 0,
    notes: "",
  }).run();
}

export interface IStorage {
  // Profile
  getProfile(): schema.HouseholdProfile | undefined;
  updateProfile(data: schema.InsertHouseholdProfile): schema.HouseholdProfile;

  // Cash Accounts
  getCashAccounts(): schema.CashAccount[];
  createCashAccount(data: schema.InsertCashAccount): schema.CashAccount;
  updateCashAccount(id: number, data: Partial<schema.InsertCashAccount>): schema.CashAccount | undefined;
  deleteCashAccount(id: number): void;

  // Assets
  getAssets(): schema.Asset[];
  createAsset(data: schema.InsertAsset): schema.Asset;
  updateAsset(id: number, data: Partial<schema.InsertAsset>): schema.Asset | undefined;
  deleteAsset(id: number): void;

  // Debts
  getDebts(): schema.Debt[];
  createDebt(data: schema.InsertDebt): schema.Debt;
  updateDebt(id: number, data: Partial<schema.InsertDebt>): schema.Debt | undefined;
  deleteDebt(id: number): void;

  // Monthly Entries
  getMonthlyEntries(year: number, month: number): schema.MonthlyEntry[];
  getEntriesForRange(yearStart: number, monthStart: number, yearEnd: number, monthEnd: number): schema.MonthlyEntry[];
  getEntriesForYear(year: number): schema.MonthlyEntry[];
  createMonthlyEntry(data: schema.InsertMonthlyEntry): schema.MonthlyEntry;
  updateMonthlyEntry(id: number, data: Partial<schema.InsertMonthlyEntry>): schema.MonthlyEntry | undefined;
  deleteMonthlyEntry(id: number): void;
  deleteRecurringGroup(groupId: string): void;

  // Debt Payments
  getDebtPayments(debtId?: number): schema.DebtPayment[];
  createDebtPayment(data: schema.InsertDebtPayment): schema.DebtPayment;
  deleteDebtPayment(id: number): void;

  // Budgets
  getBudgets(year: number, month: number): schema.Budget[];
  upsertBudget(data: schema.InsertBudget): schema.Budget;
  deleteBudget(id: number): void;
}

export class SqliteStorage implements IStorage {
  getProfile() {
    return db.select().from(schema.householdProfile).get();
  }

  updateProfile(data: schema.InsertHouseholdProfile) {
    const profile = this.getProfile();
    if (profile) {
      db.update(schema.householdProfile).set(data).where(eq(schema.householdProfile.id, profile.id)).run();
      return db.select().from(schema.householdProfile).where(eq(schema.householdProfile.id, profile.id)).get()!;
    }
    return db.insert(schema.householdProfile).values(data).returning().get();
  }

  getCashAccounts() {
    return db.select().from(schema.cashAccounts).all();
  }

  createCashAccount(data: schema.InsertCashAccount) {
    return db.insert(schema.cashAccounts).values(data).returning().get();
  }

  updateCashAccount(id: number, data: Partial<schema.InsertCashAccount>) {
    db.update(schema.cashAccounts).set(data).where(eq(schema.cashAccounts.id, id)).run();
    return db.select().from(schema.cashAccounts).where(eq(schema.cashAccounts.id, id)).get();
  }

  deleteCashAccount(id: number) {
    db.delete(schema.cashAccounts).where(eq(schema.cashAccounts.id, id)).run();
  }

  getAssets() {
    return db.select().from(schema.assets).all();
  }

  createAsset(data: schema.InsertAsset) {
    return db.insert(schema.assets).values(data).returning().get();
  }

  updateAsset(id: number, data: Partial<schema.InsertAsset>) {
    db.update(schema.assets).set(data).where(eq(schema.assets.id, id)).run();
    return db.select().from(schema.assets).where(eq(schema.assets.id, id)).get();
  }

  deleteAsset(id: number) {
    db.delete(schema.assets).where(eq(schema.assets.id, id)).run();
  }

  getDebts() {
    return db.select().from(schema.debts).all();
  }

  createDebt(data: schema.InsertDebt) {
    return db.insert(schema.debts).values(data).returning().get();
  }

  updateDebt(id: number, data: Partial<schema.InsertDebt>) {
    db.update(schema.debts).set(data).where(eq(schema.debts.id, id)).run();
    return db.select().from(schema.debts).where(eq(schema.debts.id, id)).get();
  }

  deleteDebt(id: number) {
    db.delete(schema.debts).where(eq(schema.debts.id, id)).run();
  }

  getMonthlyEntries(year: number, month: number) {
    return db.select().from(schema.monthlyEntries)
      .where(and(eq(schema.monthlyEntries.year, year), eq(schema.monthlyEntries.month, month)))
      .all();
  }

  getEntriesForRange(yearStart: number, monthStart: number, yearEnd: number, monthEnd: number) {
    // Convert to sortable int YYYYMM for range query
    const start = yearStart * 100 + monthStart;
    const end = yearEnd * 100 + monthEnd;
    return db.select().from(schema.monthlyEntries).all().filter(e => {
      const ym = e.year * 100 + e.month;
      return ym >= start && ym <= end;
    });
  }

  getEntriesForYear(year: number) {
    return db.select().from(schema.monthlyEntries)
      .where(eq(schema.monthlyEntries.year, year))
      .all();
  }

  createMonthlyEntry(data: schema.InsertMonthlyEntry) {
    return db.insert(schema.monthlyEntries).values(data).returning().get();
  }

  updateMonthlyEntry(id: number, data: Partial<schema.InsertMonthlyEntry>) {
    db.update(schema.monthlyEntries).set(data).where(eq(schema.monthlyEntries.id, id)).run();
    return db.select().from(schema.monthlyEntries).where(eq(schema.monthlyEntries.id, id)).get();
  }

  deleteMonthlyEntry(id: number) {
    db.delete(schema.monthlyEntries).where(eq(schema.monthlyEntries.id, id)).run();
  }

  deleteRecurringGroup(groupId: string) {
    db.delete(schema.monthlyEntries)
      .where(eq(schema.monthlyEntries.recurringGroupId, groupId))
      .run();
  }

  getDebtPayments(debtId?: number) {
    if (debtId !== undefined) {
      return db.select().from(schema.debtPayments).where(eq(schema.debtPayments.debtId, debtId)).all();
    }
    return db.select().from(schema.debtPayments).all();
  }

  createDebtPayment(data: schema.InsertDebtPayment) {
    return db.insert(schema.debtPayments).values(data).returning().get();
  }

  deleteDebtPayment(id: number) {
    db.delete(schema.debtPayments).where(eq(schema.debtPayments.id, id)).run();
  }

  getBudgets(year: number, month: number) {
    return db.select().from(schema.budgets)
      .where(and(eq(schema.budgets.year, year), eq(schema.budgets.month, month)))
      .all();
  }

  upsertBudget(data: schema.InsertBudget) {
    const existing = db.select().from(schema.budgets)
      .where(and(
        eq(schema.budgets.year, data.year),
        eq(schema.budgets.month, data.month),
        eq(schema.budgets.category, data.category),
        eq(schema.budgets.owner, data.owner)
      )).get();

    if (existing) {
      db.update(schema.budgets).set(data).where(eq(schema.budgets.id, existing.id)).run();
      return db.select().from(schema.budgets).where(eq(schema.budgets.id, existing.id)).get()!;
    }
    return db.insert(schema.budgets).values(data).returning().get();
  }

  deleteBudget(id: number) {
    db.delete(schema.budgets).where(eq(schema.budgets.id, id)).run();
  }
}

export const storage = new SqliteStorage();
