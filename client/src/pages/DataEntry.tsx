import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { fmt, MONTHS } from "@/lib/finance";
import { format, parseISO } from "date-fns";
import {
  INCOME_CATEGORIES, EXPENSE_CATEGORIES, EXPENSE_GROUPS, MonthlyEntry, InsertMonthlyEntry
} from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2, PlusCircle, Edit2, RefreshCw, Calendar, AlertCircle } from "lucide-react";

const now = new Date();
const todayStr = format(now, "yyyy-MM-dd");

const RECURRING_OPTIONS = [
  { value: "weekly",    label: "Weekly" },
  { value: "biweekly",  label: "Every 2 Weeks (Biweekly)" },
  { value: "monthly",   label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "annual",    label: "Annually" },
];

export default function DataEntry() {
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [tab, setTab] = useState<"income" | "expense">("expense");
  const [editingId, setEditingId] = useState<number | null>(null);
  const { toast } = useToast();

  const { data: entries = [], isLoading } = useQuery<MonthlyEntry[]>({
    queryKey: ["/api/entries", year, month],
    queryFn: async () => {
      const res = await fetch(`/api/entries?year=${year}&month=${month}`);
      return res.json();
    },
  });

  const deleteEntry = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/entries/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
      toast({ title: "Entry deleted" });
    },
  });

  const deleteRecurring = useMutation({
    mutationFn: (groupId: string) => apiRequest("DELETE", `/api/entries/recurring/${groupId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
      toast({ title: "Recurring series deleted" });
    },
  });

  const incomeEntries = entries.filter(e => e.entryType === "income");
  const expenseEntries = entries.filter(e => e.entryType === "expense");
  const totalIncome = incomeEntries.reduce((s, e) => s + e.amount, 0);
  const totalExpenses = expenseEntries.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="p-6 space-y-4" data-testid="data-entry">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground">Data Entry</h1>
          <p className="text-xs text-muted-foreground">Log income and expenses — use the date picker to post to any month</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={month} onChange={e => setMonth(Number(e.target.value))}
            className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground" data-testid="entry-month">
            {MONTHS.map((m, i) => <option key={m} value={i+1}>{m}</option>)}
          </select>
          <select value={year} onChange={e => setYear(Number(e.target.value))}
            className="bg-secondary border border-border rounded px-2 py-1 text-xs text-foreground" data-testid="entry-year">
            {[now.getFullYear()-2, now.getFullYear()-1, now.getFullYear(), now.getFullYear()+1].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick totals */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-md p-3">
          <p className="text-xs text-muted-foreground">Total Income</p>
          <p className="tabular-nums text-sm font-bold font-mono income-text">{fmt(totalIncome)}</p>
        </div>
        <div className="bg-card border border-border rounded-md p-3">
          <p className="text-xs text-muted-foreground">Total Expenses</p>
          <p className="tabular-nums text-sm font-bold font-mono expense-text">{fmt(totalExpenses)}</p>
        </div>
        <div className={`bg-card border rounded-md p-3 ${totalIncome - totalExpenses >= 0 ? "border-green-800" : "border-red-800"}`}>
          <p className="text-xs text-muted-foreground">Net</p>
          <p className={`tabular-nums text-sm font-bold font-mono ${totalIncome - totalExpenses >= 0 ? "income-text" : "expense-text"}`}>
            {fmt(totalIncome - totalExpenses, { signed: true })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Form */}
        <EntryForm
          year={year} month={month} tab={tab} setTab={setTab}
          editingId={editingId}
          editingEntry={entries.find(e => e.id === editingId)}
          onClose={() => setEditingId(null)}
          onMonthChange={(y, m) => { setYear(y); setMonth(m); }}
        />

        {/* Entry List */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">
              Entries — {MONTHS[month-1]} {year}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="expense" onValueChange={v => setTab(v as any)}>
              <TabsList className="mb-3 h-7">
                <TabsTrigger value="expense" className="text-xs h-6">Expenses ({expenseEntries.length})</TabsTrigger>
                <TabsTrigger value="income" className="text-xs h-6">Income ({incomeEntries.length})</TabsTrigger>
              </TabsList>
              <TabsContent value="expense">
                <EntryList
                  entries={expenseEntries}
                  onDelete={id => deleteEntry.mutate(id)}
                  onDeleteSeries={groupId => deleteRecurring.mutate(groupId)}
                  onEdit={setEditingId}
                />
              </TabsContent>
              <TabsContent value="income">
                <EntryList
                  entries={incomeEntries}
                  onDelete={id => deleteEntry.mutate(id)}
                  onDeleteSeries={groupId => deleteRecurring.mutate(groupId)}
                  onEdit={setEditingId}
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function EntryForm({ year, month, tab, setTab, editingId, editingEntry, onClose, onMonthChange }: {
  year: number; month: number; tab: "income" | "expense"; setTab: (t: "income"|"expense") => void;
  editingId: number | null; editingEntry?: MonthlyEntry; onClose: () => void;
  onMonthChange: (y: number, m: number) => void;
}) {
  const { toast } = useToast();

  const blankForm = (): Partial<InsertMonthlyEntry> => ({
    year, month,
    transactionDate: todayStr,
    entryType: tab,
    owner: "household",
    category: "",
    amount: 0,
    description: "",
    isTaxDeductible: false,
    taxCategory: "",
    isEnvelope: false,
    envelopeName: "",
    notes: "",
    isRecurring: false,
    recurringFrequency: "monthly",
    recurringEndDate: "",
  });

  const [form, setForm] = useState<Partial<InsertMonthlyEntry>>(blankForm());
  const set = (k: keyof InsertMonthlyEntry, v: any) => setForm(f => ({ ...f, [k]: v }));

  // When transaction date changes, auto-update year/month on the form AND the list view
  const handleDateChange = (dateStr: string) => {
    set("transactionDate", dateStr);
    if (dateStr) {
      const d = new Date(dateStr + "T12:00:00"); // noon prevents timezone shift
      const newYear = d.getFullYear();
      const newMonth = d.getMonth() + 1;
      set("year", newYear);
      set("month", newMonth);
      onMonthChange(newYear, newMonth);
    }
  };

  const createMutation = useMutation({
    mutationFn: (data: InsertMonthlyEntry) => apiRequest("POST", "/api/entries", data),
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
      const count = Array.isArray(result) ? result.length : 1;
      toast({
        title: count > 1 ? `${count} recurring entries created` : "Entry saved",
        description: count > 1
          ? `Entries posted across ${count} occurrences.`
          : `${form.entryType === "income" ? "Income" : "Expense"} posted to ${MONTHS[(form.month||month)-1]} ${form.year||year}.`
      });
      setForm(blankForm());
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: Partial<InsertMonthlyEntry>) => apiRequest("PUT", `/api/entries/${editingId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
      toast({ title: "Entry updated" });
      onClose();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.category || !form.amount) {
      toast({ title: "Required fields missing", description: "Category and Amount are required.", variant: "destructive" });
      return;
    }
    const data = {
      ...form,
      amount: Number(form.amount),
    } as InsertMonthlyEntry;
    if (editingId) updateMutation.mutate(data);
    else createMutation.mutate(data);
  };

  const entryType = form.entryType || tab;
  const selectedExpenseCat = EXPENSE_CATEGORIES.find(c => c.key === form.category);

  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-foreground">
          {editingId ? "Edit Entry" : "New Entry"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Type toggle */}
          <div className="flex gap-2">
            <button type="button" onClick={() => { set("entryType","expense"); setTab("expense"); }}
              className={`flex-1 py-1.5 rounded text-xs font-semibold border transition-all ${
                entryType === "expense" ? "bg-red-500/15 border-red-500/50 text-red-400" : "border-border text-muted-foreground"
              }`} data-testid="btn-type-expense">Expense</button>
            <button type="button" onClick={() => { set("entryType","income"); setTab("income"); }}
              className={`flex-1 py-1.5 rounded text-xs font-semibold border transition-all ${
                entryType === "income" ? "bg-green-500/15 border-green-500/50 text-green-400" : "border-border text-muted-foreground"
              }`} data-testid="btn-type-income">Income</button>
          </div>

          {/* ── TRANSACTION DATE ── */}
          <div className="space-y-1">
            <Label className="text-xs flex items-center gap-1.5">
              <Calendar size={11} className="text-primary" />
              Transaction Date
              <span className="text-muted-foreground">(auto-posts to the correct month)</span>
            </Label>
            <Input
              type="date"
              className="h-8 text-xs tabular-nums"
              value={form.transactionDate || todayStr}
              onChange={e => handleDateChange(e.target.value)}
              data-testid="input-date"
            />
            {form.transactionDate && form.month && form.year && (
              <p className="text-xs text-primary">
                → Will post to <span className="font-semibold">{MONTHS[(form.month)-1]} {form.year}</span>
              </p>
            )}
          </div>

          {/* Owner */}
          <div className="space-y-1">
            <Label className="text-xs">Who</Label>
            <Select value={form.owner} onValueChange={v => set("owner", v)}>
              <SelectTrigger className="h-8 text-xs" data-testid="select-owner">
                <SelectValue placeholder="Owner" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="household">Household (Both)</SelectItem>
                <SelectItem value="spouse1">Spouse 1</SelectItem>
                <SelectItem value="spouse2">Spouse 2</SelectItem>
                <SelectItem value="student">Student</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Category */}
          <div className="space-y-1">
            <Label className="text-xs">Category *</Label>
            {entryType === "expense" ? (
              <Select value={form.category} onValueChange={v => {
                const cat = EXPENSE_CATEGORIES.find(c => c.key === v);
                set("category", v);
                if (cat) {
                  set("isTaxDeductible", (cat as any).taxDeductible || false);
                  set("taxCategory", (cat as any).taxCategory || "");
                }
              }}>
                <SelectTrigger className="h-8 text-xs" data-testid="select-category">
                  <SelectValue placeholder="Select category..." />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {EXPENSE_GROUPS.map(group => {
                    const items = EXPENSE_CATEGORIES.filter(c => (c as any).group === group);
                    if (items.length === 0) return null;
                    return (
                      <div key={group}>
                        <div className="px-2 py-1 text-xs text-muted-foreground font-semibold uppercase tracking-wide border-t border-border mt-1">{group}</div>
                        {items.map(c => <SelectItem key={c.key} value={c.key} className="text-xs pl-4">{c.label}</SelectItem>)}
                      </div>
                    );
                  })}
                </SelectContent>
              </Select>
            ) : (
              <Select value={form.category} onValueChange={v => set("category", v)}>
                <SelectTrigger className="h-8 text-xs" data-testid="select-income-category">
                  <SelectValue placeholder="Select category..." />
                </SelectTrigger>
                <SelectContent>
                  {INCOME_CATEGORIES.map(c => (
                    <SelectItem key={c.key} value={c.key} className="text-xs">{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Amount */}
          <div className="space-y-1">
            <Label className="text-xs">Amount *</Label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
              <Input type="number" step="0.01" min="0"
                className="pl-6 h-8 text-xs tabular-nums"
                value={form.amount || ""}
                onChange={e => set("amount", parseFloat(e.target.value) || 0)}
                placeholder="0.00" data-testid="input-amount" />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <Label className="text-xs">Description</Label>
            <Input className="h-8 text-xs" value={form.description || ""}
              onChange={e => set("description", e.target.value)}
              placeholder="e.g. January paycheck, Walmart grocery run..."
              data-testid="input-description" />
          </div>

          {/* ── RECURRING ── */}
          <div className="space-y-2 p-2.5 rounded-md border border-border bg-secondary/30">
            <div className="flex items-center gap-2">
              <Checkbox id="isRecurring" checked={!!form.isRecurring}
                onCheckedChange={v => set("isRecurring", !!v)}
                data-testid="check-recurring" />
              <Label htmlFor="isRecurring" className="text-xs cursor-pointer flex items-center gap-1.5">
                <RefreshCw size={11} className="text-primary" />
                Recurring Transaction
              </Label>
            </div>

            {form.isRecurring && (
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Frequency</Label>
                    <Select value={form.recurringFrequency || "monthly"} onValueChange={v => set("recurringFrequency", v)}>
                      <SelectTrigger className="h-8 text-xs" data-testid="select-frequency">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RECURRING_OPTIONS.map(o => (
                          <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">End Date <span className="text-muted-foreground">(optional)</span></Label>
                    <Input type="date" className="h-8 text-xs"
                      value={form.recurringEndDate || ""}
                      onChange={e => set("recurringEndDate", e.target.value)}
                      data-testid="input-end-date" />
                  </div>
                </div>
                <div className="flex items-start gap-1.5 text-xs text-muted-foreground bg-primary/5 border border-primary/20 rounded p-2">
                  <AlertCircle size={11} className="text-primary mt-0.5 flex-shrink-0" />
                  <span>
                    This will automatically create one entry per occurrence from the transaction date
                    {form.recurringEndDate ? ` through ${format(new Date(form.recurringEndDate + "T12:00:00"), "MMM d, yyyy")}` : " for 2 years"}.
                    You can delete the whole series at once from the entry list.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Tax deductible */}
          {entryType === "expense" && (
            <div className="flex items-center gap-2">
              <Checkbox id="taxDeductible" checked={!!form.isTaxDeductible}
                onCheckedChange={v => set("isTaxDeductible", !!v)}
                data-testid="check-tax-deductible" />
              <Label htmlFor="taxDeductible" className="text-xs cursor-pointer">Tax Deductible</Label>
              {form.isTaxDeductible && selectedExpenseCat && (
                <Badge variant="outline" className="text-xs text-primary border-primary/40">
                  {(selectedExpenseCat as any).taxCategory}
                </Badge>
              )}
            </div>
          )}

          {/* Envelope */}
          <div className="flex items-center gap-2">
            <Checkbox id="envelope" checked={!!form.isEnvelope} onCheckedChange={v => set("isEnvelope", !!v)} data-testid="check-envelope"/>
            <Label htmlFor="envelope" className="text-xs cursor-pointer">Track as Envelope</Label>
          </div>
          {form.isEnvelope && (
            <Input className="h-8 text-xs" value={form.envelopeName || ""}
              onChange={e => set("envelopeName", e.target.value)}
              placeholder="Envelope name (e.g. Groceries, Gas)" data-testid="input-envelope"/>
          )}

          {/* Notes */}
          <div className="space-y-1">
            <Label className="text-xs">Notes</Label>
            <Input className="h-8 text-xs" value={form.notes || ""}
              onChange={e => set("notes", e.target.value)}
              placeholder="Optional notes" data-testid="input-notes"/>
          </div>

          <div className="flex gap-2 pt-1">
            <Button type="submit" className="flex-1 h-8 text-xs" data-testid="btn-submit-entry"
              disabled={createMutation.isPending || updateMutation.isPending}>
              <PlusCircle size={14} className="mr-1.5" />
              {editingId ? "Update Entry" : form.isRecurring ? "Save Recurring Series" : "Save Entry"}
            </Button>
            {editingId && (
              <Button type="button" variant="outline" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function EntryList({ entries, onDelete, onDeleteSeries, onEdit }: {
  entries: MonthlyEntry[];
  onDelete: (id: number) => void;
  onDeleteSeries: (groupId: string) => void;
  onEdit: (id: number) => void;
}) {
  if (entries.length === 0) {
    return <p className="text-xs text-muted-foreground py-4 text-center">No entries yet. Add one using the form.</p>;
  }

  return (
    <div className="space-y-1 max-h-96 overflow-y-auto">
      {entries.sort((a, b) => {
        // Sort by transaction date desc, fall back to id desc
        const da = a.transactionDate || "";
        const db_ = b.transactionDate || "";
        if (da && db_) return db_.localeCompare(da);
        return b.id - a.id;
      }).map(e => {
        const catLabel = e.entryType === "income"
          ? INCOME_CATEGORIES.find(c => c.key === e.category)?.label
          : EXPENSE_CATEGORIES.find(c => c.key === e.category)?.label;

        const displayDate = e.transactionDate
          ? format(parseISO(e.transactionDate), "MMM d")
          : null;

        return (
          <div key={e.id} className="flex items-center gap-2 p-2 rounded-md bg-secondary/30 hover:bg-secondary/50 group" data-testid={`entry-row-${e.id}`}>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                {displayDate && (
                  <span className="text-xs tabular-nums text-muted-foreground font-mono bg-secondary rounded px-1">{displayDate}</span>
                )}
                <span className="text-xs font-medium text-foreground truncate">{catLabel || e.category}</span>
                {e.isRecurring && (
                  <Badge variant="outline" className="text-xs h-3.5 px-1 text-primary border-primary/40 flex items-center gap-0.5">
                    <RefreshCw size={8} /> Recurring
                  </Badge>
                )}
                {e.isTaxDeductible && <Badge variant="outline" className="text-xs h-3.5 px-1 text-yellow-400 border-yellow-600">Tax</Badge>}
                {e.isEnvelope && <Badge variant="outline" className="text-xs h-3.5 px-1 text-blue-400 border-blue-600">Env</Badge>}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-xs text-muted-foreground capitalize">{e.owner}</span>
                {e.description && <span className="text-xs text-muted-foreground truncate">· {e.description}</span>}
              </div>
            </div>
            <span className={`tabular-nums text-xs font-mono font-semibold flex-shrink-0 ${e.entryType === "income" ? "income-text" : "expense-text"}`}>
              {e.entryType === "income" ? "+" : "-"}{fmt(e.amount)}
            </span>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button className="p-1 rounded text-muted-foreground hover:text-foreground" onClick={() => onEdit(e.id)} title="Edit" data-testid={`btn-edit-${e.id}`}>
                <Edit2 size={11} />
              </button>
              <button className="p-1 rounded text-muted-foreground hover:text-destructive" onClick={() => onDelete(e.id)} title="Delete this entry" data-testid={`btn-delete-${e.id}`}>
                <Trash2 size={11} />
              </button>
              {e.isRecurring && e.recurringGroupId && (
                <button
                  className="p-1 rounded text-muted-foreground hover:text-destructive"
                  title="Delete entire recurring series"
                  onClick={() => {
                    if (confirm("Delete ALL entries in this recurring series?")) {
                      onDeleteSeries(e.recurringGroupId);
                    }
                  }}
                  data-testid={`btn-delete-series-${e.id}`}
                >
                  <RefreshCw size={11} />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
