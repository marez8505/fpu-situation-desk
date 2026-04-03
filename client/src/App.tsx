import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import Dashboard from "@/pages/Dashboard";
import DataEntry from "@/pages/DataEntry";
import MonthlyReview from "@/pages/MonthlyReview";
import MonthOverMonth from "@/pages/MonthOverMonth";
import YearToDate from "@/pages/YearToDate";
import YearEndReview from "@/pages/YearEndReview";
import TaxSummary from "@/pages/TaxSummary";
import DebtSnowball from "@/pages/DebtSnowball";
import NetWorth from "@/pages/NetWorth";
import Profile from "@/pages/Profile";
import BudgetVsActual from "@/pages/BudgetVsActual";
import CollegePlanner from "@/pages/CollegePlanner";
import DebtPayoffTimeline from "@/pages/DebtPayoffTimeline";
import PdfExport from "@/pages/PdfExport";
import NotFound from "@/pages/not-found";

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router hook={useHashLocation}>
        <div className="desk-layout scanlines">
          <Sidebar />
          <div className="desk-header bg-card flex items-center">
            <TopBar />
          </div>
          <main className="desk-main bg-background">
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/entry" component={DataEntry} />
              <Route path="/monthly" component={MonthlyReview} />
              <Route path="/mom" component={MonthOverMonth} />
              <Route path="/ytd" component={YearToDate} />
              <Route path="/year-end" component={YearEndReview} />
              <Route path="/tax" component={TaxSummary} />
              <Route path="/snowball" component={DebtSnowball} />
              <Route path="/net-worth" component={NetWorth} />
              <Route path="/profile" component={Profile} />
              <Route path="/budget" component={BudgetVsActual} />
              <Route path="/college" component={CollegePlanner} />
              <Route path="/timeline" component={DebtPayoffTimeline} />
              <Route path="/export" component={PdfExport} />
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>
        <Toaster />
      </Router>
    </QueryClientProvider>
  );
}
