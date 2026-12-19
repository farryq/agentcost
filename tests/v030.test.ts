import { describe, expect, it } from "vitest";
import { buildDemoTraffic, recommendRouter, renderCostMarkdown } from "../src/planner.js";

describe("agentcost v0.3.0 Markdown report", () => {
  it("renders Markdown forecast table with budget status and router policy", () => {
    const report = recommendRouter(buildDemoTraffic(), { baselineModel: "claude-sonnet-4", budgetUsd: 1500 });
    const md = renderCostMarkdown(report);
    expect(md).toContain("### 💸 agentcost Forecast");
    expect(md).toContain("✅ WITHIN ($1500.00/mo)");
    expect(md).toContain("intent-classification");
    expect(md).toContain("rag-qa-support");
    expect(md).toContain("code-review-agent");
    expect(md).toContain("**Router Policy:**");
  });

  it("marks exceeded budgets clearly in Markdown", () => {
    const report = recommendRouter(buildDemoTraffic(), { baselineModel: "claude-sonnet-4", budgetUsd: 100 });
    const md = renderCostMarkdown(report);
    expect(md).toContain("❌ EXCEEDED ($100.00/mo)");
  });
});
