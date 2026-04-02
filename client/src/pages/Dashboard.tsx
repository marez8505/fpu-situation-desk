import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fmt, delta, MONTHS } from "@/lib/finance";
import { HouseholdProfile, BABY_STEPS, Debt, CashAccount } from "@shared/schema";
import { ArrowUp, ArrowDown, Minus, DollarSign, TrendingUp, TrendingDown, Shield, AlertTriangle, CheckCircle2, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";

interface Summary {
  month: { year: number; month: number; income: number; expenses: number; net: number };
  prevMonth: { year: number; month: number; income: number; expenses: number; net: number };
  ytd: { income: number; expenses: number; net: number };
  netWorth: number;
  totalCash: number;
  totalAssets: number;
  totalDebt: number;
  debtCount: number;
}

function DeltaBadge({ current, prior }: { current: number; prior: number }) {
  const d = delta(current, prior);
  if (d === null) return null;
  const abs = Math.abs(d).toFixed(1);
  if (d > 0) return <span className="delta-up flex items-center gap-0.5 text-xs"><ArrowUp size={11}/>{abs}%</span>;
  if (d < 0) return <span className="delta-down flex items-center gap-0.5 text-xs"><ArrowDown size={11}/>{abs}%</span>;
  return <span className="delta-flat flex items-center gap-0.5 text-xs"><Minus size={11}/>0%</span>;
}

export default function Dashboard() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const { data: summary } = useQuery<Summary>({
    queryKey: ["/api/summary", year, month],
    queryFn: async () => {
      const res = await fetch(`/api/summary?year=${year}&month=${month}`);
      return res.json();
    },
  });

  const { data: profile } = useQuery<HouseholdProfile>({ queryKey: ["/api/profile"] });
  const { data: debts = [] } = useQuery<Debt[]>({ queryKey: ["/api/debts"] });
  const { data: cashAccounts = [] } = useQuery<CashAccount[]>({ queryKey: ["/api/cash-accounts"] });

  // Build 6-month sparkline data (placeholder zeros for months with no data)
  const { data: ytdEntries = [] } = useQuery({
    queryKey: ["/api/entries", year],
    queryFn: async () => {
      const res = await fetch(`/api/entries?year=${year}`);
      return res.json();
    },
  }) as any;

  const monthlyChart = MONTHS.map((label, i) => {
    const m = i + 1;
    const income = ytdEntries.filter((e: any) => e.month === m && e.entryType === "income").reduce((s: number, e: any) => s + e.amount, 0);
    const expenses = ytdEntries.filter((e: any) => e.month === m && e.entryType === "expense").reduce((s: number, e: any) => s + e.amount, 0);
    return { name: label, Income: income, Expenses: expenses, Net: income - expenses };
  }).slice(0, month);

  const currentStep = profile?.babyStep || 1;
  const activeDebts = debts.filter(d => !d.isPaidOff && !d.isMortgage).sort((a, b) => a.balance - b.balance);
  const snowballTarget = activeDebts[0];

  const emergencyFund = cashAccounts.find(a => a.accountType === "emergency_fund");
  const efBalance = emergencyFund?.balance || 0;
  const efGoal = profile?.emergencyFundGoal || 1000;
  const efPct = Math.min(100, (efBalance / efGoal) * 100);

  const retirementGoal = ((summary?.month.income || 0) * 12 * (profile?.retirementGoalPct || 15)) / 100;

  return (
    <div className="p-6 space-y-6" data-testid="dashboard">
      {/* Month selector */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground">Situation Desk</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Live financial command center — {profile?.name || "My Household"}</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={e => setMonth(Number(e.target.value))}
            className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground"
            data-testid="select-month"
          >
            {MONTHS.map((m, i) => <option key={m} value={i+1}>{m}</option>)}
          </select>
          <select
            value={year}
            onChange={e => setYear(Number(e.target.value))}
            className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground"
            data-testid="select-year"
          >
            {[now.getFullYear()-1, now.getFullYear(), now.getFullYear()+1].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Monthly Income"
          value={fmt(summary?.month.income || 0)}
          delta={<DeltaBadge current={summary?.month.income || 0} prior={summary?.prevMonth.income || 0} />}
          icon={<TrendingUp size={16} className="text-primary" />}
          accent="success"
          testId="kpi-income"
        />
        <KpiCard
          title="Monthly Expenses"
          value={fmt(summary?.month.expenses || 0)}
          delta={<DeltaBadge current={summary?.month.expenses || 0} prior={summary?.prevMonth.expenses || 0} />}
          icon={<TrendingDown size={16} className="text-destructive" />}
          accent="danger"
          testId="kpi-expenses"
        />
        <KpiCard
          title="Net (Month)"
          value={fmt(summary?.month.net || 0, { signed: true })}
          delta={<span className="text-xs text-muted-foreground">YTD: {fmt(summary?.ytd.net || 0, { compact: true })}</span>}
          icon={<DollarSign size={16} className={(summary?.month.net || 0) >= 0 ? "text-primary" : "text-destructive"} />}
          accent={(summary?.month.net || 0) >= 0 ? "success" : "danger"}
          testId="kpi-net"
        />
        <KpiCard
          title="Net Worth"
          value={fmt(summary?.netWorth || 0, { compact: true })}
          delta={<span className="text-xs text-muted-foreground">Debt: {fmt(summary?.totalDebt || 0, { compact: true })}</span>}
          icon={<Shield size={16} className="text-blue-400" />}
          accent="info"
          testId="kpi-networth"
        />
      </div>

      {/* Main content: chart + baby steps + snowball */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Income vs Expenses Chart */}
        <Card className="xl:col-span-2 bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center justify-between">
              Income vs Expenses — {year}
              <Link href="/ytd">
                <span className="text-xs text-primary cursor-pointer flex items-center gap-1 hover:underline">
                  Full YTD <ChevronRight size={12} />
                </span>
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyChart} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "6px", fontSize: 12 }}
                  formatter={(v: number) => [`$${v.toLocaleString()}`, undefined]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Income" fill="hsl(142 72% 42% / 0.7)" radius={[3,3,0,0]} />
                <Bar dataKey="Expenses" fill="hsl(0 72% 51% / 0.7)" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Baby Steps */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Baby Steps Progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {BABY_STEPS.map(step => {
              const done = step.step < currentStep;
              const active = step.step === currentStep;
              return (
                <div
                  key={step.step}
                  className={`p-2 rounded-md border text-xs transition-all ${
                    active
                      ? "border-primary/50 bg-primary/10"
                      : done
                      ? "border-border bg-card opacity-60"
                      : "border-border bg-card opacity-30"
                  }`}
                  data-testid={`baby-step-${step.step}`}
                >
                  <div className="flex items-start gap-2">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold mt-0.5 ${
                      done ? "bg-yellow-500/20 text-yellow-400" : active ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"
                    }`}>
                      {done ? "✓" : step.step}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={`font-semibold truncate ${active ? "text-primary" : done ? "text-muted-foreground" : "text-muted-foreground"}`}>
                        {step.desc}
                      </div>
                      {active && (
                        <>
                          <p className="text-muted-foreground text-xs mt-0.5 leading-tight">{step.detail}</p>
                          {step.step === 1 && (
                            <div className="mt-1.5">
                              <div className="flex justify-between text-xs mb-1">
                                <span className="text-muted-foreground">{fmt(efBalance)} / {fmt(efGoal)}</span>
                                <span className="text-primary">{efPct.toFixed(0)}%</span>
                              </div>
                              <div className="baby-step-bar"><div className="baby-step-bar-fill" style={{ width: `${efPct}%` }} /></div>
                            </div>
                          )}
                          {step.step === 2 && snowballTarget && (
                            <div className="mt-1 text-xs">
                              <span className="text-muted-foreground">Target: </span>
                              <span className="text-primary font-medium">{snowballTarget.name} — {fmt(snowballTarget.balance)}</span>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Bottom row: cash + debts + ytd summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Cash on Hand */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center justify-between">
              Cash on Hand
              <Link href="/net-worth"><span className="text-xs text-primary cursor-pointer hover:underline">Manage</span></Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {cashAccounts.length === 0 ? (
              <p className="text-xs text-muted-foreground">No accounts added yet.</p>
            ) : (
              cashAccounts.map(a => (
                <div key={a.id} className="flex justify-between items-center py-0.5">
                  <div>
                    <span className="text-xs text-foreground font-medium">{a.name}</span>
                    <span className="ml-2 text-xs text-muted-foreground capitalize">{a.accountType.replace("_"," ")}</span>
                  </div>
                  <span className="tabular-nums text-xs font-mono text-primary">{fmt(a.balance)}</span>
                </div>
              ))
            )}
            <div className="border-t border-border pt-1.5 mt-1 flex justify-between">
              <span className="text-xs font-semibold text-foreground">Total</span>
              <span className="tabular-nums text-xs font-mono font-bold text-primary">{fmt(summary?.totalCash || 0)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Debt Snowball Summary */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center justify-between">
              Debt Snowball
              <Link href="/snowball"><span className="text-xs text-primary cursor-pointer hover:underline">Full View</span></Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {activeDebts.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-primary">
                <CheckCircle2 size={14} /> Debt-free! Baby Step 3+
              </div>
            ) : (
              activeDebts.slice(0, 4).map((d, i) => (
                <div key={d.id} className={`flex justify-between items-center py-0.5 ${i === 0 ? "snowball-target rounded px-1" : ""}`}>
                  <div className="flex items-center gap-1.5">
                    {i === 0 && <AlertTriangle size={10} className="text-yellow-400 flex-shrink-0" />}
                    <span className="text-xs text-foreground">{d.name}</span>
                    {i === 0 && <Badge variant="outline" className="text-xs h-4 text-primary border-primary/40 px-1">TARGET</Badge>}
                  </div>
                  <span className="tabular-nums text-xs font-mono text-destructive">{fmt(d.balance)}</span>
                </div>
              ))
            )}
            {activeDebts.length > 4 && (
              <p className="text-xs text-muted-foreground">+{activeDebts.length - 4} more debts</p>
            )}
            {activeDebts.length > 0 && (
              <div className="border-t border-border pt-1.5 flex justify-between">
                <span className="text-xs font-semibold text-foreground">Total Debt</span>
                <span className="tabular-nums text-xs font-mono font-bold text-destructive">{fmt(summary?.totalDebt || 0)}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* YTD Snapshot */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center justify-between">
              YTD Snapshot — {year}
              <Link href="/ytd"><span className="text-xs text-primary cursor-pointer hover:underline">Detail</span></Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <MetricRow label="Total Income" value={fmt(summary?.ytd.income || 0)} color="income-text" />
            <MetricRow label="Total Expenses" value={fmt(summary?.ytd.expenses || 0)} color="expense-text" />
            <div className="border-t border-border pt-2">
              <MetricRow
                label="Net YTD"
                value={fmt(Math.abs(summary?.ytd.net || 0), { signed: false })}
                color={(summary?.ytd.net || 0) >= 0 ? "income-text" : "expense-text"}
                prefix={(summary?.ytd.net || 0) >= 0 ? "+" : "-"}
              />
            </div>
            <div className="mt-2">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">Savings Rate</span>
                <span className="text-primary font-mono">
                  {summary?.ytd.income ? ((summary.ytd.net / summary.ytd.income) * 100).toFixed(1) : "0.0"}%
                </span>
              </div>
              <Progress
                value={summary?.ytd.income ? Math.max(0, (summary.ytd.net / summary.ytd.income) * 100) : 0}
                className="h-1.5"
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({ title, value, delta, icon, accent, testId }: {
  title: string; value: string; delta: React.ReactNode; icon: React.ReactNode; accent: string; testId: string;
}) {
  const borderColor = accent === "success" ? "border-l-green-500" : accent === "danger" ? "border-l-red-500" : accent === "info" ? "border-l-blue-500" : "border-l-yellow-500";
  return (
    <Card className={`bg-card border-border border-l-2 ${borderColor}`} data-testid={testId}>
      <CardContent className="pt-4 pb-3 px-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">{title}</p>
            <p className="kpi-value tabular-nums text-base font-bold font-mono text-foreground mt-1">{value}</p>
          </div>
          <div className="p-1.5 rounded-md bg-secondary">{icon}</div>
        </div>
        <div className="mt-1.5">{delta}</div>
      </CardContent>
    </Card>
  );
}

function MetricRow({ label, value, color, prefix }: { label: string; value: string; color: string; prefix?: string }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={`tabular-nums text-xs font-mono font-semibold ${color}`}>{prefix}{value}</span>
    </div>
  );
}
