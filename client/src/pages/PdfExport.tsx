import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { FileText, Download, Printer, Receipt, BookOpen, CalendarDays, BarChart3, Loader2 } from "lucide-react";
import { fmt, MONTH_LABELS, MONTHS } from "@/lib/finance";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Summary {
  month: number; year: number;
  totalIncome: number; totalExpenses: number;
  netCashFlow: number;
  byCategory: Record<string, { income: number; expense: number }>;
}
interface Entry {
  id: number; category: string; description: string;
  amount: number; entryType: "income" | "expense";
  month: number; year: number; owner: string;
}
interface Debt {
  id: number; name: string; balance: number;
  interestRate: number; minimumPayment: number; debtType: string;
}
interface Profile {
  householdName: string; primaryName: string; spouseName: string;
  currentBabyStep: number; emergencyFundGoal: number;
}

// ─── PDF Builders ─────────────────────────────────────────────────────────────

const GREEN  = [34, 197, 94]  as [number,number,number];
const RED    = [239, 68, 68]  as [number,number,number];
const DARK   = [15, 23, 42]   as [number,number,number];
const MUTED  = [100, 116, 139] as [number,number,number];
const WHITE  = [255, 255, 255] as [number,number,number];
const LIGHT  = [241, 245, 249] as [number,number,number];

function header(doc: jsPDF, title: string, subtitle: string) {
  // Dark header bar
  doc.setFillColor(...DARK);
  doc.rect(0, 0, 210, 22, "F");
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...GREEN);
  doc.text("FPU SITUATION DESK", 14, 10);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...WHITE);
  doc.text("Based on Dave Ramsey's Financial Peace University", 14, 16);
  // Title block
  doc.setFillColor(...LIGHT);
  doc.rect(0, 22, 210, 14, "F");
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(title, 14, 31);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text(subtitle, 14, 37);
  // Generated date
  doc.text(`Generated: ${new Date().toLocaleString()}`, 196, 37, { align: "right" });
}

function footer(doc: jsPDF) {
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFillColor(...DARK);
    doc.rect(0, 285, 210, 12, "F");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text("FPU Situation Desk — Confidential Household Financial Data", 14, 291);
    doc.text(`Page ${i} of ${pageCount}`, 196, 291, { align: "right" });
  }
}

// Monthly Review PDF
async function buildMonthlyPDF(
  entries: Entry[], month: number, year: number, profile: Profile | undefined
) {
  const doc = new jsPDF();
  const monthLabel = `${MONTH_LABELS[month - 1]} ${year}`;
  header(doc, `Monthly Review — ${monthLabel}`, profile?.householdName ?? "Household");

  const monthEntries = entries.filter(e => e.month === month && e.year === year);
  const income = monthEntries.filter(e => e.entryType === "income");
  const expenses = monthEntries.filter(e => e.entryType === "expense");
  const totalIncome = income.reduce((s, e) => s + e.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const net = totalIncome - totalExpenses;

  // KPI row
  let y = 48;
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...MUTED);
  [["TOTAL INCOME", fmt(totalIncome), GREEN], ["TOTAL EXPENSES", fmt(totalExpenses), RED], ["NET CASH FLOW", fmt(net), net >= 0 ? GREEN : RED]].forEach(([label, value, color], i) => {
    const x = 14 + i * 62;
    doc.setFillColor(...LIGHT);
    doc.rect(x, y, 58, 16, "F");
    doc.setTextColor(...MUTED);
    doc.setFontSize(7);
    doc.text(label as string, x + 4, y + 6);
    doc.setTextColor(...(color as [number,number,number]));
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(value as string, x + 4, y + 13);
  });

  y += 24;

  // Income table
  autoTable(doc, {
    startY: y,
    head: [["Category", "Description", "Owner", "Amount"]],
    body: income.map(e => [e.category, e.description, e.owner, fmt(e.amount)]),
    foot: [["", "", "TOTAL INCOME", fmt(totalIncome)]],
    headStyles: { fillColor: DARK, textColor: GREEN, fontSize: 8 },
    footStyles: { fillColor: LIGHT, textColor: DARK, fontStyle: "bold", fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 3: { halign: "right", font: "courier" } },
    theme: "grid",
    tableWidth: "auto",
    margin: { left: 14, right: 14 },
  });

  // Expense table
  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 8,
    head: [["Category", "Description", "Owner", "Amount"]],
    body: expenses.map(e => [e.category, e.description, e.owner, fmt(e.amount)]),
    foot: [["", "", "TOTAL EXPENSES", fmt(totalExpenses)]],
    headStyles: { fillColor: DARK, textColor: [239, 68, 68], fontSize: 8 },
    footStyles: { fillColor: LIGHT, textColor: DARK, fontStyle: "bold", fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 3: { halign: "right", font: "courier" } },
    theme: "grid",
    tableWidth: "auto",
    margin: { left: 14, right: 14 },
  });

  footer(doc);
  return doc;
}

