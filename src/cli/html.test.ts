import { Networks } from "@stellar/stellar-sdk";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { decodeEnvelope } from "../decoder/envelope.js";
import type { DecodedEnvelope } from "../types.js";
import { escapeHtml, renderEnvelopeHtml } from "./html.js";

test("escapeHtml escapes dangerous HTML characters", () => {
  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    `&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;`,
  );
});

test("renderEnvelopeHtml produces self-contained offline HTML with escaped values", () => {
  const untrusted: DecodedEnvelope = {
    envelopeType: `<img src=x onerror=alert(1)>`,
    networkPassphrase: `Test "Network" & 'Friends'`,
    fee: "100",
    memo: { type: "text", value: `<script>evil()</script>` },
    signatureCount: 0,
    operations: [
      {
        index: 0,
        type: "invokeHostFunction",
        summary: `call <danger> "fn"`,
        contractId: `C<INJECT>`,
        functionName: `bad'fn`,
        args: [{ type: "string", value: `<svg onload=alert(1)>` }],
      },
    ],
  };

  const html = renderEnvelopeHtml(untrusted);
  assert.ok(html.startsWith("<!doctype html>"));
  assert.ok(!html.includes("<script"));
  assert.ok(!html.includes("<img src="));
  assert.ok(!html.includes("<svg onload="));
  assert.ok(!/<link\b/i.test(html));
  assert.ok(!/https?:\/\//i.test(html));
  assert.ok(html.includes("&lt;script&gt;evil()&lt;/script&gt;"));
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.ok(html.includes("&lt;svg onload=alert(1)&gt;"));
});

test("renderEnvelopeHtml renders sample-invoke fixture cleanly", () => {
  const fixturePath = path.resolve(process.cwd(), "fixtures/sample-invoke.json");
  const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf-8")) as { envelopeXdr: string; contractId: string };
  const decoded = decodeEnvelope(fixture.envelopeXdr, Networks.TESTNET);
  const html = renderEnvelopeHtml(decoded);

  assert.ok(html.includes("soroban-trace Report"));
  assert.ok(html.includes(fixture.contractId));
  assert.ok(html.includes("Resource Footprint"));
  assert.ok(!/<script\b/i.test(html));
});
