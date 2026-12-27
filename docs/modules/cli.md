# Module 4: CLI & Formatters (`module:cli`)

Files: `src/cli/index.ts`, `src/cli/index.test.ts`, `src/index.ts`, `src/types.ts`.
Commands: `decode`, `simulate`, `check`, `diff`, `init`.

`decode`, `simulate` and `check` accept `--out <file>` to write their output to a file instead of stdout, in the chosen `--format`. The file is replaced if it exists, a confirmation goes to stderr, and `check` still exits with code 1 when the budget fails.