// Year-End Review PDF
async function buildYearEndPDF(entries: Entry[], year: number, profile: Profile | undefined) {
  const doc = new jsPDF();
  header(doc, `Year-End Financial Review — ${year}`, profile?.householdName ?? "Household");

  const yearEntries = entries.filter(e => e.year === year);
  const totalIncome = yearEntries.filter(e => e.entryType === "income").reduce((s, e) => s + e.amount, 0);
  const totalExpenses = yearEntries.filter(e => e.entryType === "expense").reduce((s, e) => s + e.amount, 0);
  const net = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (net / totalIncome) * 100 : 0;

  let y = 48;
  // KPI row
  [
    ["ANNUAL INCOME", fmt(totalIncome), GREEN],
    ["ANNUAL EXPENSES", fmt(totalExpenses), RED],
    ["NET SAVINGS", fmt(net), net >= 0 ? GREEN : RED],
    ["SAVINGS RATE", `${savingsRate.toFixed(1)}%`, savingsRate >= 15 ? GREEN : MUTED],
  ].forEach(([label, value, color], i) => {
    const x = 14 + i * 46;
    doc.setFillColor(...LIGHT);
    doc.rect(x, y, 42, 16, "F");
    doc.setTextColor(...MUTED);
    doc.setFontSize(6);
    doc.setFont("helvetica", "normal");
    doc.text(label as string, x + 2, y + 5);
    doc.setTextColor(...(color as [number,number,number]));
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(value as string, x + 2, y + 12);
  });
  y += 24;

  // Monthly summary table
  const monthlyRows = MONTHS.map(m => {
    const mEntries = yearEntries.filter(e => e.month === m);
    const inc = mEntries.filter(e => e.entryType === "income").reduce((s, e) => s + e.amount, 0);
    const exp = mEntries.filter(e => e.entryType === "expense").reduce((s, e) => s + e.amount, 0);
    return [MONTH_LABELS[m - 1], fmt(inc), fmt(exp), fmt(inc - exp)];
  }).filter(r => r[1] !== "$0.00" || r[2] !== "$0.00");

  autoTable(doc, {
    startY: y,
    head: [["Month", "Income", "Expenses", "Net Cash Flow"]],
    body: monthlyRows,
    foot: [["ANNUAL TOTAL", fmt(totalIncome), fmt(totalExpenses), fmt(net)]],
    headStyles: { fillColor: DARK, textColor: GREEN, fontSize: 8 },
    footStyles: { fillColor: DARK, textColor: WHITE, fontStyle: "bold", fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 1: { halign: "right", font: "courier" }, 2: { halign: "right", font: "courier" }, 3: { halign: "right", font: "courier" } },
    theme: "striped",
    margin: { left: 14, right: 14 },
  });

  // Category breakdown
  const catMap: Record<string, { income: number; expense: number }> = {};
  yearEntries.forEach(e => {
    if (!catMap[e.category]) catMap[e.category] = { income: 0, expense: 0 };
    catMap[e.category][e.entryType] += e.amount;
  });
  const catRows = Object.entries(catMap)
    .map(([cat, v]) => [cat, fmt(v.income), fmt(v.expense), fmt(v.income - v.expense)])
    .sort((a, b) => a[0] < b[0] ? -1 : 1);

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 8,
    head: [["Category", "Income", "Expenses", "Net"]],
    body: catRows,
    headStyles: { fillColor: DARK, textColor: WHITE, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 1: { halign: "right", font: "courier" }, 2: { halign: "right", font: "courier" }, 3: { halign: "right", font: "courier" } },
    theme: "grid",
    margin: { left: 14, right: 14 },
  });

  footer(doc);
  return doc;
}

