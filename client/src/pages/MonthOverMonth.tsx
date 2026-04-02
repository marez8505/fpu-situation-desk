import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fmt, delta, MONTHS } from "@/lib/finance";
import { MonthlyEntry, EXPENSE_CATEGORIES, INCOME_CATEGORIES, EXPENSE_GROUPS } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

const now = new Date();

export default function MonthOverMonth() {
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const prevM = month === 1 ? 12 : month - 1;
  const prevY = month === 1 ? year - 1 : year;

  const { data: curr = [] } = useQuery<MonthlyEntry[]>({
    queryKey: ["/api/entries", year, month],
    queryFn: async () => { const r = await fetch(`/api/entries?year=${year}&month=${month}`); return r.json(); },
  });
  const { data: prev = [] } = useQuery<MonthlyEntry[]>({
    queryKey: ["/api/entries", prevY, prevM],
    queryFn: async () => { const r = await fetch(`/api/entries?year=${prevY}&month=${prevM}`); return r.json(); },
  });

  const sum = (entries: MonthlyEntry[], type: "income" | "expense") =>
    entries.filter(e => e.entryType === type).reduce((s, e) => s + e.amount, 0);

  const currIncome = sum(curr, "income"), currExpenses = sum(curr, "expense");
  const prevIncome = sum(prev, "income"), prevExpenses = sum(prev, "expense");
  const currNet = currIncome - currExpenses;
  const prevNet = prevIncome - prevExpenses;

  // By expense group comparison
  const groupComparison = EXPENSE_GROUPS.map(group => {
    const cats = EXPENSE_CATEGORIES.filter(c => (c as any).group === group).map(c => c.key);
    const currTotal = curr.filter(e => cats.includes(e.category) && e.entryType === "expense").reduce((s,e) => s+e.amount, 0);
    const prevTotal = prev.filter(e => cats.includes(e.category) && e.entryType === "expense").reduce((s,e) => s+e.amount, 0);
    return { group, curr: currTotal, prev: prevTotal, change: currTotal - prevTotal };
  }).filter(g => g.curr > 0 || g.prev > 0).sort((a,b) => b.curr - a.curr);

  const chartData = [
    { month: MONTHS[prevM-1] + (prevY !== year ? ` '${String(prevY).slice(-2)}` : ""), Income: prevIncome, Expenses: prevExpenses, Net: prevNet },
    { month: MONTHS[month-1], Income: currIncome, Expenses: currExpenses, Net: currNet },
  ];

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground">Month-Over-Month</h1>
          <p className="text-xs text-muted-foreground">
            Comparing {MONTHS[prevM-1]} {prevY} → {MONTHS[month-1]} {year}
          </p>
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

      {/* KPI comparison row */}
      <div className="grid grid-cols-3 gap-3">
        <MomCard label="Income" curr={currIncome} prev={prevIncome} />
        <MomCard label="Expenses" curr={currExpenses} prev={prevExpenses} invertGood />
        <MomCard label="Net" curr={currNet} prev={prevNet} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Chart */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Side-by-Side Comparison</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 12 }}
                  formatter={(v: number) => [`$${v.toLocaleString()}`, undefined]} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Income" fill="hsl(142 72% 42% / 0.8)" radius={[3,3,0,0]} />
                <Bar dataKey="Expenses" fill="hsl(0 72% 51% / 0.8)" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Category delta table */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Expense Category Changes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="sticky-thead">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="text-left py-1 font-medium">Category</th>
                    <th className="text-right py-1 font-medium tabular-nums">{MONTHS[prevM-1]}</th>
                    <th className="text-right py-1 font-medium tabular-nums">{MONTHS[month-1]}</th>
                    <th className="text-right py-1 font-medium">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {groupComparison.map(g => (
                    <tr key={g.group} className="border-t border-border">
                      <td className="py-1.5 text-foreground">{g.group}</td>
                      <td className="text-right tabular-nums font-mono text-muted-foreground">{fmt(g.prev)}</td>
                      <td className="text-right tabular-nums font-mono text-foreground">{fmt(g.curr)}</td>
                      <td className="text-right tabular-nums font-mono">
                        <span className={g.change > 0 ? "expense-text" : g.change < 0 ? "income-text" : "text-muted-foreground"}>
                          {g.change > 0 ? "+" : ""}{fmt(g.change, { signed: false })}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {groupComparison.length === 0 && (
                    <tr><td colSpan={4} className="py-4 text-muted-foreground text-center">No expense data to compare.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Income comparison */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground">Income Category Changes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {INCOME_CATEGORIES.map(cat => {
              const c = curr.filter(e => e.category === cat.key).reduce((s,e) => s+e.amount, 0);
              const p = prev.filter(e => e.category === cat.key).reduce((s,e) => s+e.amount, 0);
              if (c === 0 && p === 0) return null;
              const d = delta(c, p);
              return (
                <div key={cat.key} className="bg-secondary/50 rounded-md p-2.5">
                  <p className="text-xs text-muted-foreground leading-tight">{cat.label}</p>
                  <p className="tabular-nums text-sm font-mono font-bold income-text mt-0.5">{fmt(c)}</p>
                  {d !== null && (
                    <div className={`flex items-center gap-0.5 text-xs mt-0.5 ${d >= 0 ? "income-text" : "expense-text"}`}>
                      {d > 0 ? <ArrowUp size={10} /> : d < 0 ? <ArrowDown size={10} /> : <Minus size={10} />}
                      {Math.abs(d).toFixed(1)}% vs prior
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MomCard({ label, curr, prev, invertGood }: { label: string; curr: number; prev: number; invertGood?: boolean }) {
  const d = delta(curr, prev);
  const change = curr - prev;
  const isGood = invertGood ? change <= 0 : change >= 0;
  return (
    <div className="bg-card border border-border rounded-md p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="tabular-nums text-sm font-bold font-mono text-foreground mt-0.5">{fmt(curr)}</p>
      <div className="mt-1 flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">vs {fmt(prev)}</span>
        {d !== null && (
          <span className={`flex items-center gap-0.5 text-xs font-medium ${isGood ? "income-text" : "expense-text"}`}>
            {change > 0 ? <ArrowUp size={10} /> : change < 0 ? <ArrowDown size={10} /> : <Minus size={10} />}
            {Math.abs(d).toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );
}
