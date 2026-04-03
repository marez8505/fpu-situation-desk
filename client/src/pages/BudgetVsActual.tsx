import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { fmt, MONTHS } from "@/lib/finance";
import { MonthlyEntry, Budget, InsertBudget, EXPENSE_CATEGORIES, EXPENSE_GROUPS } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, AlertTriangle, TrendingDown, Edit2, Copy } from "lucide-react";

const now = new Date();

interface CategoryRow {
  key: string;
  label: string;
  group: string;
  budgeted: number;
  actual: number;
  remaining: number;
  pct: number;
  status: "under" | "near" | "over" | "empty";
}

export default function BudgetVsActual() {
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const { toast } = useToast();

  const { data: entries = [] } = useQuery<MonthlyEntry[]>({
    queryKey: ["/api/entries", year, month],
    queryFn: async () => { const r = await fetch(`/api/entries?year=${year}&month=${month}`); return r.json(); },
  });

  const { data: budgets = [] } = useQuery<Budget[]>({
    queryKey: ["/api/budgets", year, month],
    queryFn: async () => { const r = await fetch(`/api/budgets?year=${year}&month=${month}`); return r.json(); },
  });

  const saveBudget = useMutation({
    mutationFn: (data: InsertBudget) => apiRequest("POST", "/api/budgets", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets"] });
      setEditingKey(null);
      toast({ title: "Budget saved" });
    },
  });

  // Copy prior month's budgets to this month
  const prevM = month === 1 ? 12 : month - 1;
  const prevY = month === 1 ? year - 1 : year;
  const { data: prevBudgets = [] } = useQuery<Budget[]>({
    queryKey: ["/api/budgets", prevY, prevM],
    queryFn: async () => { const r = await fetch(`/api/budgets?year=${prevY}&month=${prevM}`); return r.json(); },
  });

  const copyPriorMonth = async () => {
    if (prevBudgets.length === 0) { toast({ title: "No prior month budgets to copy", variant: "destructive" }); return; }
    for (const b of prevBudgets) {
      await apiRequest("POST", "/api/budgets", { ...b, year, month, id: undefined });
    }
    queryClient.invalidateQueries({ queryKey: ["/api/budgets"] });
    toast({ title: `Copied ${prevBudgets.length} budget lines from ${MONTHS[prevM-1]}` });
  };

  const handleSave = (catKey: string) => {
    const val = parseFloat(editValue) || 0;
    saveBudget.mutate({ year, month, category: catKey, owner: "household", budgetedAmount: val });
  };

  // Build rows
  const rows: CategoryRow[] = EXPENSE_CATEGORIES.map(cat => {
    const budgeted = budgets.find(b => b.category === cat.key)?.budgetedAmount || 0;
    const actual = entries
      .filter(e => e.category === cat.key && e.entryType === "expense")
      .reduce((s, e) => s + e.amount, 0);
    const remaining = budgeted - actual;
    const pct = budgeted > 0 ? Math.min(100, (actual / budgeted) * 100) : actual > 0 ? 100 : 0;
    const status: CategoryRow["status"] =
      budgeted === 0 && actual === 0 ? "empty" :
      pct >= 100 ? "over" :
      pct >= 80 ? "near" : "under";
    return { key: cat.key, label: cat.label, group: (cat as any).group, budgeted, actual, remaining, pct, status };
  }).filter(r => r.budgeted > 0 || r.actual > 0);

  const totalBudgeted = rows.reduce((s, r) => s + r.budgeted, 0);
  const totalActual = rows.reduce((s, r) => s + r.actual, 0);
  const totalRemaining = totalBudgeted - totalActual;
  const overCount = rows.filter(r => r.status === "over").length;
  const nearCount = rows.filter(r => r.status === "near").length;

  const groups = [...new Set(rows.map(r => r.group))];

  // Income for the month (for budget coverage %)
  const totalIncome = entries.filter(e => e.entryType === "income").reduce((s, e) => s + e.amount, 0);

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-bold text-foreground">Budget vs Actual</h1>
          <p className="text-xs text-muted-foreground">Set monthly spending targets — watch them fill as you enter transactions</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={copyPriorMonth}>
            <Copy size={11} /> Copy from {MONTHS[prevM - 1]}
          </Button>
          <select value={month} onChange={e => setMonth(Number(e.target.value))}
            className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground">
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select value={year} onChange={e => setYear(Number(e.target.value))}
            className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground">
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Total Budgeted" value={fmt(totalBudgeted)} color="text-blue-400" border="border-l-blue-600" />
        <KpiCard label="Total Spent" value={fmt(totalActual)} color="expense-text" border="border-l-red-600" />
        <KpiCard
          label="Remaining"
          value={fmt(Math.abs(totalRemaining))}
          prefix={totalRemaining < 0 ? "-" : ""}
          color={totalRemaining >= 0 ? "income-text" : "expense-text"}
          border={totalRemaining >= 0 ? "border-l-green-600" : "border-l-red-600"}
        />
        <KpiCard
          label="Status"
          value={overCount > 0 ? `${overCount} over budget` : nearCount > 0 ? `${nearCount} near limit` : "All on track"}
          color={overCount > 0 ? "expense-text" : nearCount > 0 ? "text-yellow-400" : "income-text"}
          border={overCount > 0 ? "border-l-red-600" : nearCount > 0 ? "border-l-yellow-600" : "border-l-green-600"}
        />
      </div>

      {/* Zero-based budget check */}
      {totalIncome > 0 && (
        <div className={`flex items-start gap-3 p-3 rounded-md border text-xs ${
          Math.abs(totalIncome - totalBudgeted) < 100
            ? "bg-green-500/10 border-green-800/40"
            : "bg-secondary border-border"
        }`}>
          {Math.abs(totalIncome - totalBudgeted) < 100
            ? <CheckCircle2 size={13} className="text-primary mt-0.5 flex-shrink-0" />
            : <AlertTriangle size={13} className="text-yellow-400 mt-0.5 flex-shrink-0" />
          }
          <div>
            <span className="font-semibold text-foreground">Zero-Based Budget Check — </span>
            <span className="text-muted-foreground">
              Income: <span className="text-foreground tabular-nums font-mono">{fmt(totalIncome)}</span>
              {" · "}Budgeted: <span className="text-foreground tabular-nums font-mono">{fmt(totalBudgeted)}</span>
              {" · "}Unassigned: <span className={`tabular-nums font-mono font-semibold ${totalIncome - totalBudgeted >= 0 ? "income-text" : "expense-text"}`}>
                {fmt(totalIncome - totalBudgeted, { signed: true })}
              </span>
            </span>
            <p className="text-muted-foreground mt-0.5">
              Dave Ramsey says: give every dollar a job. Every dollar of income should be assigned to a budget category.
            </p>
          </div>
        </div>
      )}

      {/* Category rows by group */}
      {groups.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="py-8 text-center">
            <p className="text-sm text-muted-foreground">No budget lines yet.</p>
            <p className="text-xs text-muted-foreground mt-1">
              Click the pencil icon next to any category below to set a budget target,
              or use "Copy from {MONTHS[prevM - 1]}" to bring in last month's plan.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {/* All categories — show all expense categories so user can set budgets */}
      {EXPENSE_GROUPS.map(group => {
        const groupRows = EXPENSE_CATEGORIES
          .filter(c => (c as any).group === group)
          .map(cat => {
            const budgeted = budgets.find(b => b.category === cat.key)?.budgetedAmount || 0;
            const actual = entries.filter(e => e.category === cat.key && e.entryType === "expense").reduce((s, e) => s + e.amount, 0);
            return { key: cat.key, label: cat.label, budgeted, actual };
          })
          .filter(r => r.budgeted > 0 || r.actual > 0 || editingKey?.startsWith(group));

        // always show group if any item has data
        if (groupRows.length === 0) return null;

        return (
          <Card key={group} className="bg-card border-border">
            <CardHeader className="pb-1 pt-3">
              <CardTitle className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{group}</CardTitle>
            </CardHeader>
            <CardContent className="pb-3 space-y-2">
              {groupRows.map(row => {
                const remaining = row.budgeted - row.actual;
                const pct = row.budgeted > 0 ? Math.min(100, (row.actual / row.budgeted) * 100) : row.actual > 0 ? 100 : 0;
                const isOver = pct >= 100;
                const isNear = pct >= 80 && pct < 100;
                const barColor = isOver ? "#ef4444" : isNear ? "#f59e0b" : "#22c55e";

                return (
                  <div key={row.key} data-testid={`budget-row-${row.key}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs text-foreground flex-1 truncate">{row.label}</span>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {/* Actual */}
                        <span className={`tabular-nums text-xs font-mono ${isOver ? "expense-text font-bold" : "text-foreground"}`}>
                          {fmt(row.actual)}
                        </span>
                        <span className="text-muted-foreground text-xs">/</span>
                        {/* Budget input */}
                        {editingKey === row.key ? (
                          <div className="flex items-center gap-1">
                            <div className="relative">
                              <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                              <Input
                                autoFocus
                                className="h-6 w-20 text-xs pl-4 tabular-nums"
                                value={editValue}
                                onChange={e => setEditValue(e.target.value)}
                                onKeyDown={e => { if (e.key === "Enter") handleSave(row.key); if (e.key === "Escape") setEditingKey(null); }}
                              />
                            </div>
                            <Button size="sm" className="h-6 text-xs px-2" onClick={() => handleSave(row.key)}>✓</Button>
                            <button className="text-xs text-muted-foreground" onClick={() => setEditingKey(null)}>✕</button>
                          </div>
                        ) : (
                          <button
                            className="flex items-center gap-1 text-xs tabular-nums font-mono text-blue-400 hover:text-primary group/edit"
                            onClick={() => { setEditingKey(row.key); setEditValue(String(row.budgeted || "")); }}
                            data-testid={`btn-edit-budget-${row.key}`}
                          >
                            {row.budgeted > 0 ? fmt(row.budgeted) : <span className="text-muted-foreground italic">set budget</span>}
                            <Edit2 size={9} className="opacity-0 group-hover/edit:opacity-100" />
                          </button>
                        )}
                        {/* Remaining */}
                        {row.budgeted > 0 && (
                          <span className={`tabular-nums text-xs font-mono w-20 text-right font-semibold ${remaining >= 0 ? "income-text" : "expense-text"}`}>
                            {remaining >= 0 ? fmt(remaining) + " left" : fmt(Math.abs(remaining)) + " over"}
                          </span>
                        )}
                        {isOver && <AlertTriangle size={12} className="expense-text flex-shrink-0" />}
                        {isNear && !isOver && <TrendingDown size={12} className="text-yellow-400 flex-shrink-0" />}
                      </div>
                    </div>
                    {row.budgeted > 0 && (
                      <div className="h-1.5 rounded bg-secondary overflow-hidden">
                        <div
                          className="h-full rounded transition-all duration-500"
                          style={{ width: `${pct}%`, background: barColor }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        );
      })}

      {/* Add new budget line for any category */}
      <Card className="bg-card border-border border-dashed">
        <CardContent className="py-4">
          <AddBudgetLine year={year} month={month} existingKeys={budgets.map(b => b.category)} />
        </CardContent>
      </Card>
    </div>
  );
}

function AddBudgetLine({ year, month, existingKeys }: { year: number; month: number; existingKeys: string[] }) {
  const [selectedCat, setSelectedCat] = useState("");
  const [amount, setAmount] = useState("");
  const { toast } = useToast();

  const saveBudget = useMutation({
    mutationFn: (data: InsertBudget) => apiRequest("POST", "/api/budgets", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets"] });
      setSelectedCat(""); setAmount("");
      toast({ title: "Budget line added" });
    },
  });

  const unbudgeted = EXPENSE_CATEGORIES.filter(c => !existingKeys.includes(c.key));

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-xs text-muted-foreground">Add budget line:</span>
      <select value={selectedCat} onChange={e => setSelectedCat(e.target.value)}
        className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground flex-1 min-w-32">
        <option value="">Select category...</option>
        {EXPENSE_GROUPS.map(g => {
          const items = unbudgeted.filter(c => (c as any).group === g);
          if (!items.length) return null;
          return (
            <optgroup key={g} label={g}>
              {items.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </optgroup>
          );
        })}
      </select>
      <div className="relative">
        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
        <Input className="h-7 w-24 text-xs pl-5 tabular-nums" type="number" placeholder="0"
          value={amount} onChange={e => setAmount(e.target.value)} />
      </div>
      <Button size="sm" className="h-7 text-xs" disabled={!selectedCat || !amount}
        onClick={() => saveBudget.mutate({ year, month, category: selectedCat, owner: "household", budgetedAmount: parseFloat(amount) || 0 })}>
        Add
      </Button>
    </div>
  );
}

function KpiCard({ label, value, color, border, prefix }: { label: string; value: string; color: string; border: string; prefix?: string }) {
  return (
    <div className={`bg-card border border-l-2 ${border} rounded-md p-3`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`tabular-nums text-sm font-bold font-mono mt-0.5 ${color}`}>{prefix}{value}</p>
    </div>
  );
}
