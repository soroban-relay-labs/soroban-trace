export type ScValSummary =
  | { type: "void" }
  | { type: "bool"; value: boolean }
  | { type: "u32" | "i32"; value: number }
  | { type: "u64" | "i64" | "u128" | "i128" | "u256" | "i256" | "timepoint" | "duration"; value: string }
  | { type: "symbol" | "string" | "address"; value: string }
  | { type: "bytes"; hex: string; length: number }
  | { type: "vec"; items: ScValSummary[] }
  | { type: "map"; entries: Array<{ key: ScValSummary; value: ScValSummary }> }
  | { type: "error"; detail: string }
  | { type: "contractInstance"; executable: "wasm"; wasmHash: string }
  | { type: "contractInstance"; executable: "stellarAsset" }
  | { type: "unknown"; switchName: string };

export interface LedgerKeySummary {
  kind: string;
  durability?: "persistent" | "temporary";
  contractId?: string;
  hashHex?: string;
  rawXdr: string;
}

export interface ResourceFootprint {
  readOnly: LedgerKeySummary[];
  readWrite: LedgerKeySummary[];
  instructions: number;
  readBytes: number;
  writeBytes: number;
  resourceFee: string;
}

export interface AuthEntrySummary {
  credentialType: string;
  address?: string;
  nonce?: string;
  signatureExpirationLedger?: number;
  functionType: string;
  contractId?: string;
  functionName?: string;
  subInvocationCount: number;
}

export interface DecodedOperation {
  index: number;
  type: string;
  source?: string;
  contractId?: string;
  functionName?: string;
  args?: ScValSummary[];
  auth?: AuthEntrySummary[];
  summary: string;
}

export interface DecodedEnvelope {
  envelopeType: string;
  networkPassphrase: string;
  hash?: string;
  sourceAccount?: string;
  sequence?: string;
  fee: string;
  memo?: { type: string; value?: string };
  operations: DecodedOperation[];
  footprint?: ResourceFootprint;
  signatureCount: number;
}

export interface ResourceSummary {
  cpuInstructions: number;
  readBytes: number;
  writeBytes: number;
  minResourceFee: string;
  readOnlyKeys: number;
  readWriteKeys: number;
  eventCount: number;
  contractId?: string;
  functionName?: string;
}

export interface BudgetLimits {
  maxCpuInstructions?: number;
  maxReadBytes?: number;
  maxWriteBytes?: number;
  maxResourceFee?: string;
  maxReadOnlyKeys?: number;
  maxReadWriteKeys?: number;
}

export interface BudgetConfig extends BudgetLimits {
  $schema?: string;
  name?: string;
  perContract?: Record<string, BudgetLimits>;
}

export interface BudgetViolation {
  metric: keyof BudgetLimits;
  actual: number | string;
  limit: number | string;
  message: string;
}

export interface BudgetCheckResult {
  pass: boolean;
  contractId?: string;
  appliedLimits: BudgetLimits;
  violations: BudgetViolation[];
  utilization: Record<string, number>;
}
