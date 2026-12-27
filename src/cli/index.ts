#!/usr/bin/env node
import { Networks } from "@stellar/stellar-sdk";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { diffResources, evaluateBudget, formatBudgetReport, loadBudgetConfig } from "../budget/rules.js";
import { decodeEnvelope } from "../decoder/envelope.js";
import { createRpcClient, summarizeSimulation } from "../simulator/rpc.js";
import type { BudgetConfig, ResourceSummary } from "../types.js";

const NETWORK_MAP: Record<string, { passphrase: string; rpcUrl: string }> = {
  testnet: { passphrase: Networks.TESTNET, rpcUrl: "https://soroban-testnet.stellar.org" },
  mainnet: { passphrase: Networks.PUBLIC, rpcUrl: "https://soroban-rpc.mainnet.stellar.org" },
  futurenet: { passphrase: Networks.FUTURENET, rpcUrl: "https://rpc-futurenet.stellar.org" },
};

function readInput(target: string): string {
  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    const raw = fs.readFileSync(target, "utf-8").trim();
    if (target.endsWith(".json")) {
      const parsed = JSON.parse(raw) as { envelopeXdr?: string };
      if (parsed.envelopeXdr) return parsed.envelopeXdr;
    }
    return raw;
  }
  return target.trim();
}

function getFlag(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

/** Prints a report to stdout, or writes it to `outPath` when --out was given. */
function emit(report: string, outPath: string | undefined): void {
  if (!outPath) {
    console.log(report);
    return;
  }
  const resolved = path.resolve(outPath);
  fs.writeFileSync(resolved, `${report}\n`, "utf-8");
  console.error(`Wrote output to ${resolved}`);
}

function usage(): string {
  return [
    "soroban-trace — Soroban XDR decoder, resource inspector, and CI budget gate",
    "",
    "Commands:",
    "  decode <xdr-or-file> [--network testnet|mainnet|futurenet] [--format json|text] [--out <file>]",
    "  simulate <xdr-or-file> [--rpc-url <url>] [--network testnet|mainnet|futurenet] [--out <file>]",
    "  check <xdr-or-file> --budget <soroban-budget.json> [--format text|json|markdown] [--out <file>]",
    "  diff <baseline.json> <current.json>",
    "  init [--out soroban-budget.json]",
  ].join("\n");
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "--version" || command === "-v") {
    const pkgPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8")) as { version: string };
    console.log(pkg.version);
    return;
  }
  if (!command || command === "--help" || command === "-h") {
    console.log(usage());
    return;
  }

  const networkName = getFlag(rest, "--network") ?? "testnet";
  const net = NETWORK_MAP[networkName];
  if (!net) {
    console.error(`Unknown network "${networkName}". Use testnet, mainnet, or futurenet.`);
    process.exitCode = 2;
    return;
  }

  const outPath = getFlag(rest, "--out");
  if (rest.includes("--out") && (!outPath || outPath.startsWith("--"))) {
    console.error("Missing <file> after --out.");
    process.exitCode = 2;
    return;
  }

  if (command === "decode") {
    const target = rest[0];
    if (!target) {
      console.error("Missing <xdr-or-file> argument.");
      process.exitCode = 2;
      return;
    }
    const format = getFlag(rest, "--format") ?? "json";
    const decoded = decodeEnvelope(readInput(target), net.passphrase);
    if (format === "text") {
      const lines = [
        `Envelope: ${decoded.envelopeType} | Fee: ${decoded.fee} stroops | Ops: ${decoded.operations.length}`,
        ...decoded.operations.map((op) => `  [${op.index}] ${op.summary}`),
      ];
      if (decoded.footprint) {
        lines.push(
          `Footprint: ${decoded.footprint.readOnly.length} RO / ${decoded.footprint.readWrite.length} RW keys | ${decoded.footprint.instructions} insns`,
        );
      }
      emit(lines.join("\n"), outPath);
    } else {
      emit(JSON.stringify(decoded, null, 2), outPath);
    }
    return;
  }

  if (command === "simulate") {
    const target = rest[0];
    if (!target) {
      console.error("Missing <xdr-or-file> argument.");
      process.exitCode = 2;
      return;
    }
    const rpcUrl = getFlag(rest, "--rpc-url") ?? net.rpcUrl;
    const xdrStr = readInput(target);
    const client = createRpcClient({ rpcUrl });
    const sim = await client.simulateTransaction(xdrStr);
    const summary = summarizeSimulation(sim, xdrStr, net.passphrase);
    emit(JSON.stringify(summary, null, 2), outPath);
    return;
  }

  if (command === "check") {
    const target = rest[0];
    const budgetPath = getFlag(rest, "--budget") ?? "soroban-budget.json";
    const format = (getFlag(rest, "--format") ?? "text") as "text" | "json" | "markdown";
    if (!target) {
      console.error("Missing <xdr-or-file> argument.");
      process.exitCode = 2;
      return;
    }
    const config = loadBudgetConfig(budgetPath);
    const decoded = decodeEnvelope(readInput(target), net.passphrase);
    const invokeOp = decoded.operations.find((op) => op.contractId && op.functionName);
    const summary: ResourceSummary = {
      cpuInstructions: decoded.footprint?.instructions ?? 0,
      readBytes: decoded.footprint?.readBytes ?? 0,
      writeBytes: decoded.footprint?.writeBytes ?? 0,
      minResourceFee: decoded.footprint?.resourceFee ?? "0",
      readOnlyKeys: decoded.footprint?.readOnly.length ?? 0,
      readWriteKeys: decoded.footprint?.readWrite.length ?? 0,
      eventCount: 0,
      contractId: invokeOp?.contractId,
      functionName: invokeOp?.functionName,
    };
    const result = evaluateBudget(summary, config);
    emit(formatBudgetReport(result, format), outPath);
    if (!result.pass) process.exitCode = 1;
    return;
  }

  if (command === "diff") {
    const [baselinePath, currentPath] = rest;
    if (!baselinePath || !currentPath) {
      console.error("Usage: soroban-trace diff <baseline.json> <current.json>");
      process.exitCode = 2;
      return;
    }
    const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf-8")) as ResourceSummary;
    const current = JSON.parse(fs.readFileSync(currentPath, "utf-8")) as ResourceSummary;
    console.log(JSON.stringify(diffResources(baseline, current), null, 2));
    return;
  }

  if (command === "init") {
    const budgetPath = path.resolve(outPath ?? "soroban-budget.json");
    const sample: BudgetConfig = {
      name: "default-soroban-budget",
      maxCpuInstructions: 100_000_000,
      maxReadBytes: 131_072,
      maxWriteBytes: 65_536,
      maxResourceFee: "5000000",
      maxReadOnlyKeys: 20,
      maxReadWriteKeys: 10,
    };
    fs.writeFileSync(budgetPath, JSON.stringify(sample, null, 2) + "\n", "utf-8");
    console.log(`Wrote sample budget config to ${budgetPath}`);
    return;
  }

  console.error(`Unknown command "${command}".\n\n${usage()}`);
  process.exitCode = 2;
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
