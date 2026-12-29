import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const PROFILE_DIR = path.join(here, ".profile");

const CLOSE_WAIT_MS = 4000;
const START_WAIT_MS = 1500;
const PORT_WAIT_MS = 20000;
const STILL_OPEN = "The browser closed right away. If the helper is already open, close it first, then try again.";
const NO_BROWSER = "Google Chrome or Microsoft Edge was not found. Install Google Chrome, then try again. If Chrome is in a different folder, set BROWSER_PATH to its full path.";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function firstExisting(candidates) {
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function fromPath(names) {
  const dirs = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  for (const name of names) {
    for (const dir of dirs) {
      const candidate = path.join(dir, name);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function findInstalledBrowser() {
  if (process.env.BROWSER_PATH) return firstExisting([process.env.BROWSER_PATH]);
  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA;
    const pf = process.env.ProgramFiles;
    const pf86 = process.env["ProgramFiles(x86)"];
    return firstExisting([
      pf && path.join(pf, "Google", "Chrome", "Application", "chrome.exe"),
      pf86 && path.join(pf86, "Google", "Chrome", "Application", "chrome.exe"),
      local && path.join(local, "Google", "Chrome", "Application", "chrome.exe"),
      pf86 && path.join(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
      pf && path.join(pf, "Microsoft", "Edge", "Application", "msedge.exe"),
      local && path.join(local, "Microsoft", "Edge", "Application", "msedge.exe"),
    ]);
  }
  if (process.platform === "darwin") {
    const home = os.homedir();
    return firstExisting([
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      path.join(home, "Applications", "Google Chrome.app", "Contents", "MacOS", "Google Chrome"),
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      path.join(home, "Applications", "Microsoft Edge.app", "Contents", "MacOS", "Microsoft Edge"),
    ]);
  }
  return (
    firstExisting([
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/microsoft-edge",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/snap/bin/chromium",
    ]) || fromPath(["google-chrome", "google-chrome-stable", "microsoft-edge", "chromium", "chromium-browser"])
  );
}

function browserName(executablePath) {
  const base = path.basename(executablePath).toLowerCase();
  if (base.includes("msedge") || base.includes("edge")) return "Microsoft Edge";
  if (base.includes("chrome")) return "Google Chrome";
  return "Chromium";
}

function baseArgs() {
  return [
    `--user-data-dir=${PROFILE_DIR}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--window-size=1280,900",
    "--lang=en-US",
  ];
}

function startProcess(executablePath, args) {
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  const child = spawn(executablePath, args, { stdio: "ignore" });
  let exited = false;
  let spawnError = null;
  let resolveExit;
  const exitPromise = new Promise((resolve) => {
    resolveExit = resolve;
  });
  const markExited = () => {
    if (exited) return;
    exited = true;
    resolveExit();
  };
  child.once("error", (err) => {
    spawnError = err;
    markExited();
  });
  child.once("exit", markExited);
  return { child, exitPromise, hasExited: () => exited, spawnError: () => spawnError };
}

async function waitForExit(proc, ms) {
  let timer;
  await Promise.race([
    proc.exitPromise,
    new Promise((resolve) => {
      timer = setTimeout(resolve, ms);
    }),
  ]);
  clearTimeout(timer);
  return proc.hasExited();
}

async function stopProcess(proc) {
  if (proc.hasExited()) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(proc.child.pid)], { stdio: "ignore" }).on("error", () => {});
  } else {
    proc.child.kill("SIGTERM");
  }
  if (await waitForExit(proc, CLOSE_WAIT_MS)) return;
  proc.child.kill("SIGKILL");
  await waitForExit(proc, 1500);
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function waitForPort(port, proc, limitMs = PORT_WAIT_MS) {
  const deadline = Date.now() + limitMs;
  while (Date.now() < deadline) {
    if (proc.spawnError()) return "error";
    if (proc.hasExited()) return "exited";
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1000) });
      if (res.ok) return "ready";
    } catch {}
    await sleep(200);
  }
  return "timeout";
}

function launchError(state, name, proc) {
  if (state === "error") return new Error(`Could not start ${name}: ${proc.spawnError().message}`);
  if (state === "exited") return new Error(STILL_OPEN);
  return new Error(`${name} did not start in time. Close any open helper window and try again.`);
}

async function openChromeWindow(executablePath, { url, onClose }) {
  const name = browserName(executablePath);
  const proc = startProcess(executablePath, [...baseArgs(), url]);
  if (await waitForExit(proc, START_WAIT_MS)) {
    throw launchError(proc.spawnError() ? "error" : "exited", name, proc);
  }
  let closing = false;
  proc.exitPromise.then(() => {
    if (!closing) onClose?.();
  });
  return {
    name,
    close: async () => {
      closing = true;
      await stopProcess(proc);
    },
  };
}

async function openChromeControlled(executablePath, { headless, url, onClose }) {
  const name = browserName(executablePath);
  const port = await findFreePort();
  const args = [...baseArgs(), `--remote-debugging-port=${port}`];
  if (headless) args.push("--headless=new");
  args.push(url);
  const proc = startProcess(executablePath, args);

  const state = await waitForPort(port, proc);
  if (state !== "ready") {
    await stopProcess(proc);
    throw launchError(state, name, proc);
  }

  let browser;
  try {
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 15000 });
  } catch (e) {
    await stopProcess(proc);
    throw new Error("Could not control the browser window: " + (e.message || e));
  }

  const context = browser.contexts()[0];
  if (!context) {
    await browser.close().catch(() => {});
    await stopProcess(proc);
    throw new Error("Could not use the browser window. Close any open helper window and try again.");
  }

  let closing = false;
  let notified = false;
  const notifyClose = () => {
    if (closing || notified) return;
    notified = true;
    onClose?.();
  };
  browser.on("disconnected", notifyClose);
  proc.exitPromise.then(notifyClose);

  return {
    context,
    name,
    close: async () => {
      closing = true;
      await stopProcess(proc);
      await browser.close().catch(() => {});
    },
  };
}

export async function openBrowser({ headless = false, control = true, url = "about:blank", onClose } = {}) {
  const executablePath = findInstalledBrowser();
  if (!executablePath) throw new Error(NO_BROWSER);
  if (control) return openChromeControlled(executablePath, { headless, url, onClose });
  return openChromeWindow(executablePath, { url, onClose });
}
