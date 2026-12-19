import fs from "node:fs";
import path from "node:path";
import { renderCostHtml } from "./html.js";
import {
  buildCostPlan,
  buildDemoTraffic,
  MODEL_CATALOG,
  recommendRouter,
  renderCostMarkdown,
  renderCostPlan,
  type TrafficSlice,
} from "./planner.js";

function argVal(args: string[], flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(`agentcost v0.3.0 — Multi-model LLM router cost planner & monthly spend forecaster

Usage:
  agentcost <traffic.json> [--baseline claude-sonnet-4] [--simple gpt-4o-mini] [--standard gemini-2.5-pro] [--complex claude-sonnet-4] [--recommend] [--budget 1500] [--markdown] [--html <report.html>] [--out <file>] [--ci] [--json]
  agentcost models
  agentcost --demo [--recommend] [--budget 1500] [--markdown] [--html <report.html>] [--out <file>] [--json]`);
    return;
  }

  if (args[0] === "models") {
    for (const m of MODEL_CATALOG) {
      console.log(`${m.id.padEnd(18)} ${m.provider.padEnd(10)} ${m.tier.padEnd(9)} in=$${m.inputPer1M}/1M cached=$${m.cachedInputPer1M}/1M out=$${m.outputPer1M}/1M`);
    }
    return;
  }

  const isJson = args.includes("--json");
  const isMarkdown = args.includes("--markdown");
  const isCi = args.includes("--ci");
  const isRecommend = args.includes("--recommend");
  const htmlPath = argVal(args, "--html");
  const outPath = argVal(args, "--out");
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
    const flagsWithValues = new Set(["--baseline", "--simple", "--standard", "--complex", "--budget", "--html", "--out"]);
    const fileArg = args.find((a, i) => !a.startsWith("-") && !flagsWithValues.has(args[i - 1] ?? ""));
    if (!fileArg) {
      console.error("Error: provide <traffic.json> or --demo");
      process.exitCode = 2;
      return;
    }
    slices = JSON.parse(fs.readFileSync(path.resolve(fileArg), "utf8")) as TrafficSlice[];
  }

  const report = isRecommend
    ? recommendRouter(slices, { baselineModel, budgetUsd })
    : buildCostPlan(slices, { baselineModel, router, budgetUsd });

  if (htmlPath) {
    const dest = path.resolve(htmlPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, renderCostHtml(report), "utf8");
    console.log(`Wrote HTML cost report to ${htmlPath}`);
  } else {
    const rendered = isJson
      ? JSON.stringify(report, null, 2)
      : isMarkdown
        ? renderCostMarkdown(report)
        : renderCostPlan(report);
    if (outPath) {
      const dest = path.resolve(outPath);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, rendered + "\n", "utf8");
      console.log(`Wrote cost report to ${outPath}`);
    } else {
      console.log(rendered);
    }
  }

  if (isCi && report.budgetStatus === "exceeded") {
    process.exitCode = 1;
  }
}

main();
