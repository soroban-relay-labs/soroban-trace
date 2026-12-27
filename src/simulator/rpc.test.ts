import assert from "node:assert/strict";
import test from "node:test";
import { createRpcClient, summarizeSimulation } from "./rpc.js";

test("summarizeSimulation normalizes cost, fees, and event count", () => {
  const summary = summarizeSimulation({
    jsonrpc: "2.0",
    id: 1,
    result: {
      latestLedger: 12345,
      minResourceFee: "250000",
      cost: { cpuInsns: "1234567", memBytes: "4096" },
      events: ["ev1", "ev2"],
    },
  });

  assert.equal(summary.cpuInstructions, 1_234_567);
  assert.equal(summary.readBytes, 4096);
  assert.equal(summary.minResourceFee, "250000");
  assert.equal(summary.eventCount, 2);
});

test("summarizeSimulation throws on RPC or simulation error", () => {
  assert.throws(
    () => summarizeSimulation({ jsonrpc: "2.0", id: 1, error: { code: -32600, message: "bad request" } }),
    /bad request/,
  );
  assert.throws(
    () => summarizeSimulation({ jsonrpc: "2.0", id: 1, result: { error: "HostError: trap" } }),
    /HostError: trap/,
  );
});

test("createRpcClient accepts only valid http and https URLs", () => {
  assert.throws(() => createRpcClient({ rpcUrl: "ftp://example.com" }), /must start with http:\/\/ or https:\/\//);
  assert.throws(() => createRpcClient({ rpcUrl: "localhost:8000" }), /must start with http:\/\/ or https:\/\//);
  assert.throws(() => createRpcClient({ rpcUrl: "not a url" }), /not a valid URL/);
  assert.equal(createRpcClient({ rpcUrl: "http://localhost:8000/soroban/rpc" }).rpcUrl, "http://localhost:8000/soroban/rpc");
  assert.equal(createRpcClient({ rpcUrl: "https://example.com" }).rpcUrl, "https://example.com");
});

test("createRpcClient posts JSON-RPC getHealth payload", async () => {
  let seenBody = "";
  const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    seenBody = String(init?.body ?? "");
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { status: "healthy" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const client = createRpcClient({ rpcUrl: "https://example-rpc.invalid", fetchImpl: mockFetch });
  const health = await client.getHealth();
  assert.equal(health.result?.status, "healthy");
  assert.match(seenBody, /"method":"getHealth"/);
});
