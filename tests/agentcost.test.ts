import { describe, expect, it } from "vitest";
import { buildCostPlan, buildDemoTraffic } from "../src/index.js";

describe("agentcost v0.1.0", () => {
  it("quantifies monthly & annual multi-model routing savings and enforces budget gate", () => {
    const traffic = buildDemoTraffic();
    const report = buildCostPlan(traffic, {
      baselineModel: "claude-sonnet-4",
      router: {
        simple: "gpt-4o-mini",
        standard: "gemini-2.5-pro",
        complex: "claude-sonnet-4",
      },
      budgetUsd: 1200,
    });

    expect(report.baselineMonthlyUsd).toBeGreaterThan(report.routedMonthlyUsd);
    expect(report.savingsPct).toBeGreaterThan(20);
    expect(report.annualSavingsUsd).toBeCloseTo(report.monthlySavingsUsd * 12, 1);
    expect(report.budgetStatus).toBe(report.routedMonthlyUsd <= 1200 ? "within" : "exceeded");
    expect(report.modelComparison[0].monthlyUsd).toBeLessThan(report.modelComparison[report.modelComparison.length - 1].monthlyUsd);
  });
});
