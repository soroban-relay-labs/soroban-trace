# Troubleshooting

- **`soroban-trace needs Node.js 20 or newer` / npm `EBADENGINE` warning**: Check your version with `node --version`. The package requires Node.js 20+ (`engines` in `package.json`), and `npm run setup` stops on anything older. Install a supported version, for example with [nvm](https://github.com/nvm-sh/nvm) (`nvm install 20 && nvm use 20`), then run `npm run setup` again.
- **`Transaction XDR input cannot be empty`**: Pass a base64 string or path to a `.xdr`/`.json` file containing `envelopeXdr`.
- **`Soroban RPC HTTP 4xx/5xx`**: Verify `--rpc-url` matches the selected network (`testnet`, `mainnet`, or `futurenet`).
- **`Budget config not found`**: Run `node dist/cli/index.js init` to generate `soroban-budget.json`.
