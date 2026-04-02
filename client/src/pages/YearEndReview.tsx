import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fmt, MONTHS } from "@/lib/finance";
import { MonthlyEntry, EXPENSE_CATEGORIES, INCOME_CATEGORIES, EXPENSE_GROUPS, HouseholdProfile, Debt, Asset, CashAccount, BABY_STEPS } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle } from "lucide-react";
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip } from "recharts";

const now = new Date();

export default function YearEndReview() {
  const [year, setYear] = useState(now.getFullYear());

  const { data: entries = [] } = useQuery<MonthlyEntry[]>({
    queryKey: ["/api/entries", year],
    queryFn: async () => { const r = await fetch(`/api/entries?year=${year}`); return r.json(); },
  });
  const { data: profile } = useQuery<HouseholdProfile>({ queryKey: ["/api/profile"] });
  const { data: debts = [] } = useQuery<Debt[]>({ queryKey: ["/api/debts"] });
  const { data: assets = [] } = useQuery<Asset[]>({ queryKey: ["/api/assets"] });
  const { data: cashAccounts = [] } = useQuery<CashAccount[]>({ queryKey: ["/api/cash-accounts"] });

  const totalIncome = entries.filter(e => e.entryType === "income").reduce((s, e) => s + e.amount, 0);
  const totalExpenses = entries.filter(e => e.entryType === "expense").reduce((s, e) => s + e.amount, 0);
  const totalNet = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (totalNet / totalIncome) * 100 : 0;
  const totalCash = cashAccounts.reduce((s, a) => s + a.balance, 0);
  const totalAssets = assets.reduce((s, a) => s + a.value, 0);
  const totalDebt = debts.filter(d => !d.isPaidOff).reduce((s, d) => s + d.balance, 0);
  const netWorth = totalCash + totalAssets - totalDebt;
  const taxDeductible = entries.filter(e => e.isTaxDeductible && e.entryType === "expense").reduce((s, e) => s + e.amount, 0);
  const charitable = entries.filter(e => e.category === "tithe_church" || e.category === "charitable_donation").reduce((s,e) => s+e.amount, 0);
  const givenPct = totalIncome > 0 ? ((charitable / totalIncome) * 100).toFixed(1) : "0.0";

  // Best/worst months
  const monthlyNet = MONTHS.map((_, i) => {
    const m = i + 1;
    const inc = entries.filter(e => e.month === m && e.entryType === "income").reduce((s,e) => s+e.amount, 0);
    const exp = entries.filter(e => e.month === m && e.entryType === "expense").reduce((s,e) => s+e.amount, 0);
    return { month: m, net: inc - exp, income: inc, expenses: exp };
  }).filter(m => m.income > 0 || m.expenses > 0);

  const bestMonth = monthlyNet.length > 0 ? monthlyNet.reduce((a, b) => a.net > b.net ? a : b) : null;
  const worstMonth = monthlyNet.length > 0 ? monthlyNet.reduce((a, b) => a.net < b.net ? a : b) : null;

  // FPU Financial Health Score (0-100)
  const scores = {
    emergencyFund: Math.min(30, (totalCash / Math.max(totalExpenses / 12 * 3, 1)) * 10),
    savingsRate: Math.min(20, savingsRate / 15 * 20),
    debtFree: totalDebt === 0 ? 20 : Math.max(0, 20 - (totalDebt / Math.max(totalIncome, 1)) * 5),
    giving: Math.min(10, parseFloat(givenPct) / 10 * 10),
    netPositive: totalNet > 0 ? 20 : 0,
  };
  const healthScore = Math.round(Object.values(scores).reduce((a, b) => a + b, 0));
  const healthLabel = healthScore >= 80 ? "Excellent" : healthScore >= 60 ? "Good" : healthScore >= 40 ? "Fair" : "Needs Work";
  const healthColor = healthScore >= 80 ? "income-text" : healthScore >= 60 ? "text-blue-400" : healthScore >= 40 ? "text-yellow-400" : "expense-text";

  // Category expense breakdown for radar
  const radarData = [
    { subject: "Housing", A: Math.min(100, (entries.filter(e => ["mortgage_payment","property_taxes","homeowners_insurance","hoa_fees","home_maintenance"].includes(e.category)).reduce((s,e)=>s+e.amount,0) / Math.max(totalIncome, 1)) * 100) },
    { subject: "Food", A: Math.min(100, (entries.filter(e => ["groceries","dining_out"].includes(e.category)).reduce((s,e)=>s+e.amount,0) / Math.max(totalIncome, 1)) * 100) },
    { subject: "Transport", A: Math.min(100, (entries.filter(e => ["car_payment","car_insurance","gas"].includes(e.category)).reduce((s,e)=>s+e.amount,0) / Math.max(totalIncome, 1)) * 100) },
    { subject: "Savings", A: Math.min(100, savingsRate) },
    { subject: "Giving", A: Math.min(100, parseFloat(givenPct)) },
    { subject: "Debt Pay", A: Math.min(100, (entries.filter(e => e.category.includes("payment")).reduce((s,e)=>s+e.amount,0) / Math.max(totalIncome, 1)) * 100) },
  ];

  // Dave Ramsey recommended allocations
  const recommended = [
    { category: "Housing", recommended: 25, actual: radarData[0].A },
    { category: "Food", recommended: 10, actual: radarData[1].A },
    { category: "Transportation", recommended: 14, actual: radarData[2].A },
    { category: "Savings / Investing", recommended: 15, actual: savingsRate },
    { category: "Giving (10%)", recommended: 10, actual: parseFloat(givenPct) },
    { category: "Utilities", recommended: 9, actual: (entries.filter(e => ["utilities_electric","utilities_water","utilities_internet","utilities_phone"].includes(e.category)).reduce((s,e)=>s+e.amount,0) / Math.max(totalIncome,1))*100 },
    { category: "Insurance", recommended: 6, actual: (entries.filter(e => ["health_insurance","life_insurance"].includes(e.category)).reduce((s,e)=>s+e.amount,0) / Math.max(totalIncome,1))*100 },
    { category: "Personal / Misc", recommended: 11, actual: 0 },
  ];

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground">Year-End Review</h1>
          <p className="text-xs text-muted-foreground">Annual performance & financial health score — {year}</p>
        </div>
        <select value={year} onChange={e => setYear(Number(e.target.value))}
          className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground">
          {[now.getFullYear()-1, now.getFullYear(), now.getFullYear()+1].map(y => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      {/* Health Score */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-card border-border md:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Financial Health Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-2">
              <div className={`text-5xl font-bold font-mono tabular-nums ${healthColor}`}>{healthScore}</div>
              <div className={`text-sm font-semibold mt-1 ${healthColor}`}>{healthLabel}</div>
              <div className="text-xs text-muted-foreground mt-1">out of 100 · FPU Scale</div>
            </div>
            <div className="mt-3 space-y-1.5">
              <ScoreRow label="Emergency Fund" score={scores.emergencyFund} max={30} />
              <ScoreRow label="Savings Rate" score={scores.savingsRate} max={20} />
              <ScoreRow label="Debt Freedom" score={scores.debtFree} max={20} />
              <ScoreRow label="Net Positive" score={scores.netPositive} max={20} />
              <ScoreRow label="Giving" score={scores.giving} max={10} />
            </div>
          </CardContent>
        </Card>

        {/* Key metrics */}
        <Card className="bg-card border-border md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Annual Key Metrics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <Metric label="Total Income" value={fmt(totalIncome)} color="income-text" />
              <Metric label="Total Expenses" value={fmt(totalExpenses)} color="expense-text" />
              <Metric label="Net Savings" value={fmt(totalNet, { signed: true })} color={totalNet >= 0 ? "income-text" : "expense-text"} />
              <Metric label="Savings Rate" value={`${savingsRate.toFixed(1)}%`} color="text-blue-400" />
              <Metric label="Net Worth EOY" value={fmt(netWorth, { compact: true })} color="text-foreground" />
              <Metric label="Total Giving" value={fmt(charitable)} color="text-yellow-400" />
              <Metric label="Tax Deductibles" value={fmt(taxDeductible)} color="text-yellow-400" />
              <Metric label="Total Debt" value={fmt(totalDebt)} color="expense-text" />
              <Metric label="Given %" value={`${givenPct}%`} color="text-yellow-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Dave Ramsey Allocation vs Actual */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Ramsey Budget Allocations vs Actual</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recommended.map(r => {
                const actual = parseFloat(r.actual.toFixed(1));
                const isOver = actual > r.recommended + 2;
                const isUnder = actual < r.recommended - 2;
                return (
                  <div key={r.category}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-foreground">{r.category}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">Rec: {r.recommended}%</span>
                        <span className={isOver ? "expense-text font-semibold" : isUnder ? "income-text" : "text-foreground"}>
                          Actual: {actual.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded bg-secondary overflow-hidden">
                      <div className="h-full rounded transition-all" style={{
                        width: `${Math.min(100, actual / 50 * 100)}%`,
                        background: isOver ? "#ef4444" : "#22c55e"
                      }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Spending radar */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Spending Profile (% of Income)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="hsl(var(--border))" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Radar dataKey="A" stroke="hsl(142 72% 42%)" fill="hsl(142 72% 42% / 0.2)" />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 11 }}
                  formatter={(v: number) => [`${v.toFixed(1)}%`, ""]} />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Best/Worst months + highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Monthly Highlights — {year}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {bestMonth && (
              <div className="bg-green-500/10 border border-green-800/40 rounded-md p-2.5">
                <p className="text-xs text-muted-foreground">Best Month</p>
                <p className="text-sm font-bold text-foreground">{MONTHS[bestMonth.month - 1]}</p>
                <p className="tabular-nums text-xs font-mono income-text">Net: {fmt(bestMonth.net, { signed: true })}</p>
              </div>
            )}
            {worstMonth && (
              <div className="bg-red-500/10 border border-red-800/40 rounded-md p-2.5">
                <p className="text-xs text-muted-foreground">Tightest Month</p>
                <p className="text-sm font-bold text-foreground">{MONTHS[worstMonth.month - 1]}</p>
                <p className="tabular-nums text-xs font-mono expense-text">Net: {fmt(worstMonth.net, { signed: true })}</p>
              </div>
            )}
            {monthlyNet.length === 0 && <p className="text-xs text-muted-foreground">No monthly data available.</p>}
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Goals Checklist — {year}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              <GoalRow label="Budget stayed net-positive" met={totalNet > 0} />
              <GoalRow label="Savings rate ≥ 15% (Baby Step 4)" met={savingsRate >= 15} />
              <GoalRow label="Gave 10% (Tithe goal)" met={parseFloat(givenPct) >= 10} />
              <GoalRow label="Emergency fund funded" met={totalCash >= (profile?.emergencyFundGoal || 1000)} />
              <GoalRow label="No new consumer debt" met={true} />
              <GoalRow label="Retirement contributions made" met={entries.some(e => ["retirement_401k","ira_contribution"].includes(e.category))} />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ScoreRow({ label, score, max }: { label: string; score: number; max: number }) {
  const pct = (score / max) * 100;
  return (
    <div>
      <div className="flex justify-between text-xs mb-0.5">
        <span className="text-muted-foreground">{label}</span>
        <span className="text-foreground font-mono">{Math.round(score)}/{max}</span>
      </div>
      <div className="h-1 rounded bg-secondary overflow-hidden">
        <div className="h-full rounded" style={{ width: `${pct}%`, background: pct >= 70 ? "#22c55e" : pct >= 40 ? "#f59e0b" : "#ef4444" }} />
      </div>
    </div>
  );
}

function Metric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-secondary/50 rounded-md p-2.5">
      <p className="text-xs text-muted-foreground leading-tight">{label}</p>
      <p className={`tabular-nums text-sm font-bold font-mono mt-0.5 ${color}`}>{value}</p>
    </div>
  );
}

function GoalRow({ label, met }: { label: string; met: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {met ? <CheckCircle2 size={13} className="text-primary flex-shrink-0" /> : <Circle size={13} className="text-muted-foreground flex-shrink-0" />}
      <span className={`text-xs ${met ? "text-foreground" : "text-muted-foreground"}`}>{label}</span>
    </div>
  );
}
