import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { useState } from "react";
import { HouseholdProfile } from "@shared/schema";

export default function TopBar() {
  const { data: profile } = useQuery<HouseholdProfile>({
    queryKey: ["/api/profile"],
  });

  const now = new Date();

  return (
    <div className="flex items-center justify-between w-full px-4 h-full bg-card" data-testid="topbar">
      {/* Left: breadcrumb / title */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-mono text-muted-foreground uppercase tracking-widest">FPU</span>
          <span className="text-muted-foreground">/</span>
          <span className="text-xs font-mono text-primary uppercase tracking-widest">Command Center</span>
        </div>
      </div>

      {/* Center: household name */}
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-foreground">
          {profile?.name || "My Household"}
        </span>
        {(profile?.spouse1Name || profile?.spouse2Name) && (
          <span className="text-xs text-muted-foreground">
            {[profile.spouse1Name, profile.spouse2Name].filter(Boolean).join(" & ")}
          </span>
        )}
      </div>

      {/* Right: clock + baby step */}
      <div className="flex items-center gap-4">
        {profile && (
          <div className="flex items-center gap-1.5 bg-primary/10 border border-primary/20 rounded px-2 py-0.5">
            <span className="text-xs font-bold text-primary">BS {profile.babyStep}</span>
          </div>
        )}
        <div className="text-xs font-mono text-muted-foreground tabular-nums">
          {format(now, "MMM dd, yyyy • HH:mm")}
        </div>
      </div>
    </div>
  );
}
