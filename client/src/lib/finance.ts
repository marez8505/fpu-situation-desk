export const fmt = (n: number, opts?: { compact?: boolean; signed?: boolean }) => {
  const abs = Math.abs(n);
  const sign = opts?.signed ? (n >= 0 ? "+" : "-") : n < 0 ? "-" : "";

  if (opts?.compact && abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (opts?.compact && abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(abs)}`;
};

export const pct = (val: number, total: number) =>
  total === 0 ? 0 : Math.round((val / total) * 100);

export const delta = (current: number, prior: number) =>
  prior === 0 ? null : ((current - prior) / Math.abs(prior)) * 100;

export const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export const MONTH_LABELS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
