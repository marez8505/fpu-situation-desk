import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  LineChart, Line, ReferenceLine, Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trophy, TrendingDown, Calendar, DollarSign, Zap, Target, Info } from "lucide-react";
import { fmt } from "@/lib/finance";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Debt {
  id: number;
  name: string;
  balance: number;
  interestRate: number;
  minimumPayment: number;
  debtType: string;
}

interface Milestone {
  month: number;           // months from now
  date: string;            // "MMM YYYY"
  debtName: string;
  balanceAtPayoff: number;
  interestPaid: number;
}

interface SnowballResult {
  order: Debt[];
  milestones: Milestone[];
  totalMonths: number;
  totalInterest: number;
  totalPaid: number;
  monthlyData: { label: string; totalBalance: number; payment: number }[];
  perDebt: {
    id: number; name: string; payoffMonth: number; payoffDate: string;
    interestPaid: number; totalPaid: number; minPayment: number; originalBalance: number;
  }[];
}

// ─── Snowball Engine ──────────────────────────────────────────────────────────

function runSnowball(debts: Debt[], extraPayment: number): SnowballResult {
  if (!debts.length) return {
    order: [], milestones: [], totalMonths: 0, totalInterest: 0,
    totalPaid: 0, monthlyData: [], perDebt: [],
  };

  // Sort smallest balance first (Ramsey snowball)
  const sorted = [...debts].sort((a, b) => a.balance - b.balance);
  const states = sorted.map(d => ({
    id: d.id, name: d.name, rate: d.interestRate / 100 / 12,
    balance: d.balance, minPayment: d.minimumPayment,
    paid: false, payoffMonth: 0, payoffDate: "", interestPaid: 0, totalPaid: 0,
    originalBalance: d.balance,
  }));

  const milestones: Milestone[] = [];
  const monthlyData: SnowballResult["monthlyData"] = [];
  let month = 0;
  const maxMonths = 600; // 50-year guard
  const baseMinTotal = states.reduce((s, d) => s + d.minPayment, 0);
  let availableExtra = extraPayment;

  while (states.some(s => !s.paid) && month < maxMonths) {
    month++;
    const now = new Date();
    now.setMonth(now.getMonth() + month);
    const label = now.toLocaleString("default", { month: "short", year: "numeric" });

    // Apply freed minimums to snowball
    const freed = states.filter(s => s.paid).reduce((a, s) => a + s.minPayment, 0);
    const snowball = availableExtra + freed;

    // Pay each unpaid debt — target debt gets snowball on top
    let snowballApplied = false;
    for (let i = 0; i < states.length; i++) {
      const s = states[i];
      if (s.paid) continue;
      const interest = s.balance * s.rate;
      s.interestPaid += interest;
      s.balance += interest;
      // Target debt = first unpaid
      const payment = !snowballApplied
        ? Math.min(s.balance, s.minPayment + snowball)
        : Math.min(s.balance, s.minPayment);
      if (!snowballApplied) snowballApplied = true;
      s.balance -= payment;
      s.totalPaid += payment;
      if (s.balance <= 0.01) {
        s.paid = true;
        s.balance = 0;
        s.payoffMonth = month;
        s.payoffDate = label;
        milestones.push({
          month,
          date: label,
          debtName: s.name,
          balanceAtPayoff: s.originalBalance,
          interestPaid: s.interestPaid,
        });
      }
    }

    const totalBalance = states.reduce((sum, s) => sum + s.balance, 0);
    monthlyData.push({ label, totalBalance, payment: baseMinTotal + extraPayment });
  }

  const perDebt = states.map(s => ({
    id: s.id, name: s.name, payoffMonth: s.payoffMonth, payoffDate: s.payoffDate,
    interestPaid: s.interestPaid, totalPaid: s.totalPaid,
    minPayment: s.minPayment, originalBalance: s.originalBalance,
  }));

  return {
    order: sorted,
    milestones,
    totalMonths: month,
    totalInterest: states.reduce((s, d) => s + d.interestPaid, 0),
    totalPaid: states.reduce((s, d) => s + d.totalPaid, 0),
    monthlyData,
    perDebt,
  };
}

