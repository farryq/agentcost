import type { CostPlanReport } from "./planner.js";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderCostHtml(report: CostPlanReport, title = "agentcost Monthly Routing Forecast"): string {
  const maxModel = Math.max(1, ...report.modelComparison.map((m) => m.monthlyUsd));
  const statusColor =
    report.budgetStatus === "exceeded" ? "#ef4444" : report.budgetStatus === "within" ? "#22c55e" : "#38bdf8";

  const sliceRows = report.slices
    .map(
      (s) => `<tr>
        <td><code>${escapeHtml(s.name)}</code></td>
        <td>${escapeHtml(s.complexity)}</td>
        <td><code>${escapeHtml(s.routedModel)}</code></td>
        <td>$${s.baselineUsd.toFixed(2)}</td>
        <td>$${s.routedUsd.toFixed(2)}</td>
        <td style="color:#86efac;">-$${s.savingsUsd.toFixed(2)}</td>
      </tr>`
    )
    .join("");

  const compRows = report.modelComparison
    .map((m) => {
      const pct = Math.max(2, Math.round((m.monthlyUsd / maxModel) * 100));
      return `<tr>
        <td><code>${escapeHtml(m.model)}</code></td>
        <td style="width:52%;"><div class="bar-bg"><div class="bar-fill" style="width:${pct}%;"></div></div></td>
        <td>$${m.monthlyUsd.toFixed(2)}/mo</td>
      </tr>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b1020; color: #e2e8f0; line-height: 1.5; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { margin: 0 0 6px; font-size: 24px; color: #f8fafc; }
  .sub { color: #94a3b8; font-size: 13px; margin-bottom: 24px; }
  .card { background: #111827; border: 1px solid #1f2937; border-radius: 14px; padding: 20px; margin-bottom: 20px; }
  h2 { margin: 0 0 14px; font-size: 16px; color: #f1f5f9; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
  .metric { background: #0f172a; border: 1px solid #1e293b; border-radius: 10px; padding: 14px; }
  .label { font-size: 12px; color: #94a3b8; }
  .value { font-size: 22px; font-weight: 700; color: #f8fafc; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #1f2937; }
  th { color: #94a3b8; background: #0f172a; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: #1e293b; padding: 2px 6px; border-radius: 5px; color: #93c5fd; }
  .bar-bg { width: 100%; height: 10px; background: #1e293b; border-radius: 999px; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #38bdf8, #818cf8); }
  .status { color: ${statusColor}; font-weight: 700; }
</style>
</head>
<body>
<div class="wrap">
  <h1>${escapeHtml(title)}</h1>
  <div class="sub">Baseline: ${escapeHtml(report.baselineModel)} &middot; Generated offline by @farryq/agentcost</div>
  <section class="card">
    <div class="grid">
      <div class="metric"><div class="label">Routed Spend</div><div class="value">$${report.routedMonthlyUsd.toFixed(2)}/mo</div></div>
      <div class="metric"><div class="label">Baseline Spend</div><div class="value">$${report.baselineMonthlyUsd.toFixed(2)}/mo</div></div>
      <div class="metric"><div class="label">Monthly Savings</div><div class="value" style="color:#86efac;">${report.savingsPct}%</div></div>
      <div class="metric"><div class="label">Annual Savings</div><div class="value">$${report.annualSavingsUsd.toFixed(2)}</div></div>
      <div class="metric"><div class="label">Budget Status</div><div class="value status">${report.budgetStatus.toUpperCase()}</div></div>
    </div>
  </section>
  <section class="card">
    <h2>Workload Routing Breakdown</h2>
    <table>
      <thead><tr><th>Slice</th><th>Tier</th><th>Routed Model</th><th>Baseline</th><th>Routed</th><th>Savings</th></tr></thead>
      <tbody>${sliceRows}</tbody>
    </table>
  </section>
  <section class="card">
    <h2>Single-Model Monthly Comparison</h2>
    <table>
      <thead><tr><th>Model</th><th>Relative Spend</th><th>Forecast</th></tr></thead>
      <tbody>${compRows}</tbody>
    </table>
  </section>
</div>
</body>
</html>`;
}
