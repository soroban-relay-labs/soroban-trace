# soroban-trace

[![CI](https://github.com/soroban-relay-labs/soroban-trace/actions/workflows/ci.yml/badge.svg)](https://github.com/soroban-relay-labs/soroban-trace/actions/workflows/ci.yml)
[![Docs](https://github.com/soroban-relay-labs/soroban-trace/actions/workflows/docs.yml/badge.svg)](https://github.com/soroban-relay-labs/soroban-trace/actions/workflows/docs.yml)
[![Security](https://github.com/soroban-relay-labs/soroban-trace/actions/workflows/security.yml/badge.svg)](https://github.com/soroban-relay-labs/soroban-trace/actions/workflows/security.yml)
[![Malware guard](https://github.com/soroban-relay-labs/soroban-trace/actions/workflows/malware-guard.yml/badge.svg)](https://github.com/soroban-relay-labs/soroban-trace/actions/workflows/malware-guard.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)

**A TypeScript CLI and library for Soroban developers that complements `stellar-cli` and Soroban RPC by decoding transaction XDR envelopes, inspecting resource footprints, and enforcing CI fee-budget gates before deployment.**

`soroban-trace` does not replace `stellar-cli`, `soroban-sdk`, or Soroban RPC — it turns raw transaction XDR envelopes and `simulateTransaction` responses into readable summaries, diffs, and pass/fail CI checks.

---

## Architecture

```text
  Base64 XDR / fixtures/sample-invoke.json
       │
       ▼
  src/decoder/ (decodeEnvelope, formatScVal, decodeFootprint, decodeAuthEntries)
       │
       ├──▶ src/simulator/ (createRpcClient, summarizeSimulation) ──▶ Soroban RPC
       │
       ▼
  src/budget/ (loadBudgetConfig, evaluateBudget, diffResources, formatBudgetReport)
       │
       ▼
  src/cli/index.ts (decode | simulate | check | diff | init)
```

See [docs/architecture.md](docs/architecture.md) for module boundaries and dataflow.

---

## Quickstart (3 minutes)

Open in the [Dev Container](.devcontainer/devcontainer.json) or run locally with **Node.js 20+**:

```bash
git clone https://github.com/soroban-relay-labs/soroban-trace.git
cd soroban-trace
npm run setup
npm test
```

Inspect the bundled unsigned Testnet fixture ([`fixtures/sample-invoke.json`](fixtures/sample-invoke.json)):

```bash
node dist/cli/index.js decode fixtures/sample-invoke.json --format text
node dist/cli/index.js check fixtures/sample-invoke.json --budget fixtures/soroban-budget.example.json --format markdown
```

---

## Modules

| Module | Label | Owned Paths | Docs |
|---|---|---|---|
| **1 — XDR Decoder & Footprint** | `module:xdr-decoder` | `src/decoder/{envelope,footprint,scval}.ts`, `src/decoder/decoder.test.ts` | [docs/modules/xdr-decoder.md](docs/modules/xdr-decoder.md) |
| **2 — RPC Simulation Client** | `module:simulator` | `src/simulator/rpc.ts`, `src/simulator/rpc.test.ts` | [docs/modules/simulator.md](docs/modules/simulator.md) |
| **3 — Budget Rules & Diffing** | `module:budget-rules` | `src/budget/rules.ts`, `src/budget/rules.test.ts` | [docs/modules/budget-rules.md](docs/modules/budget-rules.md) |
| **4 — CLI & Formatters** | `module:cli` | `src/cli/index.ts`, `src/index.ts`, `src/types.ts` | [docs/modules/cli.md](docs/modules/cli.md) |
| **5 — Fixtures, Docs & DX** | `module:docs-dx` | `fixtures/**`, `docs/**`, `scripts/**`, `.github/**`, `.devcontainer/**` | [docs/modules/docs-dx.md](docs/modules/docs-dx.md) |

---

## Configuration

| Option / Field | Default | Description |
|---|---|---|
| `--network` | `testnet` | `testnet`, `mainnet`, or `futurenet` passphrase & RPC defaults |
| `--rpc-url` | Per-network default | Custom Soroban RPC URL for `simulate` |
| `--budget` | `soroban-budget.json` | Path to JSON budget policy (`loadBudgetConfig`) |
| `--format` | `json` / `text` | Output format (`text`, `json`, `markdown`) |
| `--out` | stdout | Write `decode`, `simulate` or `check` output to this file |
| `maxCpuInstructions` | `100000000` (example) | Maximum allowed CPU instructions |
| `maxReadBytes` / `maxWriteBytes` | `131072` / `65536` | Footprint byte budgets |
| `maxResourceFee` | `"5000000"` | Maximum resource fee in stroops (stringified `BigInt`) |
| `perContract` | `{}` | Optional map of `C...` contract IDs to override limits |

See [docs/configuration.md](docs/configuration.md) for the complete schema.

---

## Documentation & Community

- [Documentation Index](docs/README.md) — [Install](docs/install.md) · [Configuration](docs/configuration.md) · [Architecture](docs/architecture.md) · [Troubleshooting](docs/troubleshooting.md)
- [ISSUES.md](ISSUES.md) — Scoped backlog mirrored 1:1 to GitHub issues
- [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) · [CHANGELOG.md](CHANGELOG.md) · [LICENSE](LICENSE) (Apache-2.0)