// Tax Summary PDF
async function buildTaxPDF(entries: Entry[], year: number, profile: Profile | undefined) {
  const doc = new jsPDF();
  header(doc, `Tax Summary — ${year}`, `${profile?.householdName ?? "Household"} — Not tax advice. Consult a CPA.`);

  const TAX_INCOME_CATS = ["W-2 Wages / Salary", "Self-Employment / 1099", "Interest Income", "Dividend Income", "Retirement Distribution", "Social Security", "Rental Income", "Alimony Received", "Other Taxable Income"];
  const TAX_DED_CATS = ["Mortgage Interest", "Property Taxes", "Charitable Contributions (Cash)", "Charitable Contributions (Non-Cash)", "Medical & Dental (Out-of-Pocket)", "Student Loan Interest", "HSA Contributions", "IRA Contributions", "529 Contributions", "Business Expenses (Sch C)", "Childcare / Dependent Care", "Education Credits (AOC/LLC)"];

  const yearEntries = entries.filter(e => e.year === year);

  const incomeRows = TAX_INCOME_CATS.map(cat => {
    const total = yearEntries.filter(e => e.category === cat && e.entryType === "income").reduce((s, e) => s + e.amount, 0);
    return [cat, total > 0 ? fmt(total) : "—"];
  }).filter(r => r[1] !== "—");

  const dedRows = TAX_DED_CATS.map(cat => {
    const total = yearEntries.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0);
    return [cat, total > 0 ? fmt(total) : "—"];
  }).filter(r => r[1] !== "—");

  const totalIncome = incomeRows.reduce((s, r) => s + parseFloat(r[1].replace(/[$,]/g, "")), 0);
  const totalDed = dedRows.reduce((s, r) => s + parseFloat(r[1].replace(/[$,]/g, "")), 0);

  const STANDARD_2024 = 29200;
  const useItemized = totalDed > STANDARD_2024;

  let y = 48;
  // Recommendation banner
  doc.setFillColor(...(useItemized ? GREEN : LIGHT));
  doc.rect(14, y, 182, 10, "F");
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...(useItemized ? WHITE : DARK));
  doc.text(
    useItemized
      ? `✓ Itemizing deductions recommended — ${fmt(totalDed)} exceeds $${STANDARD_2024.toLocaleString()} standard deduction`
      : `→ Standard deduction recommended — $${STANDARD_2024.toLocaleString()} (itemized total: ${fmt(totalDed)})`,
    18, y + 7
  );
  y += 18;

  autoTable(doc, {
    startY: y,
    head: [["Taxable Income Source", "Amount"]],
    body: incomeRows.length ? incomeRows : [["No tax income entries found", "—"]],
    foot: [["TOTAL GROSS INCOME", fmt(totalIncome)]],
    headStyles: { fillColor: DARK, textColor: GREEN, fontSize: 8 },
    footStyles: { fillColor: DARK, textColor: WHITE, fontStyle: "bold", fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 1: { halign: "right", font: "courier" } },
    theme: "grid",
    margin: { left: 14, right: 14 },
  });

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 8,
    head: [["Deduction / Credit Category", "Amount"]],
    body: dedRows.length ? dedRows : [["No deduction entries found", "—"]],
    foot: [["TOTAL DEDUCTIONS", fmt(totalDed)]],
    headStyles: { fillColor: DARK, textColor: [239, 68, 68], fontSize: 8 },
    footStyles: { fillColor: DARK, textColor: WHITE, fontStyle: "bold", fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 1: { halign: "right", font: "courier" } },
    theme: "grid",
    margin: { left: 14, right: 14 },
  });

  // Form references
  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 8,
    head: [["IRS Form / Schedule", "When to File"]],
    body: [
      ["Form 1040", "Primary return — all filers"],
      ["Schedule A", "Itemized deductions (mortgage interest, property taxes, charitable)"],
      ["Schedule C", "Self-employment / 1099 income and expenses"],
      ["Schedule E", "Rental income and expenses"],
      ["Form 8863", "American Opportunity / Lifetime Learning Credits (college)"],
      ["Form 2441", "Childcare / Dependent Care Credit"],
      ["Form 8889", "HSA contributions and distributions"],
      ["Form 5498", "IRA / Roth contributions (sent by custodian)"],
    ],
    headStyles: { fillColor: DARK, textColor: WHITE, fontSize: 8 },
    bodyStyles: { fontSize: 7 },
    theme: "striped",
    margin: { left: 14, right: 14 },
  });

  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text("DISCLAIMER: This summary is for reference only. It is not tax advice. Consult a licensed CPA or enrolled agent before filing.", 14, (doc as any).lastAutoTable.finalY + 8);

  footer(doc);
  return doc;
}

// ─── Report definitions ────────────────────────────────────────────────────────

const currentYear = new Date().getFullYear();
const currentMonth = new Date().getMonth() + 1;

