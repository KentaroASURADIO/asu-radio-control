const { spawn } = require("child_process");
const { app } = require("electron");
const path = require("path");
const fs = require("fs");

let proc = null;

function getTunnelRuntimeDir() {
  return path.join(app.getPath("userData"), "runtime", "tunnel");
}

function getCloudflaredExePath() {
  const base = app.isPackaged ? process.resourcesPath : __dirname;
  return path.join(base, "runtime", "cloudflared", "cloudflared.exe");
}

function ensureDir() {
  const dir = getTunnelRuntimeDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function statePath() {
  return path.join(getTunnelRuntimeDir(), "state.json");
}

function pidPath() {
  return path.join(getTunnelRuntimeDir(), "cloudflared.pid");
}

function configPath() {
  return path.join(getTunnelRuntimeDir(), "config.yml");
}

function appConfigPath() {
  return path.join(app.getPath("userData"), "config", "app.json");
}

function readTunnelIdFromAppConfig() {
  try {
    const p = appConfigPath();
    if (!fs.existsSync(p)) return "";
    const cfg = JSON.parse(fs.readFileSync(p, "utf-8"));
    return String(cfg?.station?.identity?.tunnelId || "").trim();
  } catch (_) {
    return "";
  }
}

function writeState(obj) {
  ensureDir();
  fs.writeFileSync(statePath(), JSON.stringify(obj, null, 2), "utf-8");
}

function writePid(pid) {
  ensureDir();
  fs.writeFileSync(pidPath(), String(pid), "utf-8");
}

function clearPid() {
  try { fs.unlinkSync(pidPath()); } catch (_) {}
}

function readStateSafe() {
  try {
    const p = statePath();
    if (!fs.existsSync(p)) return { status: "none" };
    return JSON.parse(fs.readFileSync(p, "utf-8"));
  } catch (e) {
    return { status: "none", error: String(e && e.message ? e.message : e) };
  }
}

function readPublicUrlFromRuntimeConfig() {
  try {
    const p = configPath();
    if (!fs.existsSync(p)) return "https://asuradiocontrol.live";

    const txt = fs.readFileSync(p, "utf-8");
    const m = txt.match(/^\s*-\s*hostname:\s*([^\r\n#]+)\s*$/m);
    const hostname = String((m && m[1]) || "").trim();
    console.log("[tunnel_manager] hostname match =", m && m[1], "raw =", JSON.stringify(txt));

    if (!hostname) return "https://asuradiocontrol.live";
    return `https://${hostname}`;
  } catch (_) {
    return "https://asuradiocontrol.live";
  }
}

function readTunnelRuntimeInfo() {
  try {
    const p = configPath();
    if (!fs.existsSync(p)) {
      return { tunnelId: "", hostname: "", label: "" };
    }

    const txt = fs.readFileSync(p, "utf-8");
    const hostMatch = txt.match(/^\s*-\s*hostname:\s*([^\r\n#]+)\s*$/m);

const tunnelId = readTunnelIdFromAppConfig();
    const hostname = String((hostMatch && hostMatch[1]) || "").trim();
    const label = hostname ? hostname.replace(/\.asuradiocontrol\.live$/i, "") : "";

    return { tunnelId, hostname, label };
  } catch (_) {
    return { tunnelId: "", hostname: "", label: "" };
  }
}

function ensureDnsRoute(cloudflared) {
  try {
    const { tunnelId, hostname } = readTunnelRuntimeInfo();
    if (!cloudflared || !tunnelId || !hostname) return;

    const r = spawn(cloudflared, ["tunnel", "route", "dns", tunnelId, hostname], {
      cwd: getTunnelRuntimeDir(),
      stdio: ["ignore", "pipe", "pipe"],
    });

    let out = "";
    let err = "";

    if (r.stdout) r.stdout.on("data", d => { out += d.toString(); });
    if (r.stderr) r.stderr.on("data", d => { err += d.toString(); });

    r.on("exit", (code) => {
      console.log("[tunnel_manager] route dns exit", { code, tunnelId, hostname, out, err });
    });
  } catch (e) {
    console.log("[tunnel_manager] route dns error", String(e && e.message ? e.message : e));
  }
}

function start() {
  if (proc) return { ok: true, already: true };

const PUBLIC = readPublicUrlFromRuntimeConfig();
console.log("[tunnel_manager] PUBLIC =", PUBLIC, "config =", configPath());
  ensureDir();
  writeState({ status: "starting", publicUrl: PUBLIC });

  let lastLog = "";

  const cloudflared = getCloudflaredExePath();
  if (!fs.existsSync(cloudflared)) {
    writeState({
      status: "error",
      publicUrl: PUBLIC,
      error: `cloudflared not found: ${cloudflared}`
    });
    return { ok: false, error: `cloudflared not found: ${cloudflared}` };
  }

  const cfg = configPath();
    ensureDnsRoute(cloudflared);

if (!fs.existsSync(cfg)) {
    writeState({
      status: "error",
      publicUrl: PUBLIC,
      error: `config.yml not found: ${cfg}`
    });
    return { ok: false, error: `config.yml not found: ${cfg}` };
  }

    const tunnelId = readTunnelIdFromAppConfig();

  const child = spawn(
    cloudflared,
    [
      "tunnel",
      "--config",
      cfg,
      "run",
      tunnelId,
    ],

    {
      cwd: getTunnelRuntimeDir(),
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  proc = child;

  if (child && child.pid) writePid(child.pid);

  child.on("error", (e) => {
    if (proc === child) {
      proc = null;
      clearPid();
    }
    writeState({
      status: "error",
      publicUrl: PUBLIC,
      error: String(e && e.message ? e.message : e),
      log: lastLog
    });
  });

  const onData = (d) => {
    const txt = d.toString();
    lastLog = (lastLog + "\n" + txt).slice(-4000);

    if (txt.includes("Registered tunnel connection")) {
      writeState({
        status: "running",
        publicUrl: PUBLIC,
        log: lastLog
      });
    }
  };

  child.stdout.on("data", onData);
  child.stderr.on("data", onData);

  child.on("exit", (code, signal) => {
    if (proc === child) {
      proc = null;
      clearPid();
    }
    writeState({
      status: "stopped",
      publicUrl: PUBLIC,
      code,
      signal,
      log: lastLog
    });
  });

  return { ok: true };
}

function stop() {
  if (proc) {
    try { proc.kill("SIGTERM"); } catch (_) {}

    const p = proc;
    setTimeout(() => {
      try { if (p && !p.killed) p.kill("SIGKILL"); } catch (_) {}
    }, 800);

    proc = null;
  }

  clearPid();
  writeState({ status: "stopped" });
  return { ok: true };
}

function status() {
  if (proc) return { status: "running", pid: proc.pid, held: true, ...readStateSafe() };
  return { ...readStateSafe(), held: false };
}

module.exports = { start, stop, status, readStateSafe };


