import fs from "node:fs";
import path from "node:path";
import { buildCostPlan, buildDemoTraffic, MODEL_CATALOG, renderCostPlan, type TrafficSlice } from "./planner.js";

function argVal(args: string[], flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(`agentcost v0.1.0 — Multi-model LLM router cost planner & monthly spend forecaster

Usage:
  agentcost <traffic.json> [--baseline claude-sonnet-4] [--simple gpt-4o-mini] [--standard gemini-2.5-pro] [--complex claude-sonnet-4] [--budget 1500] [--ci] [--json]
  agentcost models
  agentcost --demo [--budget 1500] [--json]`);
    return;
  }

  if (args[0] === "models") {
    for (const m of MODEL_CATALOG) {
      console.log(`${m.id.padEnd(18)} ${m.provider.padEnd(10)} ${m.tier.padEnd(9)} in=$${m.inputPer1M}/1M cached=$${m.cachedInputPer1M}/1M out=$${m.outputPer1M}/1M`);
    }
    return;
  }

  const isJson = args.includes("--json");
  const isCi = args.includes("--ci");
  const baselineModel = argVal(args, "--baseline") ?? "claude-sonnet-4";
  const budgetRaw = argVal(args, "--budget");
  const budgetUsd = budgetRaw && Number.isFinite(Number(budgetRaw)) ? Number(budgetRaw) : undefined;
  const router = {
    simple: argVal(args, "--simple"),
    standard: argVal(args, "--standard"),
    complex: argVal(args, "--complex"),
  };

  let slices: TrafficSlice[];
  if (args.includes("--demo")) {
    slices = buildDemoTraffic();
  } else {
    const flagsWithValues = new Set(["--baseline", "--simple", "--standard", "--complex", "--budget"]);
    const fileArg = args.find((a, i) => !a.startsWith("-") && !flagsWithValues.has(args[i - 1] ?? ""));
    if (!fileArg) {
      console.error("Error: provide <traffic.json> or --demo");
      process.exitCode = 2;
      return;
    }
    slices = JSON.parse(fs.readFileSync(path.resolve(fileArg), "utf8")) as TrafficSlice[];
  }

  const report = buildCostPlan(slices, { baselineModel, router, budgetUsd });
  console.log(isJson ? JSON.stringify(report, null, 2) : renderCostPlan(report));

  if (isCi && report.budgetStatus === "exceeded") {
    process.exitCode = 1;
  }
}

main();
