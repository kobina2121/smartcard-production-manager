// apps/desktop/src/main/index.ts
import { app, BrowserWindow, ipcMain, utilityProcess, type UtilityProcess } from "electron";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

let mainWindow: BrowserWindow | null = null;
let localServerProcess: ChildProcess | UtilityProcess | null = null;
const localDataDirectory = path.join(app.getPath("appData"), "ICPS", "SmartCardProductionManager");
app.setPath("userData", localDataDirectory);

function readLocalPostgresConfig(): { databaseUrl: string; pgBinDir: string } | null {
  const programData = process.env.ProgramData || process.env.PROGRAMDATA || "C:\\ProgramData";
  const configPath = path.join(programData, "ICPS", "SmartCard Production Manager", "database.json");
  try {
    return JSON.parse(readFileSync(configPath, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
}

function getLocalJwtSecret() {
  mkdirSync(localDataDirectory, { recursive: true });
  const secretPath = path.join(localDataDirectory, "server-secret");
  try {
    return readFileSync(secretPath, "utf8").trim();
  } catch {
    const secret = randomBytes(48).toString("hex");
    writeFileSync(secretPath, secret, { mode: 0o600 });
    return secret;
  }
}

async function isLocalServerAvailable() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1200);
  try {
    const response = await fetch("http://localhost:4000/health", { signal: controller.signal });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function startLocalServerIfNeeded() {
  // A configured URL can point to another computer on the factory LAN.
  if (process.env.SCPM_SERVER_URL) return;
  if (await isLocalServerAvailable()) return;

  const localServerEnv = app.isPackaged
    ? {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: process.env.PORT ?? "4000",
        NODE_ENV: "production",
        DATABASE_URL: process.env.DATABASE_URL ?? readLocalPostgresConfig()?.databaseUrl ?? "postgresql://scpm:scpm@127.0.0.1:5432/scpm",
        JWT_SECRET: process.env.JWT_SECRET ?? getLocalJwtSecret(),
        SCPM_DATA_DIR: localDataDirectory,
        SCPM_PG_BIN_DIR: process.env.SCPM_PG_BIN_DIR ?? readLocalPostgresConfig()?.pgBinDir ?? path.join(process.resourcesPath, "postgresql", "bin"),
      }
    : { ...process.env, HOST: "127.0.0.1", SCPM_DATA_DIR: localDataDirectory };

  if (app.isPackaged) {
    try {
      const serverEntry = path.join(process.resourcesPath, "server", "dist", "index.js");
      const utilityServer = utilityProcess.fork(serverEntry, [], {
        cwd: localDataDirectory,
        env: localServerEnv,
      });
      localServerProcess = utilityServer;
      utilityServer.on("exit", () => { localServerProcess = null; });
    } catch (error: any) {
      console.error("Could not start the packaged local API server:", error?.message || error);
      return;
    }
  } else {
    const workspaceRoot = path.resolve(__dirname, "../../../..");
    const command = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
    const childServer = spawn(command, ["--filter", "@scpm/server", "dev"], {
      cwd: workspaceRoot,
      env: localServerEnv,
      stdio: "ignore",
      detached: process.platform !== "win32",
      windowsHide: true,
    });
    localServerProcess = childServer;
    childServer.on("error", (error) => {
      console.error("Could not start the local API server:", error.message);
    });
    childServer.on("exit", () => { localServerProcess = null; });
  }

  // Wait briefly so session verification and the first page request do not
  // race the API startup. The renderer can still open and show Offline if the
  // database or server is unavailable.
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline && localServerProcess) {
    if (await isLocalServerAvailable()) return;
    if ("exitCode" in localServerProcess && localServerProcess.exitCode !== null) break;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  console.error("Local API server did not become available; opening the app in offline status.");
}

function stopLocalServer() {
  if (!localServerProcess) return;
  if (app.isPackaged) {
    (localServerProcess as UtilityProcess).kill();
  } else if (process.platform !== "win32" && localServerProcess.pid) {
    try { process.kill(-localServerProcess.pid, "SIGTERM"); } catch {}
  } else {
    (localServerProcess as ChildProcess).kill("SIGTERM");
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    title: "SmartCard Production Manager",
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../../dist/renderer/index.html"));
  }
}

app.whenReady().then(async () => {
  await startLocalServerIfNeeded();
  createWindow();
});
app.on("before-quit", stopLocalServer);
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// IPC: get server URL from config store (simple)
ipcMain.handle("config:getServerUrl", () => process.env.SCPM_SERVER_URL ?? "http://localhost:4000");
