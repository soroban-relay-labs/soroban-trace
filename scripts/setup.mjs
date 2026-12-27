import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const MIN_NODE_MAJOR = 20;
if (Number(process.versions.node.split(".")[0]) < MIN_NODE_MAJOR) {
  console.error(
    `soroban-trace needs Node.js ${MIN_NODE_MAJOR} or newer, but this is ${process.version}. ` +
      "Install a newer version (for example `nvm install 20`) and run `npm run setup` again.",
  );
  process.exit(1);
}

const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const args = fs.existsSync(path.join(process.cwd(), "package-lock.json")) ? ["ci"] : ["install"];
const res = spawnSync(npmCmd, args, { stdio: "inherit", shell: process.platform === "win32" });
if (res.status !== 0) process.exit(res.status ?? 1);
console.log("Setup complete. Run `npm test` to build and verify soroban-trace.");
