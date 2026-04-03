import { useState } from "react";
import { fmt } from "@/lib/finance";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Legend
} from "recharts";
import { GraduationCap, TrendingUp, DollarSign, AlertTriangle, CheckCircle2 } from "lucide-react";

// ── helpers ──────────────────────────────────────────────────────────────────
const fv = (pmt: number, pv: number, r: number, n: number) => {
  // Future value of present value + monthly contributions
  const monthly = r / 12;
  if (monthly === 0) return pv + pmt * n;
  return pv * Math.pow(1 + monthly, n) + pmt * ((Math.pow(1 + monthly, n) - 1) / monthly);
};

const NATIONAL_AVG_TUITION = {
  public_instate: 11610,
  public_outstate: 27020,
  private: 41540,
};

export default function CollegePlanner() {
  // ── College Cost Inputs ───────────────────────────────────────────────────
  const [currentTuition, setCurrentTuition] = useState(11610);
  const [inflationRate, setInflationRate] = useState(5);       // % per year
  const [yearsUntilStart, setYearsUntilStart] = useState(0);   // 0 = already enrolled
  const [yearsInSchool, setYearsInSchool] = useState(4);
  const [roomBoard, setRoomBoard] = useState(12000);
  const [booksSupplies, setBooksSupplies] = useState(1200);
  const [otherCosts, setOtherCosts] = useState(3000);

  // ── 529 / Savings Inputs ──────────────────────────────────────────────────
  const [currentBalance, setCurrentBalance] = useState(0);
  const [monthlyContribution, setMonthlyContribution] = useState(200);
  const [expectedReturn, setExpectedReturn] = useState(7);     // % annual

  // ── Aid & Scholarships ────────────────────────────────────────────────────
  const [scholarshipPerYear, setScholarshipPerYear] = useState(0);
  const [federalAidPerYear, setFederalAidPerYear] = useState(0);
  const [workStudyPerYear, setWorkStudyPerYear] = useState(0);

  // ── Derived calculations ──────────────────────────────────────────────────
  const totalAnnualCost = (yr: number) => {
    const inflated = (base: number) => base * Math.pow(1 + inflationRate / 100, yearsUntilStart + yr);
    return inflated(currentTuition) + inflated(roomBoard) + inflated(booksSupplies) + inflated(otherCosts);
  };

  const annualAid = scholarshipPerYear + federalAidPerYear + workStudyPerYear;

  const yearlyData = Array.from({ length: yearsInSchool }, (_, i) => {
    const gross = totalAnnualCost(i);
    const net = Math.max(0, gross - annualAid);
    return {
      year: `Year ${i + 1}`,
      "Gross Cost": Math.round(gross),
      "Aid / Scholarships": annualAid,
      "Out-of-Pocket": Math.round(net),
    };
  });

  const totalGross = yearlyData.reduce((s, y) => s + y["Gross Cost"], 0);
  const totalAid = annualAid * yearsInSchool;
  const totalOutOfPocket = yearlyData.reduce((s, y) => s + y["Out-of-Pocket"], 0);

  // 529 growth projection — month by month until end of school
  const totalMonths = (yearsUntilStart + yearsInSchool) * 12;
  const savingsAtStart = fv(monthlyContribution, currentBalance, expectedReturn / 100, yearsUntilStart * 12);
  const savingsAtEnd = fv(monthlyContribution, currentBalance, expectedReturn / 100, totalMonths);

  const savingsData = Array.from({ length: totalMonths + 1 }, (_, m) => ({
    month: m,
    label: m % 12 === 0 ? `Yr ${m / 12}` : "",
    "529 Balance": Math.round(fv(monthlyContribution, currentBalance, expectedReturn / 100, m)),
  })).filter((_, i) => i % 6 === 0);  // every 6 months for chart readability

  const gap = totalOutOfPocket - savingsAtEnd;
  const monthlyNeeded = (() => {
    // Solve for monthly PMT to cover the gap
    if (gap <= 0) return 0;
    const r = expectedReturn / 100 / 12;
    const n = yearsUntilStart * 12;
    if (r === 0 || n === 0) return n > 0 ? gap / n : gap;
    return gap * r / (Math.pow(1 + r, n) - 1);
  })();

  const coveragePct = totalOutOfPocket > 0 ? Math.min(100, (savingsAtEnd / totalOutOfPocket) * 100) : 100;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-3">
        <GraduationCap size={20} className="text-primary" />
        <div>
          <h1 className="text-lg font-bold text-foreground">College Cost Planner</h1>
          <p className="text-xs text-muted-foreground">Project tuition costs, model 529 growth, and close the gap — Baby Step 5</p>
        </div>
      </div>

      <Tabs defaultValue="costs">
        <TabsList className="h-8">
          <TabsTrigger value="costs" className="text-xs">Cost Projections</TabsTrigger>
          <TabsTrigger value="savings" className="text-xs">529 / Savings</TabsTrigger>
          <TabsTrigger value="summary" className="text-xs">Gap Analysis</TabsTrigger>
        </TabsList>

        {/* ── TAB 1: COST PROJECTIONS ─────────────────────────────────────── */}
        <TabsContent value="costs" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {/* Inputs */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-foreground">Cost Inputs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Quick presets */}
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Quick Presets</Label>
                  <div className="flex gap-1.5 flex-wrap">
                    {Object.entries(NATIONAL_AVG_TUITION).map(([k, v]) => (
                      <button key={k} onClick={() => setCurrentTuition(v)}
                        className="text-xs px-2 py-1 rounded border border-border hover:border-primary hover:text-primary transition-colors">
                        {k === "public_instate" ? "Public In-State" : k === "public_outstate" ? "Public Out-State" : "Private"}
                        <span className="ml-1 tabular-nums text-muted-foreground">{fmt(v)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <Row label="Annual Tuition & Fees" value={currentTuition} onChange={setCurrentTuition} />
                <Row label="Annual Room & Board" value={roomBoard} onChange={setRoomBoard} />
                <Row label="Books & Supplies / yr" value={booksSupplies} onChange={setBooksSupplies} />
                <Row label="Other Costs / yr" value={otherCosts} onChange={setOtherCosts} />
                <Row label="Tuition Inflation Rate (%)" value={inflationRate} onChange={setInflationRate} step="0.1" suffix="%" />
                <Row label="Years Until Enrollment" value={yearsUntilStart} onChange={setYearsUntilStart} step="1" />
                <Row label="Years in School" value={yearsInSchool} onChange={setYearsInSchool} step="1" />
              </CardContent>
            </Card>

            {/* Year-by-year cost chart */}
            <Card className="xl:col-span-2 bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-foreground">Projected Cost Per Year</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  <Metric label="Total Gross Cost" value={fmt(totalGross)} color="expense-text" />
                  <Metric label="Total Aid" value={fmt(totalAid)} color="income-text" />
                  <Metric label="Out-of-Pocket Total" value={fmt(totalOutOfPocket)} color="text-yellow-400" />
                  <Metric label="Annual Avg OOP" value={fmt(totalOutOfPocket / Math.max(yearsInSchool, 1))} color="text-foreground" />
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={yearlyData} margin={{ top: 4, right: 0, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 12 }}
                      formatter={(v: number) => [`$${v.toLocaleString()}`, undefined]} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Out-of-Pocket" fill="hsl(0 72% 51% / 0.7)" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Aid / Scholarships" fill="hsl(142 72% 42% / 0.7)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Aid inputs */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-foreground">Aid & Scholarships (Per Year)</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Row label="Scholarships / Grants / yr" value={scholarshipPerYear} onChange={setScholarshipPerYear} />
              <Row label="Federal / State Aid / yr" value={federalAidPerYear} onChange={setFederalAidPerYear} />
              <Row label="Work-Study / yr" value={workStudyPerYear} onChange={setWorkStudyPerYear} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 2: 529 SAVINGS ─────────────────────────────────────────── */}
        <TabsContent value="savings" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Card className="bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-foreground">529 / Savings Inputs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Row label="Current 529 Balance" value={currentBalance} onChange={setCurrentBalance} />
                <Row label="Monthly Contribution" value={monthlyContribution} onChange={setMonthlyContribution} />
                <Row label="Expected Annual Return (%)" value={expectedReturn} onChange={setExpectedReturn} step="0.1" suffix="%" />
                <div className="bg-primary/5 border border-primary/20 rounded p-2.5 text-xs text-muted-foreground">
                  <p className="text-primary font-semibold mb-1">Dave Ramsey's Recommendation</p>
                  Use a 529 or ESA (Education Savings Account) in Baby Step 5.
                  Ramsey recommends growth stock mutual funds averaging 10–12% historically.
                  A conservative estimate of 7–8% accounts for fees and market variation.
                </div>
              </CardContent>
            </Card>

            <Card className="xl:col-span-2 bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-foreground">Projected 529 Growth</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  <Metric label="Balance at Enrollment" value={fmt(Math.round(savingsAtStart))} color="income-text" />
                  <Metric label="Balance at Graduation" value={fmt(Math.round(savingsAtEnd))} color="income-text" />
                  <Metric label="Total Contributions" value={fmt(monthlyContribution * totalMonths)} color="text-blue-400" />
                  <Metric label="Investment Growth" value={fmt(Math.round(savingsAtEnd - currentBalance - monthlyContribution * totalMonths))} color="text-yellow-400" />
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={savingsData} margin={{ top: 4, right: 0, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="529grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(142 72% 42%)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(142 72% 42%)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 12 }}
                      formatter={(v: number) => [`$${v.toLocaleString()}`, "529 Balance"]} />
                    {yearsUntilStart > 0 && (
                      <ReferenceLine x={`Yr ${yearsUntilStart}`} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 2"
                        label={{ value: "Enrollment", position: "top", fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                    )}
                    <Area type="monotone" dataKey="529 Balance" stroke="hsl(142 72% 42%)" fill="url(#529grad)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── TAB 3: GAP ANALYSIS ────────────────────────────────────────── */}
        <TabsContent value="summary" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className={`bg-card border ${gap <= 0 ? "border-green-800/50" : "border-red-800/50"}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                  {gap <= 0
                    ? <CheckCircle2 size={14} className="text-primary" />
                    : <AlertTriangle size={14} className="text-yellow-400" />}
                  Funding Gap Analysis
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  <GapRow label="Total Out-of-Pocket Need" value={fmt(totalOutOfPocket)} color="expense-text" />
                  <GapRow label="Projected 529 at Graduation" value={fmt(Math.round(savingsAtEnd))} color="income-text" />
                  <div className="border-t border-border pt-2">
                    <GapRow
                      label={gap <= 0 ? "Surplus" : "Funding Gap"}
                      value={fmt(Math.abs(Math.round(gap)))}
                      color={gap <= 0 ? "income-text" : "expense-text"}
                      bold
                    />
                  </div>
                </div>

                {/* Coverage bar */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Coverage</span>
                    <span className={`font-semibold ${coveragePct >= 100 ? "income-text" : coveragePct >= 75 ? "text-yellow-400" : "expense-text"}`}>
                      {coveragePct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 rounded bg-secondary overflow-hidden">
                    <div className="h-full rounded transition-all" style={{
                      width: `${coveragePct}%`,
                      background: coveragePct >= 100 ? "#22c55e" : coveragePct >= 75 ? "#f59e0b" : "#ef4444"
                    }} />
                  </div>
                </div>

                {gap > 0 && yearsUntilStart > 0 && (
                  <div className="bg-primary/5 border border-primary/20 rounded p-2.5">
                    <p className="text-xs text-primary font-semibold">To close the gap:</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Increase monthly contributions by{" "}
                      <span className="text-foreground font-semibold tabular-nums font-mono">{fmt(Math.round(monthlyNeeded))}/mo</span>
                      {" "}to fully fund college before enrollment.
                    </p>
                  </div>
                )}
                {gap > 0 && yearsUntilStart === 0 && (
                  <div className="bg-yellow-500/10 border border-yellow-700/30 rounded p-2.5">
                    <p className="text-xs text-yellow-400 font-semibold">Student is already enrolled</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      The remaining gap of <span className="text-yellow-400 font-mono tabular-nums">{fmt(Math.round(gap))}</span> will
                      need to be covered by additional savings, work income, or loans (Dave Ramsey recommends avoiding loans).
                    </p>
                  </div>
                )}
                {gap <= 0 && (
                  <div className="bg-green-500/10 border border-green-800/30 rounded p-2.5">
                    <p className="text-xs text-primary font-semibold">Fully funded! 🎓</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Your projected savings exceed the total out-of-pocket cost.
                      Surplus: <span className="income-text font-mono tabular-nums">{fmt(Math.abs(Math.round(gap)))}</span>
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Funding sources breakdown */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-foreground">Funding Sources Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { label: "529 / Savings", value: Math.round(Math.min(savingsAtEnd, totalOutOfPocket)), color: "#22c55e" },
                  { label: "Scholarships & Grants", value: scholarshipPerYear * yearsInSchool, color: "#3b82f6" },
                  { label: "Federal / State Aid", value: federalAidPerYear * yearsInSchool, color: "#8b5cf6" },
                  { label: "Work-Study", value: workStudyPerYear * yearsInSchool, color: "#f59e0b" },
                  { label: "Remaining Gap", value: Math.max(0, Math.round(gap)), color: "#ef4444" },
                ].filter(s => s.value > 0).map(source => (
                  <div key={source.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-foreground">{source.label}</span>
                      <span className="tabular-nums font-mono font-semibold" style={{ color: source.color }}>{fmt(source.value)}</span>
                    </div>
                    <div className="h-1.5 rounded bg-secondary overflow-hidden">
                      <div className="h-full rounded" style={{
                        width: `${totalGross > 0 ? Math.min(100, (source.value / totalGross) * 100) : 0}%`,
                        background: source.color
                      }} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Row({ label, value, onChange, step = "1", suffix }: {
  label: string; value: number; onChange: (v: number) => void; step?: string; suffix?: string;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <div className="relative">
        {!suffix && <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>}
        <Input
          type="number" step={step} min="0"
          className={`h-8 text-xs tabular-nums ${!suffix ? "pl-6" : ""}`}
          value={value}
          onChange={e => onChange(parseFloat(e.target.value) || 0)}
        />
        {suffix && <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">{suffix}</span>}
      </div>
    </div>
  );
}

function Metric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-secondary/50 rounded p-2">
      <p className="text-xs text-muted-foreground leading-tight">{label}</p>
      <p className={`tabular-nums text-sm font-bold font-mono mt-0.5 ${color}`}>{value}</p>
    </div>
  );
}

function GapRow({ label, value, color, bold }: { label: string; value: string; color: string; bold?: boolean }) {
  return (
    <div className="flex justify-between items-center">
      <span className={`text-xs ${bold ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{label}</span>
      <span className={`tabular-nums text-xs font-mono ${bold ? "text-sm font-bold" : "font-semibold"} ${color}`}>{value}</span>
    </div>
  );
}
