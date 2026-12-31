# Changelog

All notable changes to `soroban-trace` are documented in this file.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) · Versioning: [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Single-file offline HTML trace exporter (`decode --format html`, `renderEnvelopeHtml` / `escapeHtml` in `src/cli/html.ts`) with inline responsive CSS, collapsible `<details>` sections, zero external assets, and strict HTML escaping tests.
- Reusable composite GitHub Action (`action.yml` + `scripts/action-check.sh`) running `soroban-trace check` and exporting `pass` / `report` outputs (with markdown job summary support), verified in CI against `fixtures/sample-invoke.json`.
- Tag-triggered release workflow (`.github/workflows/release.yml`, `v*.*.*`): verifies the tag matches `package.json`, runs lint, typecheck, tests and a tarball smoke test (`scripts/release-smoke.mjs`), then publishes with `npm publish --provenance` (dry-run only when `NPM_TOKEN` is unset).
- Initial release of `@soroban-relay-labs/soroban-trace` with `decodeEnvelope`, `decodeFootprint`, `decodeAuthEntries`, `formatScVal`, `createRpcClient`, `summarizeSimulation`, `evaluateBudget`, `diffResources`, and the `soroban-trace` CLI.
- `maxEventCount` budget limit: `evaluateBudget` reports a violation when a call emits more contract events than allowed. It is validated by `loadBudgetConfig` and can be set per contract.
- Five-module layout, `docs/`, governance templates, CI, docs check, security/CodeQL, Dependabot, malware guard, and auto-labeler workflows.
- `decodeEnvelope` includes the hex hash of `memoReturn` memos (`{ type: "return", value }`), and decodes memos on legacy v0 envelopes. The memo logic is exported as `decodeMemo`.
- Bundled unsigned Testnet invoke fixture (`fixtures/sample-invoke.json`) and budget config example (`fixtures/soroban-budget.example.json`).
- README badges for the supported Node.js version (`>=20`, from `engines.node`) and the package version. `npm run docs:check` fails if the Node.js badge stops matching `package.json`.

## [0.1.0] - 2026-12-26

### Added
- First public scaffold and offline unit test suite (`node:test`).
