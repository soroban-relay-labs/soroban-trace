import { decodeEnvelope } from "../decoder/envelope.js";
import type { ResourceSummary } from "../types.js";

export interface SimulateRpcResponse {
  jsonrpc: string;
  id: number | string;
  result?: {
    latestLedger?: number;
    minResourceFee?: string;
    cost?: {
      cpuInsns?: string;
      memBytes?: string;
    };
    transactionData?: string;
    events?: string[];
    results?: Array<{ xdr?: string; auth?: string[] }>;
    error?: string;
  };
  error?: { code: number; message: string };
}

export interface RpcClientOptions {
  rpcUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Minimal JSON-RPC client for Soroban RPC health, ledger, and simulation calls.
 */
export function createRpcClient(options: RpcClientOptions) {
  const { rpcUrl, timeoutMs = 15_000 } = options;
  if (!rpcUrl || typeof rpcUrl !== "string") {
    throw new Error("rpcUrl must be a non-empty string.");
  }
  let protocol: string;
  try {
    protocol = new URL(rpcUrl).protocol;
  } catch {
    throw new Error(`rpcUrl is not a valid URL: "${rpcUrl}".`);
  }
  if (protocol !== "http:" && protocol !== "https:") {
    throw new Error(`rpcUrl must start with http:// or https://, got "${rpcUrl}".`);
  }
  const fetchFn = options.fetchImpl ?? globalThis.fetch;

  async function call<T>(method: string, params?: Record<string, unknown>): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, ...(params ? { params } : {}) }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Soroban RPC HTTP ${res.status} for ${method}`);
      }
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    rpcUrl,
    getHealth: () => call<{ result?: { status: string; latestLedger?: number } }>("getHealth"),
    getLatestLedger: () => call<{ result?: { id: string; sequence: number; protocolVersion: number } }>("getLatestLedger"),
    simulateTransaction: (transaction: string) =>
      call<SimulateRpcResponse>("simulateTransaction", { transaction }),
  };
}

/**
 * Normalizes a Soroban RPC simulateTransaction response and optional base envelope
 * into a flat ResourceSummary suitable for budget enforcement and diffing.
 */
export function summarizeSimulation(
  response: SimulateRpcResponse,
  transactionXdr?: string,
  networkPassphrase?: string,
): ResourceSummary {
  if (response.error) {
    throw new Error(`RPC error (${response.error.code}): ${response.error.message}`);
  }
  const result = response.result;
  if (!result) {
    throw new Error("Missing result field in simulateTransaction response.");
  }
  if (result.error) {
    throw new Error(`Simulation failed: ${result.error}`);
  }

  let readOnlyKeys = 0;
  let readWriteKeys = 0;
  let contractId: string | undefined;
  let functionName: string | undefined;
  let readBytes = 0;
  let writeBytes = 0;

  if (transactionXdr) {
    const decoded = decodeEnvelope(transactionXdr, networkPassphrase);
    const invokeOp = decoded.operations.find((op) => op.contractId && op.functionName);
    contractId = invokeOp?.contractId;
    functionName = invokeOp?.functionName;
    if (decoded.footprint) {
      readOnlyKeys = decoded.footprint.readOnly.length;
      readWriteKeys = decoded.footprint.readWrite.length;
      readBytes = decoded.footprint.readBytes;
      writeBytes = decoded.footprint.writeBytes;
    }
  }

  return {
    cpuInstructions: Number(result.cost?.cpuInsns ?? 0),
    readBytes: readBytes || Number(result.cost?.memBytes ?? 0),
    writeBytes,
    minResourceFee: result.minResourceFee ?? "0",
    readOnlyKeys,
    readWriteKeys,
    eventCount: result.events?.length ?? 0,
    contractId,
    functionName,
  };
}
