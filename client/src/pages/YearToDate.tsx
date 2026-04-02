import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fmt, MONTHS } from "@/lib/finance";
import { MonthlyEntry, EXPENSE_CATEGORIES, INCOME_CATEGORIES, EXPENSE_GROUPS } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine } from "recharts";

const now = new Date();

export default function YearToDate() {
  const [year, setYear] = useState(now.getFullYear());

  const { data: entries = [] } = useQuery<MonthlyEntry[]>({
    queryKey: ["/api/entries", year],
    queryFn: async () => { const r = await fetch(`/api/entries?year=${year}`); return r.json(); },
  });

  const totalIncome = entries.filter(e => e.entryType === "income").reduce((s, e) => s + e.amount, 0);
  const totalExpenses = entries.filter(e => e.entryType === "expense").reduce((s, e) => s + e.amount, 0);
  const totalNet = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? ((totalNet / totalIncome) * 100).toFixed(1) : "0.0";

  // Monthly chart data
  const monthlyData = MONTHS.map((label, i) => {
    const m = i + 1;
    const income = entries.filter(e => e.month === m && e.entryType === "income").reduce((s, e) => s + e.amount, 0);
    const expenses = entries.filter(e => e.month === m && e.entryType === "expense").reduce((s, e) => s + e.amount, 0);
    return { name: label, Income: income, Expenses: expenses, Net: income - expenses };
  });

  // Cumulative net
  let running = 0;
  const cumulativeData = monthlyData.map(d => {
    running += d.Net;
    return { name: d.name, "Cumulative Net": running };
  });

  // Category breakdown for year
  const expenseByGroup = EXPENSE_GROUPS.map(group => {
    const cats = EXPENSE_CATEGORIES.filter(c => (c as any).group === group).map(c => c.key);
    const total = entries.filter(e => cats.includes(e.category) && e.entryType === "expense").reduce((s, e) => s + e.amount, 0);
    return { group, total };
  }).filter(g => g.total > 0).sort((a, b) => b.total - a.total);

  // Tax deductible total
  const taxDeductible = entries.filter(e => e.isTaxDeductible && e.entryType === "expense").reduce((s, e) => s + e.amount, 0);

  // By owner
  const ownerData = ["household","spouse1","spouse2","student"].map(owner => ({
    owner,
    income: entries.filter(e => e.owner === owner && e.entryType === "income").reduce((s,e) => s+e.amount, 0),
    expenses: entries.filter(e => e.owner === owner && e.entryType === "expense").reduce((s,e) => s+e.amount, 0),
  })).filter(o => o.income > 0 || o.expenses > 0);

  const ownerLabels: Record<string, string> = { household:"Household",spouse1:"Spouse 1",spouse2:"Spouse 2",student:"Student" };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground">Year to Date</h1>
          <p className="text-xs text-muted-foreground">Full picture for {year} through current month</p>
        </div>
        <select value={year} onChange={e => setYear(Number(e.target.value))}
          className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground">
          {[now.getFullYear()-1, now.getFullYear(), now.getFullYear()+1].map(y => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-card border border-l-2 border-green-600 rounded-md p-3">
          <p className="text-xs text-muted-foreground">YTD Income</p>
          <p className="tabular-nums text-sm font-bold font-mono income-text mt-0.5">{fmt(totalIncome)}</p>
        </div>
        <div className="bg-card border border-l-2 border-red-600 rounded-md p-3">
          <p className="text-xs text-muted-foreground">YTD Expenses</p>
          <p className="tabular-nums text-sm font-bold font-mono expense-text mt-0.5">{fmt(totalExpenses)}</p>
        </div>
        <div className={`bg-card border border-l-2 ${totalNet >= 0 ? "border-green-600" : "border-red-600"} rounded-md p-3`}>
          <p className="text-xs text-muted-foreground">YTD Net</p>
          <p className={`tabular-nums text-sm font-bold font-mono mt-0.5 ${totalNet >= 0 ? "income-text" : "expense-text"}`}>
            {fmt(totalNet, { signed: true })}
          </p>
        </div>
        <div className="bg-card border border-l-2 border-blue-600 rounded-md p-3">
          <p className="text-xs text-muted-foreground">Savings Rate</p>
          <p className="tabular-nums text-sm font-bold font-mono text-blue-400 mt-0.5">{savingsRate}%</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Monthly Income vs Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyData} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 12 }}
                  formatter={(v: number) => [`$${v.toLocaleString()}`, undefined]} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Income" fill="hsl(142 72% 42% / 0.7)" radius={[3,3,0,0]} />
                <Bar dataKey="Expenses" fill="hsl(0 72% 51% / 0.7)" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Cumulative Net Worth Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={cumulativeData} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(142 72% 42%)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(142 72% 42%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 12 }}
                  formatter={(v: number) => [`$${v.toLocaleString()}`, "Cumulative Net"]} />
                <ReferenceLine y={0} stroke="hsl(var(--border))" strokeDasharray="4 2" />
                <Area type="monotone" dataKey="Cumulative Net" stroke="hsl(142 72% 42%)" fill="url(#netGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Category breakdown table */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground">Expense Categories — Full Year</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="sticky-thead overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground">
                  <th className="text-left py-2 font-medium">Category</th>
                  <th className="text-right py-2 font-medium tabular-nums">Total</th>
                  <th className="text-right py-2 font-medium">% of Expenses</th>
                  <th className="text-right py-2 font-medium">Monthly Avg</th>
                </tr>
              </thead>
              <tbody>
                {expenseByGroup.map(g => (
                  <tr key={g.group} className="border-t border-border">
                    <td className="py-2 text-foreground font-medium">{g.group}</td>
                    <td className="text-right tabular-nums font-mono expense-text font-semibold">{fmt(g.total)}</td>
                    <td className="text-right tabular-nums text-muted-foreground">
                      {totalExpenses > 0 ? ((g.total / totalExpenses) * 100).toFixed(1) : "0.0"}%
                    </td>
                    <td className="text-right tabular-nums font-mono text-muted-foreground">
                      {fmt(g.total / 12)}
                    </td>
                  </tr>
                ))}
                {expenseByGroup.length > 0 && (
                  <tr className="border-t-2 border-border font-bold">
                    <td className="py-2 text-foreground">Total</td>
                    <td className="text-right tabular-nums font-mono expense-text">{fmt(totalExpenses)}</td>
                    <td className="text-right text-muted-foreground">100%</td>
                    <td className="text-right tabular-nums font-mono text-muted-foreground">{fmt(totalExpenses / 12)}</td>
                  </tr>
                )}
                {expenseByGroup.length === 0 && (
                  <tr><td colSpan={4} className="py-4 text-muted-foreground text-center">No expense data for {year}.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Per-owner summary + tax deductible alert */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Per-Person Annual Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {ownerData.length === 0 ? (
              <p className="text-xs text-muted-foreground">No data.</p>
            ) : ownerData.map(o => (
              <div key={o.owner} className="flex justify-between items-center bg-secondary/50 rounded-md p-2.5">
                <span className="text-xs font-semibold text-foreground">{ownerLabels[o.owner]}</span>
                <div className="flex gap-4 text-xs">
                  <span className="income-text tabular-nums font-mono">{fmt(o.income)}</span>
                  <span className="expense-text tabular-nums font-mono">{fmt(o.expenses)}</span>
                  <span className={`${o.income-o.expenses >= 0 ? "income-text" : "expense-text"} tabular-nums font-mono font-bold`}>
                    {fmt(o.income - o.expenses, { signed: true })}
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-card border-border border-yellow-800/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-yellow-400 flex items-center gap-1.5">
              Tax Deductible Total — {year}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-xl font-bold font-mono text-yellow-400">{fmt(taxDeductible)}</p>
            <p className="text-xs text-muted-foreground mt-1">Across all tax-deductible categories. See Tax Summary for itemized detail.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
