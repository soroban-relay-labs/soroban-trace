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

test("createRpcClient posts JSON-RPC getNetwork and returns the network details", async () => {
  let seenUrl = "";
  let seenBody: unknown;
  const network = {
    friendbotUrl: "https://friendbot.stellar.org/",
    passphrase: "Test SDF Network ; September 2015",
    protocolVersion: 23,
  };
  const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    seenUrl = String(url);
    seenBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: network }), { status: 200 });
  }) as typeof fetch;

  const client = createRpcClient({ rpcUrl: "https://example-rpc.invalid", fetchImpl: mockFetch });
  const response = await client.getNetwork();
  assert.deepEqual(response.result, network);
  assert.equal(seenUrl, "https://example-rpc.invalid");
  assert.deepEqual(seenBody, { jsonrpc: "2.0", id: 1, method: "getNetwork" });
});
