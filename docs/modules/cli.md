# Module 4: CLI & Formatters (`module:cli`)

Files: `src/cli/index.ts`, `src/cli/html.ts`, `src/cli/html.test.ts`, `src/index.ts`, `src/types.ts`.
Commands: `decode`, `simulate`, `check`, `diff`, `init`.

## HTML trace report (`--format html`)

Export a self-contained, zero-dependency HTML report from `decode` that opens offline with no external CDN assets or `<script>` tags:

```bash
soroban-trace decode fixtures/sample-invoke.json --format html > trace-report.html
```

All untrusted and decoded fields are strictly HTML-escaped; sections for operations, arguments, auth entries, and footprint keys use native collapsible `<details>` elements.

## Reading from stdin

`decode`, `simulate`, and `check` read the base64 XDR from stdin when `<xdr-or-file>` is `-`:

```bash
echo "$XDR" | soroban-trace decode -
```

## Exit codes

| Code | Meaning |
|---|---|
| `0` | The command succeeded. For `check`, every budget limit was met. |
| `1` | `check` found a budget violation, or a command failed at runtime (invalid XDR, unreadable file or budget config, RPC or simulation error). |
| `2` | Usage error: unknown command, unknown `--network`, or a missing required argument. |

`diff` only reports differences. It exits `0` even when resource usage went up.

## CI examples

Any non-zero exit code fails the step, so a budget gate needs no extra handling:

```yaml
- name: Check Soroban budget
  run: soroban-trace check tx.xdr --budget soroban-budget.json
```

To report usage errors separately from budget or runtime failures:

```bash
code=0
soroban-trace check tx.xdr --budget soroban-budget.json || code=$?
case "$code" in
  0) echo "Within budget" ;;
  1) echo "Over budget, or the check failed to run (see output above)" ;;
  2) echo "Invalid soroban-trace arguments" ;;
esac
exit "$code"
```
