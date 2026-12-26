import fs from "node:fs";
import type {
  BudgetCheckResult,
  BudgetConfig,
  BudgetLimits,
  BudgetViolation,
  ResourceSummary,
} from "../types.js";

/**
 * Loads and validates a soroban-budget.json configuration file.
 */
export function loadBudgetConfig(filePath: string): BudgetConfig {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Budget config not found: ${filePath}`);
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8")) as BudgetConfig;
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Budget config must be a JSON object.");
  }
  for (const key of ["maxCpuInstructions", "maxReadBytes", "maxWriteBytes", "maxReadOnlyKeys", "maxReadWriteKeys"] as const) {
    const v = parsed[key];
    if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v) || v < 0)) {
      throw new Error(`Invalid ${key}: must be a non-negative finite number.`);
    }
  }
  if (parsed.maxResourceFee !== undefined && !/^\d+$/.test(String(parsed.maxResourceFee))) {
    throw new Error("Invalid maxResourceFee: must be a non-negative integer string.");
  }
  return parsed;
}

/**
 * Evaluates a ResourceSummary against global and optional per-contract budget limits.
 */
export function evaluateBudget(
  summary: ResourceSummary,
  config: BudgetConfig,
  contractId: string | undefined = summary.contractId,
): BudgetCheckResult {
  const override = contractId ? config.perContract?.[contractId] : undefined;
  const appliedLimits: BudgetLimits = {
    maxCpuInstructions: override?.maxCpuInstructions ?? config.maxCpuInstructions,
    maxReadBytes: override?.maxReadBytes ?? config.maxReadBytes,
    maxWriteBytes: override?.maxWriteBytes ?? config.maxWriteBytes,
    maxResourceFee: override?.maxResourceFee ?? config.maxResourceFee,
    maxReadOnlyKeys: override?.maxReadOnlyKeys ?? config.maxReadOnlyKeys,
    maxReadWriteKeys: override?.maxReadWriteKeys ?? config.maxReadWriteKeys,
  };

  const violations: BudgetViolation[] = [];
  const utilization: Record<string, number> = {};

  const checkNumeric = (
    metric: keyof BudgetLimits,
    actual: number,
    limit: number | undefined,
    label: string,
  ) => {
    if (limit === undefined) return;
    utilization[metric] = limit > 0 ? Number(((actual / limit) * 100).toFixed(1)) : 0;
    if (actual > limit) {
      violations.push({
        metric,
        actual,
        limit,
        message: `${label}: ${actual.toLocaleString()} exceeds budget ${limit.toLocaleString()}`,
      });
    }
  };

  checkNumeric("maxCpuInstructions", summary.cpuInstructions, appliedLimits.maxCpuInstructions, "CPU instructions");
  checkNumeric("maxReadBytes", summary.readBytes, appliedLimits.maxReadBytes, "Read bytes");
  checkNumeric("maxWriteBytes", summary.writeBytes, appliedLimits.maxWriteBytes, "Write bytes");
  checkNumeric("maxReadOnlyKeys", summary.readOnlyKeys, appliedLimits.maxReadOnlyKeys, "Read-only keys");
  checkNumeric("maxReadWriteKeys", summary.readWriteKeys, appliedLimits.maxReadWriteKeys, "Read-write keys");

  if (appliedLimits.maxResourceFee !== undefined) {
    const actualFee = BigInt(summary.minResourceFee);
    const limitFee = BigInt(appliedLimits.maxResourceFee);
    utilization.maxResourceFee = limitFee > 0n ? Number(((actualFee * 1000n) / limitFee)) / 10 : 0;
    if (actualFee > limitFee) {
      violations.push({
        metric: "maxResourceFee",
        actual: summary.minResourceFee,
        limit: appliedLimits.maxResourceFee,
        message: `Resource fee: ${summary.minResourceFee} stroops exceeds budget ${appliedLimits.maxResourceFee} stroops`,
      });
    }
  }

  return {
    pass: violations.length === 0,
    contractId,
    appliedLimits,
    violations,
    utilization,
  };
}

export interface ResourceDelta {
  metric: string;
  baseline: number;
  current: number;
  delta: number;
  percentChange: number | null;
}

/**
 * Computes deltas between a baseline ResourceSummary and a current ResourceSummary.
 */
export function diffResources(baseline: ResourceSummary, current: ResourceSummary): ResourceDelta[] {
  const fields: Array<[string, number, number]> = [
    ["cpuInstructions", baseline.cpuInstructions, current.cpuInstructions],
    ["readBytes", baseline.readBytes, current.readBytes],
    ["writeBytes", baseline.writeBytes, current.writeBytes],
    ["minResourceFee", Number(baseline.minResourceFee), Number(current.minResourceFee)],
    ["readOnlyKeys", baseline.readOnlyKeys, current.readOnlyKeys],
    ["readWriteKeys", baseline.readWriteKeys, current.readWriteKeys],
    ["eventCount", baseline.eventCount, current.eventCount],
  ];

  return fields.map(([metric, b, c]) => ({
    metric,
    baseline: b,
    current: c,
    delta: c - b,
    percentChange: b === 0 ? null : Number((((c - b) / b) * 100).toFixed(2)),
  }));
}

/**
 * Renders a BudgetCheckResult as text, JSON, or GitHub-friendly Markdown.
 */
export function formatBudgetReport(
  result: BudgetCheckResult,
  format: "text" | "json" | "markdown" = "text",
): string {
  if (format === "json") {
    return JSON.stringify(result, null, 2);
  }
  if (format === "markdown") {
    const status = result.pass ? "PASS" : "FAIL";
    const lines = [`### Soroban Budget Check: **${status}**`, ""];
    if (result.contractId) lines.push(`Contract: \`${result.contractId}\``, "");
    lines.push("| Metric | Utilization |");
    lines.push("|---|---|");
    for (const [k, v] of Object.entries(result.utilization)) {
      lines.push(`| \`${k}\` | ${v}% |`);
    }
    if (result.violations.length > 0) {
      lines.push("", "#### Violations");
      for (const v of result.violations) {
        lines.push(`- ${v.message}`);
      }
    }
    return lines.join("\n");
  }
  const header = result.pass ? "[PASS] Within Soroban resource budget." : "[FAIL] Soroban resource budget exceeded:";
  return [header, ...result.violations.map((v) => `  - ${v.message}`)].join("\n");
}
