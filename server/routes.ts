import type { Express } from "express";
import { createServer } from "http";
import { storage } from "./storage";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { insertHouseholdProfileSchema, insertCashAccountSchema, insertAssetSchema, insertDebtSchema, insertMonthlyEntrySchema, insertDebtPaymentSchema, insertBudgetSchema, InsertMonthlyEntry } from "@shared/schema";

// Helper: expand a recurring entry into individual monthly entries
function expandRecurring(base: InsertMonthlyEntry): InsertMonthlyEntry[] {
  if (!base.isRecurring || !base.recurringFrequency || !base.transactionDate) return [base];

  const groupId = uuidv4();
  const startDate = new Date(base.transactionDate);
  const endDate = base.recurringEndDate ? new Date(base.recurringEndDate) : new Date(startDate.getFullYear() + 2, startDate.getMonth(), startDate.getDate());

  const entries: InsertMonthlyEntry[] = [];
  let current = new Date(startDate);

  while (current <= endDate) {
    const txDate = current.toISOString().slice(0, 10);
    entries.push({
      ...base,
      transactionDate: txDate,
      year: current.getFullYear(),
      month: current.getMonth() + 1,
      recurringGroupId: groupId,
    });

    // Advance by frequency
    switch (base.recurringFrequency) {
      case "weekly":     current.setDate(current.getDate() + 7); break;
      case "biweekly":   current.setDate(current.getDate() + 14); break;
      case "monthly":    current.setMonth(current.getMonth() + 1); break;
      case "quarterly":  current.setMonth(current.getMonth() + 3); break;
      case "annual":     current.setFullYear(current.getFullYear() + 1); break;
      default:           current = new Date(endDate.getTime() + 1); // stop
    }
  }
  return entries;
}

