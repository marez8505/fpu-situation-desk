import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { fmt } from "@/lib/finance";
import { Debt, InsertDebt } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2, PlusCircle, CheckCircle2, AlertTriangle, ArrowDown } from "lucide-react";

export default function DebtSnowball() {
  const { toast } = useToast();
  const { data: debts = [] } = useQuery<Debt[]>({ queryKey: ["/api/debts"] });
  const [form, setForm] = useState<Partial<InsertDebt>>({ name: "", debtType: "credit_card", owner: "household", balance: 0, minimumPayment: 0, interestRate: 0, isMortgage: false });
  const [showForm, setShowForm] = useState(false);

  const set = (k: keyof InsertDebt, v: any) => setForm(f => ({ ...f, [k]: v }));

  const createDebt = useMutation({
    mutationFn: (data: InsertDebt) => apiRequest("POST", "/api/debts", data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/debts"] }); setShowForm(false); setForm({ name: "", debtType: "credit_card", owner: "household", balance: 0, minimumPayment: 0, interestRate: 0, isMortgage: false }); toast({ title: "Debt added" }); },
  });

  const updateDebt = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<InsertDebt> }) => apiRequest("PUT", `/api/debts/${id}`, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/debts"] }); toast({ title: "Debt updated" }); },
  });

  const deleteDebt = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/debts/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/debts"] }); toast({ title: "Debt removed" }); },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) { toast({ title: "Name required", variant: "destructive" }); return; }
    createDebt.mutate({ ...form, sortOrder: debts.length } as InsertDebt);
  };

  const activeDebts = debts.filter(d => !d.isPaidOff && !d.isMortgage).sort((a, b) => a.balance - b.balance);
  const paidDebts = debts.filter(d => d.isPaidOff);
  const mortgages = debts.filter(d => d.isMortgage && !d.isPaidOff);
  const totalDebt = activeDebts.reduce((s, d) => s + d.balance, 0);
  const totalMinimum = activeDebts.reduce((s, d) => s + d.minimumPayment, 0);

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground">Debt Snowball</h1>
          <p className="text-xs text-muted-foreground">Baby Step 2 — Pay smallest to largest, attack with intensity</p>
        </div>
        <Button size="sm" className="h-8 text-xs" onClick={() => setShowForm(!showForm)} data-testid="btn-add-debt">
          <PlusCircle size={13} className="mr-1.5" /> Add Debt
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-md p-3">
          <p className="text-xs text-muted-foreground">Total Debt (Non-Mortgage)</p>
          <p className="tabular-nums text-sm font-bold font-mono expense-text mt-0.5">{fmt(totalDebt)}</p>
        </div>
        <div className="bg-card border border-border rounded-md p-3">
          <p className="text-xs text-muted-foreground">Total Minimum Payments</p>
          <p className="tabular-nums text-sm font-bold font-mono text-yellow-400 mt-0.5">{fmt(totalMinimum)}/mo</p>
        </div>
        <div className="bg-card border border-border rounded-md p-3">
          <p className="text-xs text-muted-foreground">Debts Remaining</p>
          <p className="tabular-nums text-sm font-bold font-mono text-foreground mt-0.5">{activeDebts.length} <span className="text-muted-foreground text-xs">({paidDebts.length} paid off)</span></p>
        </div>
      </div>

      {/* Add form */}
      {showForm && (
        <Card className="bg-card border-border border-primary/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Add New Debt</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Debt Name *</Label>
                <Input className="h-8 text-xs" value={form.name || ""} onChange={e => set("name", e.target.value)} placeholder="Chase Visa, Car Loan..." data-testid="input-debt-name" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Type</Label>
                <Select value={form.debtType} onValueChange={v => set("debtType", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="credit_card">Credit Card</SelectItem>
                    <SelectItem value="student_loan">Student Loan</SelectItem>
                    <SelectItem value="car">Car Loan</SelectItem>
                    <SelectItem value="medical">Medical Debt</SelectItem>
                    <SelectItem value="personal">Personal Loan</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Owner</Label>
                <Select value={form.owner} onValueChange={v => set("owner", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="household">Household</SelectItem>
                    <SelectItem value="spouse1">Spouse 1</SelectItem>
                    <SelectItem value="spouse2">Spouse 2</SelectItem>
                    <SelectItem value="student">Student</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Current Balance</Label>
                <div className="relative"><span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                  <Input className="pl-6 h-8 text-xs tabular-nums" type="number" step="0.01" value={form.balance || ""} onChange={e => set("balance", parseFloat(e.target.value) || 0)} data-testid="input-debt-balance" /></div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Minimum Payment</Label>
                <div className="relative"><span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                  <Input className="pl-6 h-8 text-xs tabular-nums" type="number" step="0.01" value={form.minimumPayment || ""} onChange={e => set("minimumPayment", parseFloat(e.target.value) || 0)} data-testid="input-min-payment" /></div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Interest Rate (%)</Label>
                <Input className="h-8 text-xs tabular-nums" type="number" step="0.01" value={form.interestRate || ""} onChange={e => set("interestRate", parseFloat(e.target.value) || 0)} data-testid="input-interest-rate" />
              </div>
              <div className="flex items-center gap-2 col-span-2 md:col-span-1">
                <Checkbox id="isMortgage" checked={!!form.isMortgage} onCheckedChange={v => set("isMortgage", !!v)} />
                <Label htmlFor="isMortgage" className="text-xs">Mortgage (BS6)</Label>
              </div>
              <div className="flex gap-2 col-span-2 md:col-span-3">
                <Button type="submit" className="h-8 text-xs" disabled={createDebt.isPending}>Add to Snowball</Button>
                <Button type="button" variant="outline" className="h-8 text-xs" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Snowball list */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            Snowball Order
            <Badge variant="outline" className="text-xs text-primary border-primary/40">Smallest to Largest</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {activeDebts.length === 0 && (
            <div className="flex items-center gap-2 text-xs text-primary py-3">
              <CheckCircle2 size={14} /> All debts paid off! You're on Baby Step 3+. 🎉
            </div>
          )}
          {activeDebts.map((debt, i) => {
            const isTarget = i === 0;
            const totalOriginal = debt.balance + 0; // we don't track original, so use current
            return (
              <div key={debt.id} className={`rounded-md border p-3 ${isTarget ? "snowball-target" : "border-border bg-secondary/20"}`} data-testid={`debt-row-${debt.id}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold mt-0.5 ${isTarget ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"}`}>
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{debt.name}</span>
                        {isTarget && <Badge className="text-xs h-4 bg-primary/20 text-primary border-primary/40 px-1.5">TARGET</Badge>}
                        <Badge variant="outline" className="text-xs h-4 px-1 text-muted-foreground border-border capitalize">
                          {debt.debtType.replace("_", " ")}
                        </Badge>
                        <Badge variant="outline" className="text-xs h-4 px-1 text-muted-foreground border-border capitalize">
                          {debt.owner}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        <span>Min: <span className="tabular-nums font-mono text-yellow-400">{fmt(debt.minimumPayment)}/mo</span></span>
                        <span>Rate: <span className="tabular-nums font-mono">{debt.interestRate}%</span></span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className="text-right">
                      <p className="tabular-nums text-sm font-bold font-mono expense-text">{fmt(debt.balance)}</p>
                      {isTarget && <ArrowDown size={12} className="text-primary mx-auto mt-0.5" />}
                    </div>
                    <div className="flex flex-col gap-1">
                      <button
                        className="p-1 rounded text-primary hover:bg-primary/10 text-xs border border-primary/30"
                        onClick={() => updateDebt.mutate({ id: debt.id, data: { isPaidOff: true } })}
                        title="Mark paid off"
                        data-testid={`btn-paidoff-${debt.id}`}
                      >
                        ✓
                      </button>
                      <button
                        className="p-1 rounded text-muted-foreground hover:text-destructive"
                        onClick={() => deleteDebt.mutate(debt.id)}
                        data-testid={`btn-delete-debt-${debt.id}`}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Mortgages */}
      {mortgages.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Mortgage (Baby Step 6)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {mortgages.map(m => (
              <div key={m.id} className="flex justify-between items-center border border-border rounded-md p-2.5" data-testid={`mortgage-row-${m.id}`}>
                <div>
                  <p className="text-xs font-semibold text-foreground">{m.name}</p>
                  <p className="text-xs text-muted-foreground">Min: {fmt(m.minimumPayment)}/mo · Rate: {m.interestRate}%</p>
                </div>
                <div className="flex items-center gap-2">
                  <p className="tabular-nums text-sm font-bold font-mono expense-text">{fmt(m.balance)}</p>
                  <button className="p-1 rounded text-muted-foreground hover:text-destructive" onClick={() => deleteDebt.mutate(m.id)}>
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Paid off victories */}
      {paidDebts.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-primary" /> Paid Off — Victory Wall
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {paidDebts.map(d => (
              <div key={d.id} className="flex items-center gap-1.5 bg-primary/10 border border-primary/20 rounded-full px-3 py-1">
                <CheckCircle2 size={11} className="text-primary" />
                <span className="text-xs font-medium text-primary">{d.name}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
