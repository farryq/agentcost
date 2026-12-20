# agentcost

[![npm version](https://img.shields.io/npm/v/@farryq/agentcost.svg)](https://www.npmjs.com/package/@farryq/agentcost)
[![CI](https://github.com/farryq/agentcost/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/agentcost/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Zero-dependency **multi-model LLM router cost planner & monthly spend forecaster** — model your traffic slices across simple/standard/complex tasks, factor in prompt-cache hit rates, compare single-model vs routed spend across GPT-4.1, Claude, Gemini & DeepSeek, and enforce monthly budget gates in CI.

## Quick Start

```bash
# Auto-recommend the cheapest tier-appropriate router & export a dark-mode HTML dashboard
npx @farryq/agentcost --demo --recommend --budget 1200 --html cost-report.html

# Evaluate your own workload JSON and fail CI if monthly forecast exceeds budget
npx @farryq/agentcost traffic.json --baseline claude-sonnet-4 --simple gpt-4o-mini --standard gemini-2.5-pro --budget 1500 --ci

# List built-in pricing catalog
npx @farryq/agentcost models
```

## Programmatic API

```ts
import { buildCostPlan, buildDemoTraffic } from "@farryq/agentcost";

const report = buildCostPlan(buildDemoTraffic(), {
  baselineModel: "claude-sonnet-4",
  router: { simple: "gpt-4o-mini", standard: "gemini-2.5-pro", complex: "claude-sonnet-4" },
  budgetUsd: 1200,
});
```

## GitHub Actions

```yaml
- uses: farryq/agentcost@v0.4.0
  with:
    traffic: traffic.json
    budget: "1500"
    recommend: "true"
    markdown-summary: "true"
```

## License

MIT © farryq
