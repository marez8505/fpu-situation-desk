import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fmt, MONTHS, MONTH_LABELS } from "@/lib/finance";
import { MonthlyEntry, EXPENSE_CATEGORIES, INCOME_CATEGORIES, EXPENSE_GROUPS } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";

const COLORS = ["#22c55e","#3b82f6","#f59e0b","#ef4444","#8b5cf6","#ec4899","#14b8a6","#f97316","#06b6d4","#84cc16","#a855f7","#d946ef"];

const now = new Date();

export default function MonthlyReview() {
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const { data: entries = [] } = useQuery<MonthlyEntry[]>({
    queryKey: ["/api/entries", year, month],
    queryFn: async () => {
      const res = await fetch(`/api/entries?year=${year}&month=${month}`);
      return res.json();
    },
  });

  const income = entries.filter(e => e.entryType === "income");
  const expenses = entries.filter(e => e.entryType === "expense");
  const totalIncome = income.reduce((s, e) => s + e.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const net = totalIncome - totalExpenses;

  // Group expenses by category group
  const expenseByGroup = EXPENSE_GROUPS.map(group => {
    const cats = EXPENSE_CATEGORIES.filter(c => (c as any).group === group).map(c => c.key);
    const total = expenses.filter(e => cats.includes(e.category)).reduce((s, e) => s + e.amount, 0);
    return { group, total };
  }).filter(g => g.total > 0).sort((a, b) => b.total - a.total);

  // Income by category
  const incomeByCategory = INCOME_CATEGORIES.map(c => ({
    label: c.label,
    total: income.filter(e => e.category === c.key).reduce((s, e) => s + e.amount, 0),
  })).filter(c => c.total > 0).sort((a, b) => b.total - a.total);

  // Envelope spending
  const envelopes = entries.filter(e => e.isEnvelope).reduce((acc, e) => {
    const key = e.envelopeName || "Unnamed";
    acc[key] = (acc[key] || 0) + (e.entryType === "expense" ? e.amount : -e.amount);
    return acc;
  }, {} as Record<string, number>);

  // Per-person breakdown
  const owners = ["household", "spouse1", "spouse2", "student"];
  const ownerLabels: Record<string, string> = { household: "Household", spouse1: "Spouse 1", spouse2: "Spouse 2", student: "Student" };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground">Monthly Review</h1>
          <p className="text-xs text-muted-foreground">Detailed breakdown — {MONTH_LABELS[month-1]} {year}</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={month} onChange={e => setMonth(Number(e.target.value))}
            className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground">
            {MONTHS.map((m, i) => <option key={m} value={i+1}>{m}</option>)}
          </select>
          <select value={year} onChange={e => setYear(Number(e.target.value))}
            className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground">
            {[now.getFullYear()-1, now.getFullYear(), now.getFullYear()+1].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        <SummaryCard label="Total Income" value={fmt(totalIncome)} color="income-text" />
        <SummaryCard label="Total Expenses" value={fmt(totalExpenses)} color="expense-text" />
        <SummaryCard label="Net Remaining" value={fmt(Math.abs(net))} prefix={net >= 0 ? "+" : "-"}
          color={net >= 0 ? "income-text" : "expense-text"} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Expense by group */}
        <Card className="xl:col-span-2 bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Expenses by Category</CardTitle>
          </CardHeader>
          <CardContent>
            {expenseByGroup.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">No expenses recorded.</p>
            ) : (
              <div className="space-y-2">
                {expenseByGroup.map(({ group, total }, i) => (
                  <div key={group}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs font-medium text-foreground">{group}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{totalExpenses > 0 ? ((total/totalExpenses)*100).toFixed(1) : "0"}%</span>
                        <span className="tabular-nums text-xs font-mono text-destructive font-semibold">{fmt(total)}</span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded bg-secondary overflow-hidden">
                      <div className="h-full rounded transition-all" style={{
                        width: `${totalExpenses > 0 ? (total/totalExpenses)*100 : 0}%`,
                        background: COLORS[i % COLORS.length]
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pie chart */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Expense Mix</CardTitle>
          </CardHeader>
          <CardContent>
            {expenseByGroup.length === 0 ? (
              <p className="text-xs text-muted-foreground">No data.</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={expenseByGroup.map(g => ({ name: g.group, value: g.total }))}
                    cx="50%" cy="50%" innerRadius={50} outerRadius={75}
                    dataKey="value" nameKey="name">
                    {expenseByGroup.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [fmt(v), ""]}
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Income breakdown */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground">Income Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {incomeByCategory.length === 0 ? (
            <p className="text-xs text-muted-foreground">No income recorded.</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {incomeByCategory.map(({ label, total }) => (
                <div key={label} className="bg-secondary/50 rounded-md p-2.5">
                  <p className="text-xs text-muted-foreground leading-tight">{label}</p>
                  <p className="tabular-nums text-sm font-mono font-bold income-text mt-0.5">{fmt(total)}</p>
                  {totalIncome > 0 && (
                    <p className="text-xs text-muted-foreground">{((total/totalIncome)*100).toFixed(1)}% of income</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Per-person breakdown */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground">Per-Person Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {owners.map(owner => {
              const ownerIncome = entries.filter(e => e.owner === owner && e.entryType === "income").reduce((s,e) => s+e.amount, 0);
              const ownerExpenses = entries.filter(e => e.owner === owner && e.entryType === "expense").reduce((s,e) => s+e.amount, 0);
              if (ownerIncome === 0 && ownerExpenses === 0) return null;
              return (
                <div key={owner} className="bg-secondary/50 rounded-md p-2.5">
                  <p className="text-xs font-semibold text-foreground">{ownerLabels[owner]}</p>
                  <div className="mt-1 space-y-0.5">
                    <div className="flex justify-between"><span className="text-xs text-muted-foreground">Income</span><span className="tabular-nums text-xs font-mono income-text">{fmt(ownerIncome)}</span></div>
                    <div className="flex justify-between"><span className="text-xs text-muted-foreground">Expenses</span><span className="tabular-nums text-xs font-mono expense-text">{fmt(ownerExpenses)}</span></div>
                    <div className="flex justify-between border-t border-border pt-0.5 mt-0.5">
                      <span className="text-xs text-muted-foreground">Net</span>
                      <span className={`tabular-nums text-xs font-mono font-bold ${ownerIncome - ownerExpenses >= 0 ? "income-text" : "expense-text"}`}>{fmt(ownerIncome - ownerExpenses, { signed: true })}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Envelope Tracking */}
      {Object.keys(envelopes).length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Envelope Spending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {Object.entries(envelopes).map(([name, spent]) => (
                <div key={name} className="bg-secondary/50 rounded-md p-2.5">
                  <p className="text-xs font-medium text-foreground">{name}</p>
                  <p className={`tabular-nums text-sm font-mono font-bold mt-0.5 ${spent >= 0 ? "expense-text" : "income-text"}`}>{fmt(Math.abs(spent))}</p>
                  <p className="text-xs text-muted-foreground">{spent >= 0 ? "spent" : "remaining"}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function SummaryCard({ label, value, color, prefix }: { label: string; value: string; color: string; prefix?: string }) {
  return (
    <div className="bg-card border border-border rounded-md p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`tabular-nums text-sm font-bold font-mono ${color} mt-0.5`}>{prefix}{value}</p>
    </div>
  );
}
