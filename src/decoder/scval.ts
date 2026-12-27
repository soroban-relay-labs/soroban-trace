import { Address, xdr } from "@stellar/stellar-sdk";
import type { ScValSummary } from "../types.js";

/**
 * Converts a Soroban xdr.ScVal into a deterministic, JSON-serializable summary.
 */
export function formatScVal(val: xdr.ScVal): ScValSummary {
  const sw = val.switch().name;
  switch (sw) {
    case "scvVoid":
      return { type: "void" };
    case "scvBool":
      return { type: "bool", value: val.b() };
    case "scvU32":
      return { type: "u32", value: val.u32() };
    case "scvI32":
      return { type: "i32", value: val.i32() };
    case "scvU64":
      return { type: "u64", value: val.u64().toString() };
    case "scvI64":
      return { type: "i64", value: val.i64().toString() };
    case "scvTimepoint":
      return { type: "timepoint", value: val.timepoint().toString() };
    case "scvDuration":
      return { type: "duration", value: val.duration().toString() };
    case "scvU128": {
      const p = val.u128();
      const combined = (BigInt(p.hi().toString()) << 64n) | BigInt.asUintN(64, BigInt(p.lo().toString()));
      return { type: "u128", value: combined.toString() };
    }
    case "scvI128": {
      const p = val.i128();
      const hi = BigInt.asIntN(64, BigInt(p.hi().toString()));
      const lo = BigInt.asUintN(64, BigInt(p.lo().toString()));
      return { type: "i128", value: ((hi << 64n) | lo).toString() };
    }
    case "scvU256": {
      const p = val.u256();
      const v =
        (BigInt.asUintN(64, BigInt(p.hiHi().toString())) << 192n) |
        (BigInt.asUintN(64, BigInt(p.hiLo().toString())) << 128n) |
        (BigInt.asUintN(64, BigInt(p.loHi().toString())) << 64n) |
        BigInt.asUintN(64, BigInt(p.loLo().toString()));
      return { type: "u256", value: v.toString() };
    }
    case "scvI256": {
      const p = val.i256();
      const v =
        (BigInt.asIntN(64, BigInt(p.hiHi().toString())) << 192n) |
        (BigInt.asUintN(64, BigInt(p.hiLo().toString())) << 128n) |
        (BigInt.asUintN(64, BigInt(p.loHi().toString())) << 64n) |
        BigInt.asUintN(64, BigInt(p.loLo().toString()));
      return { type: "i256", value: v.toString() };
    }
    case "scvSymbol":
      return { type: "symbol", value: val.sym().toString() };
    case "scvString":
      return { type: "string", value: val.str().toString() };
    case "scvAddress":
      return { type: "address", value: Address.fromScAddress(val.address()).toString() };
    case "scvBytes": {
      const buf = val.bytes();
      return { type: "bytes", hex: Buffer.from(buf).toString("hex"), length: buf.length };
    }
    case "scvVec": {
      const items = val.vec() ?? [];
      return { type: "vec", items: items.map(formatScVal) };
    }
    case "scvMap": {
      const entries = val.map() ?? [];
      return {
        type: "map",
        entries: entries.map((e) => ({ key: formatScVal(e.key()), value: formatScVal(e.val()) })),
      };
    }
    case "scvError": {
      const err = val.error();
      const kind = err.switch().name;
      if (kind === "sceContract") {
        return { type: "error", detail: `Contract(#${err.contractCode()})` };
      }
      return { type: "error", detail: `${kind}(${err.code().name})` };
    }
    case "scvContractInstance": {
      const executable = val.instance().executable();
      if (executable.switch().name === "contractExecutableWasm") {
        return {
          type: "contractInstance",
          executable: "wasm",
          wasmHash: Buffer.from(executable.wasmHash()).toString("hex"),
        };
      }
      return { type: "contractInstance", executable: "stellarAsset" };
    }
    default:
      return { type: "unknown", switchName: sw };
  }
}

/**
 * Formats an ScValSummary into a concise single-line human-readable string.
 */
export function stringifyScVal(s: ScValSummary): string {
  switch (s.type) {
    case "void":
      return "void";
    case "bool":
    case "u32":
    case "i32":
      return String(s.value);
    case "u64":
    case "i64":
    case "u128":
    case "i128":
    case "u256":
    case "i256":
    case "timepoint":
    case "duration":
      return `${s.value} (${s.type})`;
    case "symbol":
      return `:${s.value}`;
    case "string":
      return JSON.stringify(s.value);
    case "address":
      return s.value;
    case "bytes":
      return `0x${s.hex.slice(0, 16)}${s.hex.length > 16 ? "…" : ""} (${s.length}B)`;
    case "vec":
      return `[${s.items.map(stringifyScVal).join(", ")}]`;
    case "map":
      return `{${s.entries.map((e) => `${stringifyScVal(e.key)}: ${stringifyScVal(e.value)}`).join(", ")}}`;
    case "error":
      return s.detail;
    case "contractInstance":
      return s.executable === "wasm" ? `instance(wasm 0x${s.wasmHash.slice(0, 16)}…)` : "instance(stellarAsset)";
    case "unknown":
      return `<${s.switchName}>`;
  }
}
