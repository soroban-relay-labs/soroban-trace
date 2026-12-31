import type { DecodedEnvelope, DecodedOperation, LedgerKeySummary, ResourceFootprint } from "../types.js";

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: unknown): string {
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch);
}

function renderKeyList(title: string, keys: LedgerKeySummary[]): string {
  if (keys.length === 0) {
    return `<details><summary>${escapeHtml(title)} (0)</summary><p class="muted">None</p></details>`;
  }
  const rows = keys
    .map(
      (k) => `<tr>
        <td><code>${escapeHtml(k.kind)}</code></td>
        <td>${k.durability ? escapeHtml(k.durability) : '<span class="muted">—</span>'}</td>
        <td><code>${k.contractId ? escapeHtml(k.contractId) : "—"}</code></td>
        <td><details><summary>Raw XDR</summary><pre>${escapeHtml(k.rawXdr)}</pre></details></td>
      </tr>`,
    )
    .join("\n");

  return `<details open>
    <summary>${escapeHtml(title)} (${keys.length})</summary>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Kind</th><th>Durability</th><th>Contract</th><th>XDR</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </details>`;
}

function renderFootprint(footprint: ResourceFootprint | undefined): string {
  if (!footprint) {
    return `<section class="card"><h2>Resource Footprint</h2><p class="muted">No Soroban resource footprint present on this envelope.</p></section>`;
  }
  return `<section class="card">
    <h2>Resource Footprint</h2>
    <div class="metrics">
      <div class="metric"><span class="label">CPU Instructions</span><span class="val">${escapeHtml(footprint.instructions.toLocaleString("en-US"))}</span></div>
      <div class="metric"><span class="label">Read Bytes</span><span class="val">${escapeHtml(footprint.readBytes.toLocaleString("en-US"))}</span></div>
      <div class="metric"><span class="label">Write Bytes</span><span class="val">${escapeHtml(footprint.writeBytes.toLocaleString("en-US"))}</span></div>
      <div class="metric"><span class="label">Resource Fee</span><span class="val">${escapeHtml(footprint.resourceFee)} stroops</span></div>
      <div class="metric"><span class="label">RO / RW Keys</span><span class="val">${footprint.readOnly.length} / ${footprint.readWrite.length}</span></div>
    </div>
    ${renderKeyList("Read-Only Keys", footprint.readOnly)}
    ${renderKeyList("Read-Write Keys", footprint.readWrite)}
  </section>`;
}

function renderOperation(op: DecodedOperation): string {
  const argsBlock =
    op.args && op.args.length > 0
      ? `<details><summary>Arguments (${op.args.length})</summary><pre>${escapeHtml(JSON.stringify(op.args, null, 2))}</pre></details>`
      : "";

  const authBlock =
    op.auth && op.auth.length > 0
      ? `<details><summary>Auth Entries (${op.auth.length})</summary>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Credential</th><th>Address</th><th>Function</th><th>Contract</th><th>Sub-invocations</th></tr></thead>
              <tbody>${op.auth
                .map(
                  (a) => `<tr>
                    <td><code>${escapeHtml(a.credentialType)}</code></td>
                    <td><code>${a.address ? escapeHtml(a.address) : "—"}</code></td>
                    <td><code>${a.functionName ? escapeHtml(a.functionName) : escapeHtml(a.functionType)}</code></td>
                    <td><code>${a.contractId ? escapeHtml(a.contractId) : "—"}</code></td>
                    <td>${escapeHtml(a.subInvocationCount)}</td>
                  </tr>`,
                )
                .join("\n")}</tbody>
            </table>
          </div>
        </details>`
      : "";

  return `<details class="op" open>
    <summary><strong>[${escapeHtml(op.index)}] ${escapeHtml(op.type)}</strong> — ${escapeHtml(op.summary)}</summary>
    <dl class="kv">
      ${op.source ? `<dt>Source</dt><dd><code>${escapeHtml(op.source)}</code></dd>` : ""}
      ${op.contractId ? `<dt>Contract</dt><dd><code>${escapeHtml(op.contractId)}</code></dd>` : ""}
      ${op.functionName ? `<dt>Function</dt><dd><code>${escapeHtml(op.functionName)}</code></dd>` : ""}
    </dl>
    ${argsBlock}
    ${authBlock}
  </details>`;
}

