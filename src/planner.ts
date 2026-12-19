export interface ModelSpec {
  id: string;
  provider: string;
  tier: "economy" | "balanced" | "frontier";
  inputPer1M: number;
  cachedInputPer1M: number;
  outputPer1M: number;
}

export interface TrafficSlice {
  name: string;
  monthlyCalls: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  cacheHitRate?: number; // 0..1
  complexity: "simple" | "standard" | "complex";
}

export interface RouterPolicy {
  simple: string;
  standard: string;
  complex: string;
}

export interface CostPlanReport {
  baselineModel: string;
  baselineMonthlyUsd: number;
  routedMonthlyUsd: number;
  monthlySavingsUsd: number;
  savingsPct: number;
  annualSavingsUsd: number;
  budgetUsd?: number;
  budgetStatus: "within" | "exceeded" | "unset";
  router: RouterPolicy;
  slices: Array<{
    name: string;
    complexity: TrafficSlice["complexity"];
    monthlyCalls: number;
    baselineModel: string;
    routedModel: string;
    baselineUsd: number;
    routedUsd: number;
    savingsUsd: number;
  }>;
  modelComparison: Array<{ model: string; monthlyUsd: number }>;
}

export const MODEL_CATALOG: ModelSpec[] = [
  { id: "gpt-4o-mini", provider: "openai", tier: "economy", inputPer1M: 0.15, cachedInputPer1M: 0.075, outputPer1M: 0.6 },
  { id: "gemini-2.5-flash", provider: "google", tier: "economy", inputPer1M: 0.15, cachedInputPer1M: 0.0375, outputPer1M: 0.6 },
  { id: "claude-haiku-3-5", provider: "anthropic", tier: "economy", inputPer1M: 0.8, cachedInputPer1M: 0.08, outputPer1M: 4.0 },
  { id: "deepseek-chat", provider: "deepseek", tier: "economy", inputPer1M: 0.27, cachedInputPer1M: 0.07, outputPer1M: 1.1 },
  { id: "gpt-4.1", provider: "openai", tier: "balanced", inputPer1M: 2.0, cachedInputPer1M: 0.5, outputPer1M: 8.0 },
  { id: "gemini-2.5-pro", provider: "google", tier: "balanced", inputPer1M: 1.25, cachedInputPer1M: 0.3125, outputPer1M: 10.0 },
  { id: "claude-sonnet-4", provider: "anthropic", tier: "balanced", inputPer1M: 3.0, cachedInputPer1M: 0.3, outputPer1M: 15.0 },
  { id: "claude-opus-4", provider: "anthropic", tier: "frontier", inputPer1M: 15.0, cachedInputPer1M: 1.5, outputPer1M: 75.0 },
  { id: "gpt-4o", provider: "openai", tier: "balanced", inputPer1M: 2.5, cachedInputPer1M: 1.25, outputPer1M: 10.0 },
];

export function getModelSpec(modelId: string): ModelSpec {
  const found = MODEL_CATALOG.find((m) => m.id === modelId);
  if (!found) {
    throw new Error(`Unknown model "${modelId}". Available: ${MODEL_CATALOG.map((m) => m.id).join(", ")}`);
  }
  return found;
}

export function computeSliceCostUsd(slice: TrafficSlice, spec: ModelSpec): number {
  const cacheRate = Math.max(0, Math.min(1, slice.cacheHitRate ?? 0));
  const totalInput = slice.monthlyCalls * slice.avgInputTokens;
  const totalOutput = slice.monthlyCalls * slice.avgOutputTokens;
  const cachedInput = totalInput * cacheRate;
  const uncachedInput = totalInput - cachedInput;

  const usd =
    (uncachedInput / 1_000_000) * spec.inputPer1M +
    (cachedInput / 1_000_000) * spec.cachedInputPer1M +
    (totalOutput / 1_000_000) * spec.outputPer1M;

  return Number(usd.toFixed(2));
}

