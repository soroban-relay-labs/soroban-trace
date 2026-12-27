# Changelog

All notable changes to `soroban-trace` are documented in this file.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) · Versioning: [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- `--out <file>` writes `decode`, `simulate` and `check` output to a file. ([#48](https://github.com/soroban-relay-labs/soroban-trace/issues/48))
- `getNetwork()` on the client returned by `createRpcClient`. ([#17](https://github.com/soroban-relay-labs/soroban-trace/issues/17))
- `npm run setup` stops with a clear message on Node.js older than 20. ([#66](https://github.com/soroban-relay-labs/soroban-trace/issues/66))
- Initial release of `@soroban-relay-labs/soroban-trace` with `decodeEnvelope`, `decodeFootprint`, `decodeAuthEntries`, `formatScVal`, `createRpcClient`, `summarizeSimulation`, `evaluateBudget`, `diffResources`, and the `soroban-trace` CLI.
- Five-module layout, `docs/`, governance templates, CI, docs check, security/CodeQL, Dependabot, malware guard, and auto-labeler workflows.
- Bundled unsigned Testnet invoke fixture (`fixtures/sample-invoke.json`) and budget config example (`fixtures/soroban-budget.example.json`).

## [0.1.0] - 2026-12-26

### Added
- First public scaffold and offline unit test suite (`node:test`).
