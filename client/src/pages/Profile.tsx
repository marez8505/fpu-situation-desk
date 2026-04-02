import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { HouseholdProfile, InsertHouseholdProfile, BABY_STEPS } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2 } from "lucide-react";

export default function Profile() {
  const { toast } = useToast();
  const { data: profile } = useQuery<HouseholdProfile>({ queryKey: ["/api/profile"] });

  const [form, setForm] = useState<Partial<InsertHouseholdProfile>>({
    name: "", spouse1Name: "", spouse2Name: "", babyStep: 1,
    emergencyFundGoal: 1000, debtSnowballJson: "[]",
    retirementGoalPct: 15, mortgageBalance: 0, notes: "",
  });

  useEffect(() => {
    if (profile) {
      setForm({
        name: profile.name,
        spouse1Name: profile.spouse1Name,
        spouse2Name: profile.spouse2Name,
        babyStep: profile.babyStep,
        emergencyFundGoal: profile.emergencyFundGoal,
        debtSnowballJson: profile.debtSnowballJson,
        retirementGoalPct: profile.retirementGoalPct,
        mortgageBalance: profile.mortgageBalance,
        notes: profile.notes,
      });
    }
  }, [profile]);

  const set = (k: keyof InsertHouseholdProfile, v: any) => setForm(f => ({ ...f, [k]: v }));

  const updateProfile = useMutation({
    mutationFn: (data: InsertHouseholdProfile) => apiRequest("PUT", "/api/profile", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      toast({ title: "Profile updated", description: "Household settings saved." });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile.mutate(form as InsertHouseholdProfile);
  };

  const currentStep = form.babyStep || 1;

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-lg font-bold text-foreground">Household Profile</h1>
        <p className="text-xs text-muted-foreground">Configure your household, names, and FPU Baby Step tracking</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Household Settings</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Household Name</Label>
                <Input className="h-8 text-xs" value={form.name || ""} onChange={e => set("name", e.target.value)} placeholder="The Smith Family" data-testid="input-household-name" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Spouse 1 Name</Label>
                  <Input className="h-8 text-xs" value={form.spouse1Name || ""} onChange={e => set("spouse1Name", e.target.value)} placeholder="First name" data-testid="input-spouse1" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Spouse 2 Name</Label>
                  <Input className="h-8 text-xs" value={form.spouse2Name || ""} onChange={e => set("spouse2Name", e.target.value)} placeholder="First name" data-testid="input-spouse2" />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Current Baby Step</Label>
                <Select value={String(form.babyStep)} onValueChange={v => set("babyStep", parseInt(v))}>
                  <SelectTrigger className="h-8 text-xs" data-testid="select-baby-step">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BABY_STEPS.map(s => (
                      <SelectItem key={s.step} value={String(s.step)} className="text-xs">
                        BS{s.step}: {s.desc}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Emergency Fund Goal ($)</Label>
                  <Input className="h-8 text-xs tabular-nums" type="number" value={form.emergencyFundGoal || ""} onChange={e => set("emergencyFundGoal", parseFloat(e.target.value) || 0)} data-testid="input-ef-goal" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Retirement Goal (%)</Label>
                  <Input className="h-8 text-xs tabular-nums" type="number" min="1" max="100" value={form.retirementGoalPct || ""} onChange={e => set("retirementGoalPct", parseFloat(e.target.value) || 15)} data-testid="input-retirement-pct" />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Mortgage Balance ($)</Label>
                <Input className="h-8 text-xs tabular-nums" type="number" value={form.mortgageBalance || ""} onChange={e => set("mortgageBalance", parseFloat(e.target.value) || 0)} data-testid="input-mortgage" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Notes</Label>
                <Textarea className="text-xs min-h-16 resize-none" value={form.notes || ""} onChange={e => set("notes", e.target.value)} placeholder="Goals, commitments, prayer requests..." data-testid="input-notes" />
              </div>
              <Button type="submit" className="w-full h-8 text-xs" disabled={updateProfile.isPending} data-testid="btn-save-profile">
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Baby Steps reference */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Dave Ramsey's 7 Baby Steps</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {BABY_STEPS.map(step => {
              const done = step.step < currentStep;
              const active = step.step === currentStep;
              return (
                <div key={step.step} className={`p-3 rounded-md border transition-all ${
                  active ? "border-primary/50 bg-primary/5" : done ? "border-border opacity-50" : "border-border opacity-30"
                }`} data-testid={`profile-step-${step.step}`}>
                  <div className="flex items-start gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                      done ? "bg-yellow-500/20 text-yellow-400" : active ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"
                    }`}>
                      {done ? <CheckCircle2 size={12} /> : step.step}
                    </div>
                    <div>
                      <p className={`text-xs font-semibold ${active ? "text-primary" : "text-foreground"}`}>{step.desc}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{step.detail}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
