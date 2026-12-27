import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Account, Contract, Keypair, Networks, SorobanDataBuilder, TransactionBuilder } from "@stellar/stellar-sdk";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CLI = path.join(ROOT, "dist/cli/index.js");
const FIXTURE = path.join(ROOT, "fixtures/sample-invoke.json");
const BUDGET = path.join(ROOT, "fixtures/soroban-budget.example.json");
const CONTRACT = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

function runCli(...args: string[]): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI, ...args]);
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

async function withTempDir(fn: (dir: string) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "soroban-trace-cli-"));
  try {
    await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Runs the same command with and without --out and checks the file holds what stdout would. */
async function assertOutMatchesStdout(dir: string, args: string[]): Promise<void> {
  const out = path.join(dir, "report.txt");
  const printed = await runCli(...args);
  const written = await runCli(...args, "--out", out);
  assert.notEqual(printed.stdout, "", printed.stderr);
  assert.equal(written.status, printed.status);
  assert.equal(written.stdout, "");
  assert.match(written.stderr, /Wrote output to .*report\.txt/);
  assert.equal(fs.readFileSync(out, "utf-8"), printed.stdout);
}

test("decode --out writes JSON and text output to disk", async () => {
  await withTempDir(async (dir) => {
    await assertOutMatchesStdout(dir, ["decode", FIXTURE]);
    const decoded = JSON.parse(fs.readFileSync(path.join(dir, "report.txt"), "utf-8")) as { operations: unknown[] };
    assert.equal(decoded.operations.length, 1);
    await assertOutMatchesStdout(dir, ["decode", FIXTURE, "--format", "text"]);
  });
});

test("check --out writes the report and still fails the gate", async () => {
  await withTempDir(async (dir) => {
    await assertOutMatchesStdout(dir, ["check", FIXTURE, "--budget", BUDGET, "--format", "markdown"]);

    // A transaction whose declared instructions are over the limit.
    const envelope = new TransactionBuilder(new Account(Keypair.random().publicKey(), "1"), {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(new Contract(CONTRACT).call("ping"))
      .setSorobanData(new SorobanDataBuilder().setResources(2_000, 0, 0).build())
      .setTimeout(60)
      .build()
      .toXDR();
    const strict = path.join(dir, "strict.json");
    const out = path.join(dir, "failed.json");
    fs.writeFileSync(strict, JSON.stringify({ name: "strict", maxCpuInstructions: 1_000 }));
    const failed = await runCli("check", envelope, "--budget", strict, "--format", "json", "--out", out);
    assert.equal(failed.status, 1);
    assert.equal((JSON.parse(fs.readFileSync(out, "utf-8")) as { pass: boolean }).pass, false);
  });
});

test("simulate --out writes the resource summary to disk", async () => {
  const server = http.createServer((_req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { minResourceFee: "123", cost: { cpuInsns: "456" } } }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address() as AddressInfo;
    await withTempDir(async (dir) => {
      await assertOutMatchesStdout(dir, ["simulate", FIXTURE, "--rpc-url", `http://127.0.0.1:${port}`]);
    });
  } finally {
    server.close();
  }
});

test("--out without a file name is an error", async () => {
  for (const args of [["--out"], ["--out", "--format", "text"]]) {
    const res = await runCli("decode", FIXTURE, ...args);
    assert.equal(res.status, 2);
    assert.equal(res.stdout, "");
    assert.match(res.stderr, /Missing <file> after --out/);
  }
});
