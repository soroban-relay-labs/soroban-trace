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

test("stringifyScVal formats vec, map, bytes, and error values", () => {
  const text = (val: xdr.ScVal) => stringifyScVal(formatScVal(val));

  assert.equal(text(xdr.ScVal.scvVec([])), "[]");
  assert.equal(
    text(xdr.ScVal.scvVec([xdr.ScVal.scvU32(1), xdr.ScVal.scvSymbol("a"), xdr.ScVal.scvVec([xdr.ScVal.scvBool(false)])])),
    "[1, :a, [false]]",
  );

  const entry = (key: string, val: xdr.ScVal) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val });
  assert.equal(text(xdr.ScVal.scvMap([])), "{}");
  assert.equal(
    text(xdr.ScVal.scvMap([entry("amount", nativeToScVal(5n, { type: "i128" })), entry("memo", xdr.ScVal.scvString("hi"))])),
    '{:amount: 5 (i128), :memo: "hi"}',
  );

  // 16 hex characters (8 bytes) print in full; anything longer is cut there.
  assert.equal(text(xdr.ScVal.scvBytes(Buffer.alloc(0))), "0x (0B)");
  assert.equal(text(xdr.ScVal.scvBytes(Buffer.from("0011223344556677", "hex"))), "0x0011223344556677 (8B)");
  assert.equal(text(xdr.ScVal.scvBytes(Buffer.from("001122334455667788", "hex"))), "0x0011223344556677… (9B)");

  assert.equal(text(xdr.ScVal.scvError(xdr.ScError.sceContract(7))), "Contract(#7)");
  assert.equal(
    text(xdr.ScVal.scvError(xdr.ScError.sceBudget(xdr.ScErrorCode.scecExceededLimit()))),
    "sceBudget(scecExceededLimit)",
  );
});

test("stringifyScVal formats the remaining scalar, address, and unknown values", () => {
  assert.equal(stringifyScVal({ type: "void" }), "void");
  assert.equal(stringifyScVal({ type: "bool", value: true }), "true");
  assert.equal(stringifyScVal({ type: "i32", value: -3 }), "-3");
  for (const type of ["u64", "i64", "u128", "i128", "u256", "i256", "timepoint", "duration"] as const) {
    assert.equal(stringifyScVal({ type, value: "9" }), `9 (${type})`);
  }
  assert.equal(stringifyScVal({ type: "address", value: SAMPLE_CONTRACT }), SAMPLE_CONTRACT);
  assert.equal(stringifyScVal({ type: "unknown", switchName: "scvLedgerKeyNonce" }), "<scvLedgerKeyNonce>");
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