function runAvalanche(debts: Debt[], extraPayment: number): number {
  // Highest interest first — just return total interest to show savings comparison
  if (!debts.length) return 0;
  const sorted = [...debts].sort((a, b) => b.interestRate - a.interestRate);
  const states = sorted.map(d => ({
    rate: d.interestRate / 100 / 12,
    balance: d.balance,
    minPayment: d.minimumPayment,
    paid: false,
    interestPaid: 0,
  }));
  let month = 0;
  while (states.some(s => !s.paid) && month < 600) {
    month++;
    const freed = states.filter(s => s.paid).reduce((a, s) => a + s.minPayment, 0);
    const snowball = extraPayment + freed;
    let applied = false;
    for (const s of states) {
      if (s.paid) continue;
      const interest = s.balance * s.rate;
      s.interestPaid += interest;
      s.balance += interest;
      const payment = !applied
        ? Math.min(s.balance, s.minPayment + snowball)
        : Math.min(s.balance, s.minPayment);
      if (!applied) applied = true;
      s.balance -= payment;
      if (s.balance <= 0.01) { s.paid = true; s.balance = 0; }
    }
  }
  return states.reduce((a, s) => a + s.interestPaid, 0);
}

// ─── Helper ───────────────────────────────────────────────────────────────────
const PALETTE = [
  "hsl(142 72% 42%)", "hsl(200 72% 50%)", "hsl(38 92% 50%)",
  "hsl(280 60% 60%)", "hsl(0 72% 55%)", "hsl(168 68% 42%)",
];