export function buildCostPlan(
  slices: TrafficSlice[],
  options: {
    baselineModel?: string;
    router?: Partial<RouterPolicy>;
    budgetUsd?: number;
  } = {}
): CostPlanReport {
  const baselineModel = options.baselineModel ?? "claude-sonnet-4";
  const baselineSpec = getModelSpec(baselineModel);

  const router: RouterPolicy = {
    simple: options.router?.simple ?? "gpt-4o-mini",
    standard: options.router?.standard ?? "gemini-2.5-pro",
    complex: options.router?.complex ?? baselineModel,
  };

  let baselineMonthlyUsd = 0;
  let routedMonthlyUsd = 0;

  const sliceRows = slices.map((s) => {
    const routedModel = router[s.complexity];
    const routedSpec = getModelSpec(routedModel);
    const bUsd = computeSliceCostUsd(s, baselineSpec);
    const rUsd = computeSliceCostUsd(s, routedSpec);
    baselineMonthlyUsd += bUsd;
    routedMonthlyUsd += rUsd;
    return {
      name: s.name,
      complexity: s.complexity,
      monthlyCalls: s.monthlyCalls,
      baselineModel,
      routedModel,
      baselineUsd: bUsd,
      routedUsd: rUsd,
      savingsUsd: Number((bUsd - rUsd).toFixed(2)),
    };
  });

  baselineMonthlyUsd = Number(baselineMonthlyUsd.toFixed(2));
  routedMonthlyUsd = Number(routedMonthlyUsd.toFixed(2));
  const monthlySavingsUsd = Number((baselineMonthlyUsd - routedMonthlyUsd).toFixed(2));
  const savingsPct = baselineMonthlyUsd > 0 ? Number(((monthlySavingsUsd / baselineMonthlyUsd) * 100).toFixed(1)) : 0;
  const annualSavingsUsd = Number((monthlySavingsUsd * 12).toFixed(2));

  const modelComparison = MODEL_CATALOG.map((spec) => ({
    model: spec.id,
    monthlyUsd: Number(slices.reduce((sum, s) => sum + computeSliceCostUsd(s, spec), 0).toFixed(2)),
  })).sort((a, b) => a.monthlyUsd - b.monthlyUsd);

  const budgetStatus: CostPlanReport["budgetStatus"] =
    options.budgetUsd === undefined
      ? "unset"
      : routedMonthlyUsd <= options.budgetUsd
        ? "within"
        : "exceeded";

  return {
    baselineModel,
    baselineMonthlyUsd,
    routedMonthlyUsd,
    monthlySavingsUsd,
    savingsPct,
    annualSavingsUsd,
    budgetUsd: options.budgetUsd,
    budgetStatus,
    router,
    slices: sliceRows,
    modelComparison,
  };
}

export function recommendRouter(
  slices: TrafficSlice[],
  options: { baselineModel?: string; budgetUsd?: number } = {}
): CostPlanReport {
  const pickCheapestForSlices = (targetComplexity: TrafficSlice["complexity"], tier: ModelSpec["tier"]): string => {
    const candidates = MODEL_CATALOG.filter((m) => m.tier === tier);
    const matching = slices.filter((s) => s.complexity === targetComplexity);
    if (candidates.length === 0) return options.baselineModel ?? "claude-sonnet-4";
    if (matching.length === 0) return candidates[0].id;
    let best = candidates[0];
    let bestUsd = Infinity;
    for (const c of candidates) {
      const usd = matching.reduce((sum, s) => sum + computeSliceCostUsd(s, c), 0);
      if (usd < bestUsd) {
        bestUsd = usd;
        best = c;
      }
    }
    return best.id;
  };

  const router: RouterPolicy = {
    simple: pickCheapestForSlices("simple", "economy"),
    standard: pickCheapestForSlices("standard", "balanced"),
    complex: options.baselineModel ?? "claude-sonnet-4",
  };

  return buildCostPlan(slices, {
    baselineModel: options.baselineModel,
    router,
    budgetUsd: options.budgetUsd,
  });
}

