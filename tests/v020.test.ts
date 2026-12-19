import { describe, expect, it } from "vitest";
import { buildDemoTraffic, recommendRouter, renderCostHtml } from "../src/index.js";

describe("agentcost v0.2.0 — --recommend optimizer & HTML dashboard", () => {
  it("recommends the cheapest tier-appropriate router and escapes HTML output", () => {
    const report = recommendRouter(buildDemoTraffic(), { baselineModel: "claude-sonnet-4", budgetUsd: 1200 });
    expect(report.savingsPct).toBeGreaterThan(35);
    expect(report.router.complex).toBe("claude-sonnet-4");

    const html = renderCostHtml(report, "Cost <script>alert(1)</script>");
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Workload Routing Breakdown");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