const REPORTS = [
  {
    id: "monthly",
    icon: CalendarDays,
    title: "Monthly Review",
    description: "Income, expenses, and net cash flow for a selected month. All line items and category totals.",
    badge: "1 Month",
    color: "text-blue-400",
  },
  {
    id: "year-end",
    icon: BookOpen,
    title: "Year-End Report",
    description: "Full-year income and expense summary, month-by-month table, and category breakdown.",
    badge: "Annual",
    color: "text-primary",
  },
  {
    id: "tax",
    icon: Receipt,
    title: "Tax Summary",
    description: "Taxable income sources, deductions, standard vs. itemized recommendation, and IRS form references.",
    badge: "Tax Prep",
    color: "text-yellow-400",
  },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function PdfExport() {
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [generating, setGenerating] = useState<string | null>(null);
  const [lastExported, setLastExported] = useState<Record<string, string>>({});

  const { data: entries = [] } = useQuery<Entry[]>({ queryKey: ["/api/entries"] });
  const { data: profile } = useQuery<Profile>({ queryKey: ["/api/profile"] });
  const { data: debts = [] } = useQuery<Debt[]>({ queryKey: ["/api/debts"] });

  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - i);

  async function generate(reportId: string) {
    setGenerating(reportId);
    try {
      let doc: jsPDF;
      let filename: string;
      const hh = profile?.householdName?.replace(/\s+/g, "_") ?? "FPU";

      if (reportId === "monthly") {
        doc = await buildMonthlyPDF(entries, selectedMonth, selectedYear, profile);
        filename = `${hh}_Monthly_${MONTH_LABELS[selectedMonth - 1]}_${selectedYear}.pdf`;
      } else if (reportId === "year-end") {
        doc = await buildYearEndPDF(entries, selectedYear, profile);
        filename = `${hh}_YearEnd_${selectedYear}.pdf`;
      } else {
        doc = await buildTaxPDF(entries, selectedYear, profile);
        filename = `${hh}_Tax_${selectedYear}.pdf`;
      }

      doc.save(filename);
      setLastExported(prev => ({ ...prev, [reportId]: new Date().toLocaleTimeString() }));
    } finally {
      setGenerating(null);
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-6" data-testid="pdf-export">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-foreground">PDF Export</h1>
        <p className="text-sm text-muted-foreground">
          Generate print-ready reports from your financial data. PDFs download directly to your device.
        </p>
      </div>

      {/* Period selectors */}
      <Card className="bg-card border-border">
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap items-end gap-6">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Report Year</Label>
              <Select value={String(selectedYear)} onValueChange={v => setSelectedYear(Number(v))}>
                <SelectTrigger className="w-32 h-8 text-sm" data-testid="select-year">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {yearOptions.map(y => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Monthly Report Month</Label>
              <Select value={String(selectedMonth)} onValueChange={v => setSelectedMonth(Number(v))}>
                <SelectTrigger className="w-40 h-8 text-sm" data-testid="select-month">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTH_LABELS.map((label, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground pb-1">
              Year-End and Tax reports use the selected year. Monthly uses both.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Report cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {REPORTS.map(r => {
          const Icon = r.icon;
          const isGenerating = generating === r.id;
          const exported = lastExported[r.id];
          return (
            <Card
              key={r.id}
              className="bg-card border-border flex flex-col"
              data-testid={`report-card-${r.id}`}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-10 h-10 rounded-lg bg-background flex items-center justify-center">
                    <Icon size={20} className={r.color} />
                  </div>
                  <Badge variant="outline" className="text-xs border-border text-muted-foreground">
                    {r.badge}
                  </Badge>
                </div>
                <CardTitle className="text-base font-bold text-foreground">{r.title}</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between gap-4">
                <p className="text-sm text-muted-foreground leading-relaxed">{r.description}</p>
                <div className="space-y-2">
                  {exported && (
                    <p className="text-xs income-text">Last exported: {exported}</p>
                  )}
                  <Button
                    className="w-full h-9 text-sm font-medium"
                    disabled={isGenerating}
                    onClick={() => generate(r.id)}
                    data-testid={`btn-export-${r.id}`}
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 size={14} className="mr-2 animate-spin" />
                        Generating…
                      </>
                    ) : (
                      <>
                        <Download size={14} className="mr-2" />
                        Download PDF
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Tips */}
      <Card className="bg-card border-border">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start gap-2 mb-3">
            <Printer size={14} className="text-muted-foreground flex-shrink-0 mt-0.5" />
            <h3 className="text-sm font-semibold text-foreground">Print Tips</h3>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>• Reports use letter-size (8.5 × 11) format, optimized for printing and sharing.</li>
            <li>• For best results, print in landscape orientation if tables overflow.</li>
            <li>• The Tax Summary is a reference tool only — not tax advice. Share with your CPA or enrolled agent.</li>
            <li>• PDFs are generated entirely in your browser — your data never leaves your device.</li>
            <li>• Add more transactions in <strong>Data Entry</strong> to make your reports more complete before exporting.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
