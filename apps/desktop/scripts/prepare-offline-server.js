const { spawnSync } = require("node:child_process");
const { rmSync } = require("node:fs");
const path = require("node:path");

const workspaceRoot = path.resolve(__dirname, "../../..");
const stageDirectory = path.join(workspaceRoot, "apps", "desktop", "build", "offline-server");
const safeBuildRoot = path.join(workspaceRoot, "apps", "desktop", "build") + path.sep;

if (!stageDirectory.startsWith(safeBuildRoot)) {
  throw new Error("Refusing to clear a server staging directory outside the desktop build folder.");
}

rmSync(stageDirectory, { recursive: true, force: true });

const result = spawnSync(
  process.platform === "win32" ? "pnpm.cmd" : "pnpm",
  ["--filter", "@scpm/server", "deploy", "--prod", "--legacy", path.relative(workspaceRoot, stageDirectory)],
  { cwd: workspaceRoot, stdio: "inherit", shell: process.platform === "win32" },
);

if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
