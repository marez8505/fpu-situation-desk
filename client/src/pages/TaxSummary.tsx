import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fmt, MONTHS } from "@/lib/finance";
import { MonthlyEntry, INCOME_CATEGORIES, EXPENSE_CATEGORIES, TAX_CATEGORIES } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, FileText, Info } from "lucide-react";

const now = new Date();

export default function TaxSummary() {
  const [year, setYear] = useState(now.getFullYear());

  const { data: entries = [] } = useQuery<MonthlyEntry[]>({
    queryKey: ["/api/entries", year],
    queryFn: async () => { const r = await fetch(`/api/entries?year=${year}`); return r.json(); },
  });

  // Income by tax category
  const incomeByTaxCat = TAX_CATEGORIES.map(tc => {
    const incomeCats = INCOME_CATEGORIES.filter(c => (c as any).taxCategory === tc.key).map(c => c.key);
    const total = entries.filter(e => e.entryType === "income" && incomeCats.includes(e.category)).reduce((s,e) => s+e.amount, 0);
    const items = entries.filter(e => e.entryType === "income" && incomeCats.includes(e.category));
    return { ...tc, total, items };
  }).filter(tc => tc.total > 0);

  // Deductions by tax category
  const deductionsByTaxCat = TAX_CATEGORIES.map(tc => {
    const items = entries.filter(e => e.isTaxDeductible && e.taxCategory === tc.key && e.entryType === "expense");
    const total = items.reduce((s, e) => s + e.amount, 0);
    return { ...tc, total, items };
  }).filter(tc => tc.total > 0);

  const totalIncome = entries.filter(e => e.entryType === "income").reduce((s, e) => s + e.amount, 0);
  const totalDeductions = deductionsByTaxCat.reduce((s, d) => s + d.total, 0);

  // W-2 income
  const w2Income = entries.filter(e => {
    const cat = INCOME_CATEGORIES.find(c => c.key === e.category);
    return e.entryType === "income" && (cat as any)?.taxCategory === "w2";
  }).reduce((s, e) => s + e.amount, 0);

  // 1099 income
  const income1099 = entries.filter(e => {
    const cat = INCOME_CATEGORIES.find(c => c.key === e.category);
    return e.entryType === "income" && (cat as any)?.taxCategory === "1099";
  }).reduce((s, e) => s + e.amount, 0);

  // Schedule A itemized deductions
  const mortgageInterest = entries.filter(e => e.isTaxDeductible && e.taxCategory === "mortgage_interest").reduce((s,e) => s+e.amount, 0);
  const propertyTax = entries.filter(e => e.isTaxDeductible && e.taxCategory === "property_tax").reduce((s,e) => s+e.amount, 0);
  const charitable = entries.filter(e => e.isTaxDeductible && e.taxCategory === "charitable").reduce((s,e) => s+e.amount, 0);
  const medical = entries.filter(e => e.isTaxDeductible && e.taxCategory === "medical").reduce((s,e) => s+e.amount, 0);
  const scheduleATotal = mortgageInterest + propertyTax + charitable + medical;
  const standardDeduction2024 = 29200; // MFJ 2024 (approximate)
  const useItemized = scheduleATotal > standardDeduction2024;

  // Student loan interest
  const studentLoanInterest = entries.filter(e => e.isTaxDeductible && e.taxCategory === "student_loan").reduce((s,e) => s+e.amount, 0);

  // Retirement
  const retirement401k = entries.filter(e => e.isTaxDeductible && e.taxCategory === "retirement").reduce((s,e) => s+e.amount, 0);
  const hsa = entries.filter(e => e.isTaxDeductible && e.taxCategory === "hsa").reduce((s,e) => s+e.amount, 0);

  // Education credits
  const education = entries.filter(e => e.isTaxDeductible && e.taxCategory === "education").reduce((s,e) => s+e.amount, 0);

  // Per-month tax deductible
  const monthlyTax = MONTHS.map((label, i) => {
    const m = i + 1;
    const amount = entries.filter(e => e.month === m && e.isTaxDeductible && e.entryType === "expense").reduce((s,e) => s+e.amount, 0);
    return { label, amount };
  }).filter(m => m.amount > 0);

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground">Tax Summary</h1>
          <p className="text-xs text-muted-foreground">Tax-relevant line items from your financial data — Tax Year {year}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-yellow-500/10 border border-yellow-700/30 rounded px-2 py-1">
            <Info size={12} className="text-yellow-400" />
            <span className="text-xs text-yellow-400">Consult a CPA for filing</span>
          </div>
          <select value={year} onChange={e => setYear(Number(e.target.value))}
            className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground">
            {[now.getFullYear()-1, now.getFullYear(), now.getFullYear()+1].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Form 1040 Overview */}
      <Card className="bg-card border-border border-yellow-800/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-yellow-400 flex items-center gap-1.5">
            <FileText size={14} /> Form 1040 Overview — Tax Year {year}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <TaxMetric label="W-2 Income" value={fmt(w2Income)} form="W-2" />
            <TaxMetric label="1099 / SE Income" value={fmt(income1099)} form="1099" />
            <TaxMetric label="Total Gross Income" value={fmt(totalIncome)} form="1040 Line 9" highlight />
            <TaxMetric label="Total Deductions" value={fmt(totalDeductions)} form="Schedule A/Above Line" />
            <TaxMetric label="Mortgage Interest" value={fmt(mortgageInterest)} form="Sch A Box 8a" />
            <TaxMetric label="Property Tax" value={fmt(propertyTax)} form="Sch A Box 5b" />
            <TaxMetric label="Charitable Giving" value={fmt(charitable)} form="Sch A Box 11-12" />
            <TaxMetric label="Medical Expenses" value={fmt(medical)} form="Sch A Box 1" />
            <TaxMetric label="Student Loan Interest" value={fmt(studentLoanInterest)} form="1040 Sch 1 Line 21" />
            <TaxMetric label="Retirement Contributions" value={fmt(retirement401k)} form="W-2 / Form 8606" />
            <TaxMetric label="HSA Contributions" value={fmt(hsa)} form="Form 8889" />
            <TaxMetric label="Education Credits" value={fmt(education)} form="Form 8863" />
          </div>
        </CardContent>
      </Card>

      {/* Standard vs Itemized alert */}
      <div className={`flex items-start gap-3 p-3 rounded-md border ${useItemized ? "bg-green-500/10 border-green-800/40" : "bg-secondary border-border"}`}>
        <AlertTriangle size={15} className={useItemized ? "text-green-400 flex-shrink-0 mt-0.5" : "text-yellow-400 flex-shrink-0 mt-0.5"} />
        <div>
          <p className="text-xs font-semibold text-foreground">
            {useItemized
              ? `Itemizing recommended: ${fmt(scheduleATotal)} > Standard Deduction (${fmt(standardDeduction2024)} MFJ 2024)`
              : `Standard deduction likely better: Your Schedule A total is ${fmt(scheduleATotal)} (Standard: ${fmt(standardDeduction2024)} MFJ 2024)`}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Mortgage interest: {fmt(mortgageInterest)} | Property tax: {fmt(propertyTax)} | Charitable: {fmt(charitable)} | Medical: {fmt(medical)}
          </p>
        </div>
      </div>

      {/* Income detail */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Income by Tax Category</CardTitle>
          </CardHeader>
          <CardContent>
            {incomeByTaxCat.length === 0 ? (
              <p className="text-xs text-muted-foreground">No income entries for {year}.</p>
            ) : (
              <div className="space-y-0">
                {incomeByTaxCat.map(tc => (
                  <div key={tc.key} className="border-t border-border py-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-xs font-semibold text-foreground">{tc.label}</p>
                        <div className="mt-1 space-y-0.5">
                          {tc.items.map(e => (
                            <div key={e.id} className="flex justify-between items-center pl-2">
                              <span className="text-xs text-muted-foreground">
                                {MONTHS[e.month-1]} · {INCOME_CATEGORIES.find(c => c.key === e.category)?.label}
                                {e.description && ` · ${e.description}`}
                              </span>
                              <span className="tabular-nums text-xs font-mono income-text ml-4">{fmt(e.amount)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <span className="tabular-nums text-xs font-mono font-bold income-text flex-shrink-0 ml-4">{fmt(tc.total)}</span>
                    </div>
                  </div>
                ))}
                <div className="border-t-2 border-border py-2 flex justify-between">
                  <span className="text-xs font-bold text-foreground">Total Income</span>
                  <span className="tabular-nums text-xs font-mono font-bold income-text">{fmt(totalIncome)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Deductions by Tax Category</CardTitle>
          </CardHeader>
          <CardContent>
            {deductionsByTaxCat.length === 0 ? (
              <p className="text-xs text-muted-foreground">No tax-deductible expenses marked for {year}.</p>
            ) : (
              <div className="space-y-0">
                {deductionsByTaxCat.map(tc => (
                  <div key={tc.key} className="border-t border-border py-2">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-foreground">{tc.label}</p>
                        <div className="mt-1 space-y-0.5">
                          {tc.items.slice(0, 3).map(e => (
                            <div key={e.id} className="flex justify-between items-center pl-2">
                              <span className="text-xs text-muted-foreground">
                                {MONTHS[e.month-1]} · {EXPENSE_CATEGORIES.find(c => c.key === e.category)?.label || e.category}
                              </span>
                              <span className="tabular-nums text-xs font-mono text-yellow-400 ml-4">{fmt(e.amount)}</span>
                            </div>
                          ))}
                          {tc.items.length > 3 && (
                            <p className="text-xs text-muted-foreground pl-2">+{tc.items.length - 3} more entries</p>
                          )}
                        </div>
                      </div>
                      <span className="tabular-nums text-xs font-mono font-bold text-yellow-400 flex-shrink-0 ml-4">{fmt(tc.total)}</span>
                    </div>
                  </div>
                ))}
                <div className="border-t-2 border-border py-2 flex justify-between">
                  <span className="text-xs font-bold text-foreground">Total Deductible</span>
                  <span className="tabular-nums text-xs font-mono font-bold text-yellow-400">{fmt(totalDeductions)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Monthly tax deductible tracker */}
      {monthlyTax.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Monthly Deductibles — {year}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
              {monthlyTax.map(m => (
                <div key={m.label} className="bg-secondary/50 rounded p-2 text-center">
                  <p className="text-xs text-muted-foreground">{m.label}</p>
                  <p className="tabular-nums text-xs font-mono font-bold text-yellow-400 mt-0.5">{fmt(m.amount)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Student tax section */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground">Student Tax Items</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <TaxMetric label="Student Employment" value={fmt(
              entries.filter(e => e.owner === "student" && e.entryType === "income" && e.category === "student_employment").reduce((s,e)=>s+e.amount,0)
            )} form="W-2" />
            <TaxMetric label="Scholarships/Grants" value={fmt(
              entries.filter(e => e.owner === "student" && e.category === "scholarship").reduce((s,e)=>s+e.amount,0)
            )} form="1040 / Tax-free if used for qualified ed." />
            <TaxMetric label="Tuition Paid" value={fmt(
              entries.filter(e => e.owner === "student" && e.category === "tuition").reduce((s,e)=>s+e.amount,0)
            )} form="Form 8863 (AOTC/LLC)" />
            <TaxMetric label="Student Loan Interest" value={fmt(studentLoanInterest)} form="1040 Sch 1 Line 21 (above-the-line)" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function TaxMetric({ label, value, form, highlight }: { label: string; value: string; form: string; highlight?: boolean }) {
  return (
    <div className={`rounded-md p-2.5 ${highlight ? "bg-yellow-500/10 border border-yellow-700/30" : "bg-secondary/50"}`}>
      <p className="text-xs text-muted-foreground leading-tight">{label}</p>
      <p className={`tabular-nums text-sm font-bold font-mono mt-0.5 ${highlight ? "text-yellow-400" : "text-foreground"}`}>{value}</p>
      <Badge variant="outline" className="text-xs h-4 mt-1 px-1 text-muted-foreground border-border">{form}</Badge>
    </div>
  );
}
