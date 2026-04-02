import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { fmt } from "@/lib/finance";
import { CashAccount, Asset, Debt, InsertCashAccount, InsertAsset } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2, PlusCircle } from "lucide-react";
import { format } from "date-fns";

export default function NetWorth() {
  const { toast } = useToast();
  const { data: accounts = [] } = useQuery<CashAccount[]>({ queryKey: ["/api/cash-accounts"] });
  const { data: assets = [] } = useQuery<Asset[]>({ queryKey: ["/api/assets"] });
  const { data: debts = [] } = useQuery<Debt[]>({ queryKey: ["/api/debts"] });

  const [showCashForm, setShowCashForm] = useState(false);
  const [showAssetForm, setShowAssetForm] = useState(false);
  const [cashForm, setCashForm] = useState<Partial<InsertCashAccount>>({ name: "", accountType: "checking", owner: "household", balance: 0, lastUpdated: format(new Date(), "yyyy-MM-dd") });
  const [assetForm, setAssetForm] = useState<Partial<InsertAsset>>({ name: "", assetType: "real_estate", owner: "household", value: 0, loanBalance: 0, lastUpdated: format(new Date(), "yyyy-MM-dd") });

  const setC = (k: keyof InsertCashAccount, v: any) => setCashForm(f => ({ ...f, [k]: v }));
  const setA = (k: keyof InsertAsset, v: any) => setAssetForm(f => ({ ...f, [k]: v }));

  const createAccount = useMutation({
    mutationFn: (data: InsertCashAccount) => apiRequest("POST", "/api/cash-accounts", data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/cash-accounts"] }); queryClient.invalidateQueries({ queryKey: ["/api/summary"] }); setShowCashForm(false); toast({ title: "Account added" }); },
  });
  const deleteAccount = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/cash-accounts/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/cash-accounts"] }); queryClient.invalidateQueries({ queryKey: ["/api/summary"] }); },
  });
  const createAsset = useMutation({
    mutationFn: (data: InsertAsset) => apiRequest("POST", "/api/assets", data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/assets"] }); queryClient.invalidateQueries({ queryKey: ["/api/summary"] }); setShowAssetForm(false); toast({ title: "Asset added" }); },
  });
  const deleteAsset = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/assets/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/assets"] }); queryClient.invalidateQueries({ queryKey: ["/api/summary"] }); },
  });

  const totalCash = accounts.reduce((s, a) => s + a.balance, 0);
  const totalAssets = assets.reduce((s, a) => s + a.value, 0);
  const totalDebt = debts.filter(d => !d.isPaidOff).reduce((s, d) => s + d.balance, 0);
  const netWorth = totalCash + totalAssets - totalDebt;

  const ownerLabels: Record<string, string> = { household: "Household", spouse1: "Spouse 1", spouse2: "Spouse 2", student: "Student" };

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-lg font-bold text-foreground">Net Worth</h1>
        <p className="text-xs text-muted-foreground">Assets, cash, and liabilities — your complete balance sheet</p>
      </div>

      {/* Net worth summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-card border border-l-2 border-green-600 rounded-md p-3">
          <p className="text-xs text-muted-foreground">Cash & Accounts</p>
          <p className="tabular-nums text-sm font-bold font-mono income-text">{fmt(totalCash)}</p>
        </div>
        <div className="bg-card border border-l-2 border-blue-600 rounded-md p-3">
          <p className="text-xs text-muted-foreground">Total Assets</p>
          <p className="tabular-nums text-sm font-bold font-mono text-blue-400">{fmt(totalAssets)}</p>
        </div>
        <div className="bg-card border border-l-2 border-red-600 rounded-md p-3">
          <p className="text-xs text-muted-foreground">Total Liabilities</p>
          <p className="tabular-nums text-sm font-bold font-mono expense-text">{fmt(totalDebt)}</p>
        </div>
        <div className={`bg-card border border-l-2 ${netWorth >= 0 ? "border-green-600" : "border-red-600"} rounded-md p-3`}>
          <p className="text-xs text-muted-foreground">NET WORTH</p>
          <p className={`tabular-nums text-base font-bold font-mono ${netWorth >= 0 ? "income-text" : "expense-text"}`}>{fmt(netWorth)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Cash Accounts */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center justify-between">
              Cash & Accounts
              <Button size="sm" variant="outline" className="h-6 text-xs px-2" onClick={() => setShowCashForm(!showCashForm)} data-testid="btn-add-account">
                <PlusCircle size={11} className="mr-1" /> Add
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {showCashForm && (
              <form onSubmit={e => { e.preventDefault(); createAccount.mutate(cashForm as InsertCashAccount); }} className="space-y-2 p-2 bg-secondary/50 rounded-md mb-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Account Name</Label>
                    <Input className="h-7 text-xs" value={cashForm.name || ""} onChange={e => setC("name", e.target.value)} placeholder="Checking, Emergency Fund..." data-testid="input-account-name" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Type</Label>
                    <Select value={cashForm.accountType} onValueChange={v => setC("accountType", v)}>
                      <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="checking">Checking</SelectItem>
                        <SelectItem value="savings">Savings</SelectItem>
                        <SelectItem value="money_market">Money Market</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="emergency_fund">Emergency Fund</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Owner</Label>
                    <Select value={cashForm.owner} onValueChange={v => setC("owner", v)}>
                      <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="household">Household</SelectItem>
                        <SelectItem value="spouse1">Spouse 1</SelectItem>
                        <SelectItem value="spouse2">Spouse 2</SelectItem>
                        <SelectItem value="student">Student</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Balance</Label>
                    <div className="relative"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                      <Input className="pl-5 h-7 text-xs tabular-nums" type="number" step="0.01" value={cashForm.balance || ""} onChange={e => setC("balance", parseFloat(e.target.value) || 0)} data-testid="input-account-balance" /></div>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Button type="submit" className="h-7 text-xs" disabled={createAccount.isPending}>Save</Button>
                  <Button type="button" variant="outline" className="h-7 text-xs" onClick={() => setShowCashForm(false)}>Cancel</Button>
                </div>
              </form>
            )}
            {accounts.length === 0 && !showCashForm && <p className="text-xs text-muted-foreground">No accounts yet.</p>}
            {accounts.map(a => (
              <div key={a.id} className="flex items-center justify-between p-2 rounded-md bg-secondary/30 group" data-testid={`account-row-${a.id}`}>
                <div>
                  <p className="text-xs font-medium text-foreground">{a.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{a.accountType.replace("_"," ")} · {ownerLabels[a.owner]}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-xs font-mono font-bold income-text">{fmt(a.balance)}</span>
                  <button className="p-1 rounded text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => deleteAccount.mutate(a.id)} data-testid={`btn-delete-account-${a.id}`}>
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
            <div className="border-t border-border pt-1.5 flex justify-between">
              <span className="text-xs font-semibold text-foreground">Total Cash</span>
              <span className="tabular-nums text-xs font-mono font-bold income-text">{fmt(totalCash)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Assets */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center justify-between">
              Assets
              <Button size="sm" variant="outline" className="h-6 text-xs px-2" onClick={() => setShowAssetForm(!showAssetForm)} data-testid="btn-add-asset">
                <PlusCircle size={11} className="mr-1" /> Add
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {showAssetForm && (
              <form onSubmit={e => { e.preventDefault(); createAsset.mutate(assetForm as InsertAsset); }} className="space-y-2 p-2 bg-secondary/50 rounded-md mb-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Asset Name</Label>
                    <Input className="h-7 text-xs" value={assetForm.name || ""} onChange={e => setA("name", e.target.value)} placeholder="Home, Vehicle, 401k..." data-testid="input-asset-name" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Type</Label>
                    <Select value={assetForm.assetType} onValueChange={v => setA("assetType", v)}>
                      <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="real_estate">Real Estate</SelectItem>
                        <SelectItem value="vehicle">Vehicle</SelectItem>
                        <SelectItem value="investment">Investment Account</SelectItem>
                        <SelectItem value="retirement">Retirement Account</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Current Value</Label>
                    <div className="relative"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                      <Input className="pl-5 h-7 text-xs tabular-nums" type="number" step="0.01" value={assetForm.value || ""} onChange={e => setA("value", parseFloat(e.target.value) || 0)} data-testid="input-asset-value" /></div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Loan Balance (if any)</Label>
                    <div className="relative"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                      <Input className="pl-5 h-7 text-xs tabular-nums" type="number" step="0.01" value={assetForm.loanBalance || ""} onChange={e => setA("loanBalance", parseFloat(e.target.value) || 0)} /></div>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Button type="submit" className="h-7 text-xs" disabled={createAsset.isPending}>Save</Button>
                  <Button type="button" variant="outline" className="h-7 text-xs" onClick={() => setShowAssetForm(false)}>Cancel</Button>
                </div>
              </form>
            )}
            {assets.length === 0 && !showAssetForm && <p className="text-xs text-muted-foreground">No assets yet.</p>}
            {assets.map(a => (
              <div key={a.id} className="flex items-center justify-between p-2 rounded-md bg-secondary/30 group" data-testid={`asset-row-${a.id}`}>
                <div>
                  <p className="text-xs font-medium text-foreground">{a.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{a.assetType.replace("_"," ")} · {ownerLabels[a.owner]}</p>
                  {a.loanBalance > 0 && (
                    <p className="text-xs text-muted-foreground">Equity: <span className="tabular-nums font-mono income-text">{fmt(a.value - a.loanBalance)}</span></p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-xs font-mono font-bold text-blue-400">{fmt(a.value)}</span>
                  <button className="p-1 rounded text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => deleteAsset.mutate(a.id)} data-testid={`btn-delete-asset-${a.id}`}>
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
            <div className="border-t border-border pt-1.5 flex justify-between">
              <span className="text-xs font-semibold text-foreground">Total Assets</span>
              <span className="tabular-nums text-xs font-mono font-bold text-blue-400">{fmt(totalAssets)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
