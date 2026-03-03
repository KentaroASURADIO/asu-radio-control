const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

let proc = null;

function getRuntimeDir() {
  return path.join(process.cwd(), "runtime", "tunnel");
}

function ensureDir() {
  const dir = getRuntimeDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function statePath() {
  return path.join(getRuntimeDir(), "state.json");
}

function pidPath() {
  return path.join(getRuntimeDir(), "cloudflared.pid");
}

function writeState(obj) {
  ensureDir();
  fs.writeFileSync(statePath(), JSON.stringify(obj, null, 2));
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

function start() {
  if (proc) return { ok: true, already: true };

  const PUBLIC = "https://asuradiocontrol.live";

  ensureDir();
  writeState({ status: "starting", publicUrl: PUBLIC });

  const cloudflared = path.join(process.cwd(), "runtime", "cloudflared", "cloudflared.exe"); 
  proc = spawn(
    cloudflared,
    [
      "tunnel",
      "--config",
           path.join(process.env.USERPROFILE || process.env.HOME || "", ".cloudflared", "config.yml"),
      "run",
      "asuradiocontrol",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  // spawn できたら pid を保存
  if (proc && proc.pid) writePid(proc.pid);

  // 起動失敗（cloudflared が無い、権限など）を拾う
  proc.on("error", (e) => {
    proc = null;
    clearPid();
    writeState({ status: "error", error: String(e && e.message ? e.message : e) });
  });

  const onData = (d) => {
    const txt = d.toString();
    if (txt.includes("Registered tunnel connection")) {
      writeState({ status: "running", publicUrl: PUBLIC });
    }
  };

  proc.stdout.on("data", onData);
  proc.stderr.on("data", onData);

  proc.on("exit", (code, signal) => {
    proc = null;
    clearPid();
    writeState({ status: "stopped", code, signal });
  });

  return { ok: true };
}

function stop() {
  // プロセスを掴んでいる場合
  if (proc) {
    try { proc.kill("SIGTERM"); } catch (_) {}

    // まだ生きてたら SIGKILL（保険）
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
  // いまこのプロセスを保持しているか（最重要）
  if (proc) return { status: "running", pid: proc.pid, held: true, ...readStateSafe() };

  // state.json は参考情報（残骸の可能性がある）
  const st = readStateSafe();
  return { ...st, held: false };
}

module.exports = { start, stop, status, readStateSafe };