function resolveNetworkLabel(passphrase: string): string {
  if (passphrase === "Test SDF Network ; September 2015") return "testnet";
  if (passphrase === "Public Global Stellar Network ; September 2015") return "mainnet";
  if (passphrase === "Test SDF Future Network ; October 2022") return "futurenet";
  return "custom";
}

export function renderEnvelopeHtml(decoded: DecodedEnvelope, networkLabel?: string): string {
  const networkDisplay = networkLabel ?? resolveNetworkLabel(decoded.networkPassphrase);
  const memoText = decoded.memo
    ? decoded.memo.value
      ? `${decoded.memo.type}: ${decoded.memo.value}`
      : decoded.memo.type
    : "none";

  const operationsHtml =
    decoded.operations.length > 0
      ? decoded.operations.map(renderOperation).join("\n")
      : `<p class="muted">No operations decoded.</p>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>soroban-trace report — ${escapeHtml(decoded.envelopeType)}</title>
<style>
  :root {
    --bg: #f6f8fa;
    --card: #ffffff;
    --fg: #1f2328;
    --muted: #656d76;
    --border: #d0d7de;
    --accent: #0969da;
    --code-bg: #eff1f3;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0d1117;
      --card: #161b22;
      --fg: #e6edf3;
      --muted: #8b949e;
      --border: #30363d;
      --accent: #58a6ff;
      --code-bg: #21262d;
    }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 24px 16px 48px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    background: var(--bg);
    color: var(--fg);
    line-height: 1.5;
  }
  .container { max-width: 980px; margin: 0 auto; display: grid; gap: 16px; }
  header h1 { margin: 0 0 4px; font-size: 1.4rem; }
  header p { margin: 0; color: var(--muted); font-size: 0.9rem; }
  .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 16px 20px;
  }
  h2 { margin: 0 0 12px; font-size: 1.05rem; }
  .kv { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; margin: 0; }
  .kv dt { color: var(--muted); font-weight: 600; }
  .kv dd { margin: 0; word-break: break-all; }
  .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 12px; }
  .metric { border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; }
  .metric .label { display: block; font-size: 0.78rem; color: var(--muted); }
  .metric .val { font-size: 1rem; font-weight: 600; }
  details { border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; margin-top: 10px; }
  summary { cursor: pointer; font-weight: 500; }
  code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 0.85em; }
  code { background: var(--code-bg); padding: 1px 5px; border-radius: 4px; }
  pre { background: var(--code-bg); padding: 10px; border-radius: 6px; overflow-x: auto; white-space: pre-wrap; word-break: break-all; margin: 8px 0 0; }
  .table-wrap { overflow-x: auto; margin-top: 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--border); vertical-align: top; }
  .muted { color: var(--muted); }
  footer { color: var(--muted); font-size: 0.8rem; text-align: center; }
</style>
</head>
<body>
<main class="container">
  <header class="card">
    <h1>soroban-trace Report</h1>
    <p>Self-contained offline trace for <code>${escapeHtml(decoded.envelopeType)}</code></p>
  </header>

  <section class="card">
    <h2>Envelope Summary</h2>
    <dl class="kv">
      <dt>Envelope Type</dt><dd><code>${escapeHtml(decoded.envelopeType)}</code></dd>
      <dt>Network</dt><dd>${escapeHtml(networkDisplay)}</dd>
      ${decoded.hash ? `<dt>Hash</dt><dd><code>${escapeHtml(decoded.hash)}</code></dd>` : ""}
      ${decoded.sourceAccount ? `<dt>Source Account</dt><dd><code>${escapeHtml(decoded.sourceAccount)}</code></dd>` : ""}
      ${decoded.sequence ? `<dt>Sequence</dt><dd><code>${escapeHtml(decoded.sequence)}</code></dd>` : ""}
      <dt>Fee</dt><dd>${escapeHtml(decoded.fee)} stroops</dd>
      <dt>Memo</dt><dd>${escapeHtml(memoText)}</dd>
      <dt>Signatures</dt><dd>${escapeHtml(decoded.signatureCount)}</dd>
    </dl>
  </section>

  <section class="card">
    <h2>Operations (${decoded.operations.length})</h2>
    ${operationsHtml}
  </section>

  ${renderFootprint(decoded.footprint)}

  <footer>Generated by soroban-trace · zero external assets · offline-safe HTML</footer>
</main>
</body>
</html>
`;
}