function monthsToText(m: number) {
  if (!m) return "—";
  const y = Math.floor(m / 12);
  const mo = m % 12;
  const parts = [];
  if (y) parts.push(`${y} yr${y !== 1 ? "s" : ""}`);
  if (mo) parts.push(`${mo} mo${mo !== 1 ? "s" : ""}`);
  return parts.join(" ");
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function DebtPayoffTimeline() {
  const [extraPayment, setExtraPayment] = useState(0);

  const { data: debts = [], isLoading } = useQuery<Debt[]>({
    queryKey: ["/api/debts"],
  });

  // Exclude mortgage from snowball (show separately)
  const snowballDebts = useMemo(
    () => debts.filter(d => d.debtType !== "mortgage"),
    [debts]
  );
  const mortgages = useMemo(
    () => debts.filter(d => d.debtType === "mortgage"),
    [debts]
  );

  const result = useMemo(() => runSnowball(snowballDebts, extraPayment), [snowballDebts, extraPayment]);
  const avalancheInterest = useMemo(() => runAvalanche(snowballDebts, extraPayment), [snowballDebts, extraPayment]);
  const snowballAdvantage = avalancheInterest > 0 ? result.totalInterest - avalancheInterest : 0;

  const minOnly = useMemo(() => runSnowball(snowballDebts, 0), [snowballDebts]);
  const interestSaved = minOnly.totalInterest - result.totalInterest;
  const monthsSaved = minOnly.totalMonths - result.totalMonths;

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-24 bg-card rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (!snowballDebts.length) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh] text-center gap-4">
        <Trophy size={48} className="text-primary opacity-40" />
        <h2 className="text-lg font-bold text-foreground">No Debts in the Snowball</h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          Add your debts (credit cards, car loans, student loans, medical bills) in the
          <span className="text-primary font-medium"> Debt Snowball </span>
          page and they'll appear here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6" data-testid="debt-payoff-timeline">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Debt Payoff Timeline</h1>
          <p className="text-sm text-muted-foreground">
            Ramsey snowball — smallest balance first. Payoff each debt, roll the payment forward.
          </p>
        </div>
        {/* Extra Payment Accelerator */}
        <div className="flex items-center gap-3 bg-card border border-border rounded-lg px-4 py-2.5">
          <Zap size={16} className="text-primary flex-shrink-0" />
          <div>
            <Label className="text-xs text-muted-foreground">Extra Monthly Payment</Label>
            <Input
              type="number"
              min={0}
              step={25}
              value={extraPayment || ""}
              placeholder="$0"
              data-testid="input-extra-payment"
              className="h-7 w-28 text-sm tabular-nums font-mono bg-background border-0 focus-visible:ring-1 p-0 pl-1"
              onChange={e => setExtraPayment(Math.max(0, Number(e.target.value)))}
            />
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <Calendar size={14} className="text-primary" />
              <span className="text-xs text-muted-foreground uppercase tracking-wide">Debt-Free Date</span>
            </div>
            <div className="text-lg font-bold text-foreground tabular-nums">
              {result.milestones.at(-1)?.date ?? "—"}
            </div>
            <div className="text-xs text-muted-foreground">{monthsToText(result.totalMonths)} from now</div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign size={14} className="text-primary" />
              <span className="text-xs text-muted-foreground uppercase tracking-wide">Total Interest</span>
            </div>
            <div className="text-lg font-bold text-foreground tabular-nums font-mono">
              {fmt(result.totalInterest)}
            </div>
            <div className="text-xs text-muted-foreground">{fmt(result.totalPaid)} total paid</div>
          </CardContent>
        </Card>

        {extraPayment > 0 ? (
          <Card className="bg-card border-border">
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center gap-2 mb-1">
                <TrendingDown size={14} className="text-primary" />
                <span className="text-xs text-muted-foreground uppercase tracking-wide">Interest Saved</span>
              </div>
              <div className="text-lg font-bold income-text tabular-nums font-mono">
                {interestSaved > 0 ? fmt(interestSaved) : "—"}
              </div>
              <div className="text-xs text-muted-foreground">
                vs. minimums only {monthsSaved > 0 ? `· ${monthsToText(monthsSaved)} sooner` : ""}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-card border-border border-dashed">
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center gap-2 mb-1">
                <Zap size={14} className="text-muted-foreground" />
                <span className="text-xs text-muted-foreground uppercase tracking-wide">Accelerate?</span>
              </div>
              <div className="text-sm text-muted-foreground">
                Add an extra monthly payment above to see how fast you can finish.
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <Target size={14} className="text-primary" />
              <span className="text-xs text-muted-foreground uppercase tracking-wide">Debts in Queue</span>
            </div>
            <div className="text-lg font-bold text-foreground tabular-nums">
              {snowballDebts.length}
            </div>
            <div className="text-xs text-muted-foreground">
              {fmt(snowballDebts.reduce((s, d) => s + d.balance, 0))} total balance
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="timeline">
        <TabsList className="bg-card border border-border">
          <TabsTrigger value="timeline">Payoff Order</TabsTrigger>
          <TabsTrigger value="chart">Balance Chart</TabsTrigger>
          <TabsTrigger value="milestones">Victory Wall</TabsTrigger>
          {mortgages.length > 0 && <TabsTrigger value="mortgage">Mortgage</TabsTrigger>}
        </TabsList>

        {/* ── Payoff Order ────────────────────────────────────────────── */}
        <TabsContent value="timeline" className="mt-4 space-y-3">
          {result.perDebt.map((d, idx) => {
            const pct = d.payoffMonth
              ? Math.round((d.payoffMonth / result.totalMonths) * 100)
              : 100;
            return (
              <Card key={d.id} className="bg-card border-border" data-testid={`debt-card-${d.id}`}>
                <CardContent className="pt-4 pb-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-background"
                        style={{ backgroundColor: PALETTE[idx % PALETTE.length] }}
                      >
                        {idx + 1}
                      </div>
                      <span className="font-semibold text-foreground">{d.name}</span>
                      {idx === 0 && (
                        <Badge className="text-xs bg-primary/20 text-primary border-0">TARGET</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="text-muted-foreground">
                        Payoff: <span className="text-foreground font-medium tabular-nums">{d.payoffDate || "—"}</span>
                      </span>
                      <span className="text-muted-foreground">
                        Interest: <span className="expense-text font-mono tabular-nums">{fmt(d.interestPaid)}</span>
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Progress
                      value={pct}
                      className="flex-1 h-2"
                      style={{ "--progress-color": PALETTE[idx % PALETTE.length] } as React.CSSProperties}
                    />
                    <span className="text-xs text-muted-foreground tabular-nums w-16 text-right">
                      Month {d.payoffMonth} of {result.totalMonths}
                    </span>
                  </div>
                  <div className="flex gap-6 mt-2 text-xs text-muted-foreground">
                    <span>Original balance: <span className="font-mono tabular-nums text-foreground">{fmt(d.originalBalance)}</span></span>
                    <span>Total paid: <span className="font-mono tabular-nums text-foreground">{fmt(d.totalPaid)}</span></span>
                    <span>Min payment: <span className="font-mono tabular-nums text-foreground">{fmt(d.minPayment)}/mo</span></span>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {/* Snowball vs Avalanche comparison */}
          {snowballAdvantage > 0 && (
            <Card className="bg-card border-border border-dashed">
              <CardContent className="pt-3 pb-3">
                <div className="flex items-start gap-2">
                  <Info size={14} className="text-muted-foreground flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground">
                    The avalanche method (highest interest first) would save you an additional{" "}
                    <span className="income-text font-medium">{fmt(Math.abs(snowballAdvantage))}</span> in interest.
                    Ramsey recommends the snowball for its psychological momentum — small wins keep you motivated.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Balance Chart ────────────────────────────────────────────── */}
        <TabsContent value="chart" className="mt-4">
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Total Debt Balance Over Time
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={result.monthlyData} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 14% 20%)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: "hsl(220 14% 55%)" }}
                    tickFormatter={(v, i) => i % 12 === 0 ? v : ""}
                    interval={0}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "hsl(220 14% 55%)" }}
                    tickFormatter={v => `$${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{ background: "hsl(222 14% 12%)", border: "1px solid hsl(220 14% 20%)", borderRadius: 6 }}
                    labelStyle={{ color: "hsl(220 14% 85%)", fontSize: 11 }}
                    formatter={(v: number) => [fmt(v), "Balance"]}
                  />
                  {result.milestones.map((m, i) => (
                    <ReferenceLine
                      key={i}
                      x={m.date}
                      stroke={PALETTE[i % PALETTE.length]}
                      strokeDasharray="4 2"
                      label={{ value: m.debtName, position: "top", fontSize: 9, fill: PALETTE[i % PALETTE.length] }}
                    />
                  ))}
                  <Line
                    type="monotone"
                    dataKey="totalBalance"
                    stroke="hsl(142 72% 42%)"
                    strokeWidth={2}
                    dot={false}
                    name="Balance"
                  />
                </LineChart>
              </ResponsiveContainer>
              <p className="text-xs text-muted-foreground mt-2 text-center">
                Vertical dashed lines = debt payoff events. Each drop = freed minimum rolled into snowball.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Victory Wall ─────────────────────────────────────────────── */}
        <TabsContent value="milestones" className="mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {result.milestones.map((m, i) => (
              <Card key={i} className="bg-card border-border text-center" data-testid={`milestone-${i}`}>
                <CardContent className="pt-5 pb-4">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3"
                    style={{ backgroundColor: `${PALETTE[i % PALETTE.length]}22`, border: `2px solid ${PALETTE[i % PALETTE.length]}` }}
                  >
                    <Trophy size={20} style={{ color: PALETTE[i % PALETTE.length] }} />
                  </div>
                  <div className="text-base font-bold text-foreground mb-1">{m.debtName}</div>
                  <div className="text-xs text-muted-foreground mb-2">PAID IN FULL</div>
                  <div className="text-lg font-mono font-bold income-text tabular-nums">{m.date}</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Month {m.month} • {fmt(m.balanceAtPayoff)} original
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {fmt(m.interestPaid)} interest paid
                  </div>
                </CardContent>
              </Card>
            ))}
            {/* Final card */}
            <Card className="bg-card border-primary/30 border-2 text-center">
              <CardContent className="pt-5 pb-4">
                <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3 bg-primary/15">
                  <Zap size={20} className="text-primary" />
                </div>
                <div className="text-base font-bold text-foreground mb-1">DEBT FREE</div>
                <div className="text-xs text-muted-foreground mb-2">FINISH LINE</div>
                <div className="text-lg font-mono font-bold text-primary tabular-nums">
                  {result.milestones.at(-1)?.date ?? "—"}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {monthsToText(result.totalMonths)} from today
                </div>
                <div className="text-xs income-text mt-1">
                  {fmt(result.totalInterest)} total interest
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Mortgage (separate — BS6) ─────────────────────────────────── */}
        {mortgages.length > 0 && (
          <TabsContent value="mortgage" className="mt-4 space-y-3">
            <div className="flex items-start gap-2 bg-card border border-border rounded-lg p-3 mb-2">
              <Info size={14} className="text-muted-foreground flex-shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                Per Ramsey Baby Step 6, the mortgage is paid off <em>after</em> all other debts.
                It is shown here for reference but is not included in the snowball calculation above.
              </p>
            </div>
            {mortgages.map(m => {
              const monthlyRate = m.interestRate / 100 / 12;
              const monthsLeft = monthlyRate > 0
                ? Math.ceil(-Math.log(1 - (monthlyRate * m.balance) / m.minimumPayment) / Math.log(1 + monthlyRate))
                : Math.ceil(m.balance / m.minimumPayment);
              const payoffDate = new Date();
              payoffDate.setMonth(payoffDate.getMonth() + monthsLeft);
              const totalPaid = m.minimumPayment * monthsLeft;
              const totalInterest = totalPaid - m.balance;
              return (
                <Card key={m.id} className="bg-card border-border">
                  <CardContent className="pt-4 pb-3 grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Property</div>
                      <div className="font-semibold text-foreground">{m.name}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Balance</div>
                      <div className="font-mono tabular-nums text-foreground">{fmt(m.balance)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Payoff Date</div>
                      <div className="font-medium text-foreground">
                        {isNaN(monthsLeft) ? "—" : payoffDate.toLocaleString("default", { month: "short", year: "numeric" })}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Total Interest</div>
                      <div className="font-mono tabular-nums expense-text">
                        {isNaN(totalInterest) || totalInterest < 0 ? "—" : fmt(totalInterest)}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