export function buildDemoTraffic(): TrafficSlice[] {
  return [
    { name: "intent-classification", monthlyCalls: 180_000, avgInputTokens: 600, avgOutputTokens: 80, cacheHitRate: 0.4, complexity: "simple" },
    { name: "rag-qa-support", monthlyCalls: 90_000, avgInputTokens: 2_800, avgOutputTokens: 350, cacheHitRate: 0.6, complexity: "standard" },
    { name: "code-review-agent", monthlyCalls: 25_000, avgInputTokens: 8_000, avgOutputTokens: 1_200, cacheHitRate: 0.7, complexity: "complex" },
  ];
}

export function renderCostPlan(report: CostPlanReport): string {
  const lines = [
    `agentcost — Monthly Forecast: $${report.routedMonthlyUsd.toFixed(2)}/mo vs $${report.baselineMonthlyUsd.toFixed(2)}/mo (${report.baselineModel})`,
    `  Savings: $${report.monthlySavingsUsd.toFixed(2)}/mo (${report.savingsPct}%) · $${report.annualSavingsUsd.toFixed(2)}/yr`,
    `  Router : simple=${report.router.simple} · standard=${report.router.standard} · complex=${report.router.complex}`,
  ];
  if (report.budgetUsd !== undefined) {
    lines.push(`  Budget : $${report.budgetUsd.toFixed(2)}/mo [${report.budgetStatus.toUpperCase()}]`);
  }
  lines.push("", "  Workload Slices:");
  for (const s of report.slices) {
    lines.push(`    - ${s.name.padEnd(22)} [${s.complexity.padEnd(8)}] ${s.routedModel.padEnd(16)} $${s.routedUsd.toFixed(2).padStart(8)} (was $${s.baselineUsd.toFixed(2)}, save $${s.savingsUsd.toFixed(2)})`);
  }
  lines.push("", "  Single-Model Comparison (cheapest -> priciest):");
  for (const m of report.modelComparison.slice(0, 5)) {
    lines.push(`    - ${m.model.padEnd(18)} $${m.monthlyUsd.toFixed(2)}/mo`);
  }
  return lines.join("\n");
}

export function renderCostMarkdown(report: CostPlanReport): string {
  const budgetBadge =
    report.budgetUsd === undefined
      ? "—"
      : report.budgetStatus === "within"
        ? `✅ WITHIN ($${report.budgetUsd.toFixed(2)}/mo)`
        : `❌ EXCEEDED ($${report.budgetUsd.toFixed(2)}/mo)`;
  const lines = [
    `### 💸 agentcost Forecast (\`${report.baselineModel}\` baseline)`,
    "",
    `| Metric | Value |`,
    `| :--- | ---: |`,
    `| **Baseline Monthly** | $${report.baselineMonthlyUsd.toFixed(2)}/mo |`,
    `| **Routed Monthly** | **$${report.routedMonthlyUsd.toFixed(2)}/mo** |`,
    `| **Monthly Savings** | **$${report.monthlySavingsUsd.toFixed(2)}/mo (${report.savingsPct}%)** |`,
    `| **Annual Savings** | $${report.annualSavingsUsd.toFixed(2)}/yr |`,
    `| **Budget Status** | ${budgetBadge} |`,
    "",
    `**Router Policy:** \`simple=${report.router.simple}\` · \`standard=${report.router.standard}\` · \`complex=${report.router.complex}\``,
    "",
    `| Slice | Complexity | Model | Baseline | Routed | Savings |`,
    `| :--- | :--- | :--- | ---: | ---: | ---: |`,
    ...report.slices.map(
      (s) =>
        `| \`${s.name}\` | \`${s.complexity}\` | \`${s.routedModel}\` | $${s.baselineUsd.toFixed(2)} | $${s.routedUsd.toFixed(2)} | $${s.savingsUsd.toFixed(2)} |`
    ),
    "",
    `| Single-Model Rank | Monthly Cost |`,
    `| :--- | ---: |`,
    ...report.modelComparison.slice(0, 5).map((m) => `| \`${m.model}\` | $${m.monthlyUsd.toFixed(2)}/mo |`),
  ];
  return lines.join("\n");
}
