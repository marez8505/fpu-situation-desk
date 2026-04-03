import { Link, useLocation } from "wouter";
import { LayoutDashboard, PlusCircle, CalendarDays, BarChart3, TrendingUp, BookOpen, Receipt, CreditCard, PieChart, Settings, ChevronRight, Target, GraduationCap, FileDown, Clock } from "lucide-react";

const navItems = [
  { href: "/", icon: LayoutDashboard, label: "Situation Desk", group: "COMMAND" },
  { href: "/entry", icon: PlusCircle, label: "Data Entry", group: "COMMAND" },
  { href: "/net-worth", icon: PieChart, label: "Net Worth", group: "COMMAND" },
  { href: "/snowball", icon: CreditCard, label: "Debt Snowball", group: "COMMAND" },
  { href: "/monthly", icon: CalendarDays, label: "Monthly Review", group: "REPORTS" },
  { href: "/mom", icon: BarChart3, label: "Month-Over-Month", group: "REPORTS" },
  { href: "/ytd", icon: TrendingUp, label: "Year to Date", group: "REPORTS" },
  { href: "/year-end", icon: BookOpen, label: "Year-End Review", group: "REPORTS" },
  { href: "/budget", icon: Target, label: "Budget vs Actual", group: "REPORTS" },
  { href: "/tax", icon: Receipt, label: "Tax Summary", group: "TAX" },
  { href: "/college", icon: GraduationCap, label: "College Planner", group: "TAX" },
  { href: "/timeline", icon: Clock, label: "Debt Payoff Timeline", group: "COMMAND" },
  { href: "/export", icon: FileDown, label: "PDF Export", group: "SETTINGS" },
  { href: "/profile", icon: Settings, label: "Household Profile", group: "SETTINGS" },
];

const groups = ["COMMAND", "REPORTS", "TAX", "SETTINGS"];

export default function Sidebar() {
  const [location] = useLocation();

  return (
    <nav className="desk-sidebar bg-card flex flex-col" data-testid="sidebar">
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-label="FPU Situation Desk Logo">
          <rect width="28" height="28" rx="6" fill="hsl(142 72% 42% / 0.15)" />
          <path d="M6 8h10M6 14h7M6 20h9" stroke="hsl(142 72% 42%)" strokeWidth="2" strokeLinecap="round"/>
          <circle cx="21" cy="8" r="3" stroke="hsl(142 72% 42%)" strokeWidth="1.5"/>
          <path d="M21 5v1M21 10v1M18 8h1M23 8h1" stroke="hsl(142 72% 42%)" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M18.5 11l1 2.5" stroke="hsl(142 72% 42%)" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
        <div>
          <div className="text-xs font-bold text-foreground leading-tight">FPU SITUATION</div>
          <div className="text-xs font-bold tracking-widest" style={{ color: 'var(--color-success)' }}>DESK</div>
        </div>
      </div>

      {/* Nav groups */}
      <div className="flex-1 py-2">
        {groups.map(group => {
          const items = navItems.filter(i => i.group === group);
          return (
            <div key={group} className="mb-1">
              <div className="section-header">{group}</div>
              {items.map(({ href, icon: Icon, label }) => {
                const active = location === href || (href !== "/" && location.startsWith(href));
                return (
                  <Link key={href} href={href}>
                    <div
                      data-testid={`nav-${href.replace("/", "") || "home"}`}
                      className={`flex items-center gap-2.5 mx-2 px-3 py-2 rounded-md cursor-pointer transition-all text-sm font-medium ${
                        active
                          ? "bg-primary/15 text-primary"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                      }`}
                    >
                      <Icon size={15} className={active ? "text-primary" : ""} />
                      <span className="flex-1">{label}</span>
                      {active && <ChevronRight size={12} className="text-primary" />}
                    </div>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-border">
        <div className="flex items-center gap-2">
          <div className="pulse-dot" />
          <span className="text-xs text-muted-foreground">Live • All data local</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1 leading-tight">
          Based on Dave Ramsey's Financial Peace University
        </p>
      </div>
    </nav>
  );
}
