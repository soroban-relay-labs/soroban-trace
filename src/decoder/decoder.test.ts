import assert from "node:assert/strict";
import test from "node:test";
import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  Memo,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";
import { decodeEnvelope } from "./envelope.js";
import { formatScVal, stringifyScVal } from "./scval.js";

const SAMPLE_CONTRACT = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

function buildSampleSorobanTxXdr(): string {
  const kp = Keypair.random();
  const account = new Account(kp.publicKey(), "100");
  const contract = new Contract(SAMPLE_CONTRACT);
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      contract.call(
        "transfer",
        new Address(kp.publicKey()).toScVal(),
        new Address(kp.publicKey()).toScVal(),
        nativeToScVal(1_000_000n, { type: "i128" }),
      ),
    )
    .addMemo(Memo.text("trace-test"))
    .setTimeout(60)
    .build();
  return tx.toXDR();
}

test("formatScVal decodes primitives, collections, and addresses", () => {
  assert.deepEqual(formatScVal(xdr.ScVal.scvVoid()), { type: "void" });
  assert.deepEqual(formatScVal(xdr.ScVal.scvBool(true)), { type: "bool", value: true });
  assert.deepEqual(formatScVal(xdr.ScVal.scvU32(42)), { type: "u32", value: 42 });
  assert.equal(stringifyScVal(formatScVal(xdr.ScVal.scvSymbol("transfer"))), ":transfer");
  assert.equal(stringifyScVal(formatScVal(nativeToScVal(123n, { type: "i128" }))), "123 (i128)");

  const kp = Keypair.random();
  const addrSummary = formatScVal(new Address(kp.publicKey()).toScVal());
  assert.deepEqual(addrSummary, { type: "address", value: kp.publicKey() });
});

test("formatScVal decodes scvContractInstance executables", () => {
  const instance = (executable: xdr.ContractExecutable) =>
    formatScVal(xdr.ScVal.scvContractInstance(new xdr.ScContractInstance({ executable, storage: null })));

  const wasm = instance(xdr.ContractExecutable.contractExecutableWasm(Buffer.alloc(32, 0xab)));
  assert.deepEqual(wasm, { type: "contractInstance", executable: "wasm", wasmHash: "ab".repeat(32) });
  assert.equal(stringifyScVal(wasm), "instance(wasm 0xabababababababab…)");

  const asset = instance(xdr.ContractExecutable.contractExecutableStellarAsset());
  assert.deepEqual(asset, { type: "contractInstance", executable: "stellarAsset" });
  assert.equal(stringifyScVal(asset), "instance(stellarAsset)");
});

test("decodeEnvelope parses Soroban invokeHostFunction transaction", () => {
  const xdrStr = buildSampleSorobanTxXdr();
  const decoded = decodeEnvelope(xdrStr, Networks.TESTNET);

  assert.equal(decoded.envelopeType, "envelopeTypeTx");
  assert.equal(decoded.memo?.type, "text");
  assert.equal(decoded.memo?.value, "trace-test");
  assert.equal(decoded.operations.length, 1);
  assert.equal(decoded.operations[0]?.type, "invokeHostFunction");
  assert.equal(decoded.operations[0]?.contractId, SAMPLE_CONTRACT);
  assert.equal(decoded.operations[0]?.functionName, "transfer");
  assert.equal(decoded.operations[0]?.args?.length, 3);
  assert.ok(decoded.hash && decoded.hash.length === 64);
});

test("decodeEnvelope rejects empty XDR input", () => {
  assert.throws(() => decodeEnvelope("   "), /empty/);
});