export function registerRoutes(httpServer: ReturnType<typeof createServer>, app: Express) {
  // ── Profile ────────────────────────────────────────────────────────────────
  app.get("/api/profile", (req, res) => {
    const profile = storage.getProfile();
    res.json(profile || null);
  });

  app.put("/api/profile", (req, res) => {
    try {
      const data = insertHouseholdProfileSchema.parse(req.body);
      const profile = storage.updateProfile(data);
      res.json(profile);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // ── Cash Accounts ───────────────────────────────────────────────────────────
  app.get("/api/cash-accounts", (req, res) => {
    res.json(storage.getCashAccounts());
  });

  app.post("/api/cash-accounts", (req, res) => {
    try {
      const data = insertCashAccountSchema.parse(req.body);
      res.json(storage.createCashAccount(data));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.put("/api/cash-accounts/:id", (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const data = insertCashAccountSchema.partial().parse(req.body);
      const result = storage.updateCashAccount(id, data);
      result ? res.json(result) : res.status(404).json({ error: "Not found" });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.delete("/api/cash-accounts/:id", (req, res) => {
    storage.deleteCashAccount(parseInt(req.params.id));
    res.json({ success: true });
  });

  // ── Assets ──────────────────────────────────────────────────────────────────
  app.get("/api/assets", (req, res) => {
    res.json(storage.getAssets());
  });

  app.post("/api/assets", (req, res) => {
    try {
      const data = insertAssetSchema.parse(req.body);
      res.json(storage.createAsset(data));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.put("/api/assets/:id", (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const data = insertAssetSchema.partial().parse(req.body);
      const result = storage.updateAsset(id, data);
      result ? res.json(result) : res.status(404).json({ error: "Not found" });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.delete("/api/assets/:id", (req, res) => {
    storage.deleteAsset(parseInt(req.params.id));
    res.json({ success: true });
  });

  // ── Debts ───────────────────────────────────────────────────────────────────
  app.get("/api/debts", (req, res) => {
    res.json(storage.getDebts());
  });

  app.post("/api/debts", (req, res) => {
    try {
      const data = insertDebtSchema.parse(req.body);
      res.json(storage.createDebt(data));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.put("/api/debts/:id", (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const data = insertDebtSchema.partial().parse(req.body);
      const result = storage.updateDebt(id, data);
      result ? res.json(result) : res.status(404).json({ error: "Not found" });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.delete("/api/debts/:id", (req, res) => {
    storage.deleteDebt(parseInt(req.params.id));
    res.json({ success: true });
  });

  // ── Monthly Entries ─────────────────────────────────────────────────────────
  app.get("/api/entries", (req, res) => {
    const { year, month, yearEnd, monthEnd } = req.query;
    if (yearEnd && monthEnd) {
      const entries = storage.getEntriesForRange(
        Number(year), Number(month), Number(yearEnd), Number(monthEnd)
      );
      return res.json(entries);
    }
    if (year && !month) {
      return res.json(storage.getEntriesForYear(Number(year)));
    }
    if (year && month) {
      return res.json(storage.getMonthlyEntries(Number(year), Number(month)));
    }
    const now = new Date();
    res.json(storage.getMonthlyEntries(now.getFullYear(), now.getMonth() + 1));
  });

  app.post("/api/entries", (req, res) => {
    try {
      const data = insertMonthlyEntrySchema.parse(req.body);
      // If recurring, expand into multiple entries across months
      if (data.isRecurring && data.recurringFrequency) {
        const entries = expandRecurring(data);
        const created = entries.map(e => storage.createMonthlyEntry(e));
        return res.json(created);
      }
      res.json(storage.createMonthlyEntry(data));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // Delete all entries in a recurring series
  app.delete("/api/entries/recurring/:groupId", (req, res) => {
    storage.deleteRecurringGroup(req.params.groupId);
    res.json({ success: true });
  });

  app.put("/api/entries/:id", (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const data = insertMonthlyEntrySchema.partial().parse(req.body);
      const result = storage.updateMonthlyEntry(id, data);
      result ? res.json(result) : res.status(404).json({ error: "Not found" });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.delete("/api/entries/:id", (req, res) => {
    storage.deleteMonthlyEntry(parseInt(req.params.id));
    res.json({ success: true });
  });

  // ── Debt Payments ───────────────────────────────────────────────────────────
  app.get("/api/debt-payments", (req, res) => {
    const debtId = req.query.debtId ? parseInt(req.query.debtId as string) : undefined;
    res.json(storage.getDebtPayments(debtId));
  });

  app.post("/api/debt-payments", (req, res) => {
    try {
      const data = insertDebtPaymentSchema.parse(req.body);
      res.json(storage.createDebtPayment(data));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.delete("/api/debt-payments/:id", (req, res) => {
    storage.deleteDebtPayment(parseInt(req.params.id));
    res.json({ success: true });
  });

  // ── Budgets ─────────────────────────────────────────────────────────────────
  app.get("/api/budgets", (req, res) => {
    const { year, month } = req.query;
    const now = new Date();
    res.json(storage.getBudgets(Number(year || now.getFullYear()), Number(month || now.getMonth() + 1)));
  });

  app.post("/api/budgets", (req, res) => {
    try {
      const data = insertBudgetSchema.parse(req.body);
      res.json(storage.upsertBudget(data));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.delete("/api/budgets/:id", (req, res) => {
    storage.deleteBudget(parseInt(req.params.id));
    res.json({ success: true });
  });

  // ── Summary (aggregated data for dashboard) ─────────────────────────────────
  app.get("/api/summary", (req, res) => {
    const { year, month } = req.query;
    const now = new Date();
    const y = Number(year || now.getFullYear());
    const m = Number(month || now.getMonth() + 1);

    const currentEntries = storage.getMonthlyEntries(y, m);
    const prevM = m === 1 ? 12 : m - 1;
    const prevY = m === 1 ? y - 1 : y;
    const prevEntries = storage.getMonthlyEntries(prevY, prevM);
    const ytdEntries = storage.getEntriesForYear(y);
    const debts = storage.getDebts();
    const cashAccounts = storage.getCashAccounts();
    const assets = storage.getAssets();

    const sumIncome = (entries: typeof currentEntries) =>
      entries.filter(e => e.entryType === "income").reduce((s, e) => s + e.amount, 0);
    const sumExpenses = (entries: typeof currentEntries) =>
      entries.filter(e => e.entryType === "expense").reduce((s, e) => s + e.amount, 0);

    const totalCash = cashAccounts.reduce((s, a) => s + a.balance, 0);
    const totalAssets = assets.reduce((s, a) => s + a.value, 0);
    const totalDebtBalance = debts.filter(d => !d.isPaidOff).reduce((s, d) => s + d.balance, 0);
    const netWorth = totalCash + totalAssets - totalDebtBalance;

    res.json({
      month: { year: y, month: m, income: sumIncome(currentEntries), expenses: sumExpenses(currentEntries), net: sumIncome(currentEntries) - sumExpenses(currentEntries) },
      prevMonth: { year: prevY, month: prevM, income: sumIncome(prevEntries), expenses: sumExpenses(prevEntries), net: sumIncome(prevEntries) - sumExpenses(prevEntries) },
      ytd: { income: sumIncome(ytdEntries), expenses: sumExpenses(ytdEntries), net: sumIncome(ytdEntries) - sumExpenses(ytdEntries) },
      netWorth,
      totalCash,
      totalAssets,
      totalDebt: totalDebtBalance,
      debtCount: debts.filter(d => !d.isPaidOff).length,
    });
  });

  return httpServer;
}
