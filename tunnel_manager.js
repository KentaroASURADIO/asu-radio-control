const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

let proc = null;

function getRuntimeDir() {
  return path.join(__dirname, "runtime", "tunnel");
}

function ensureDir() {
  const dir = getRuntimeDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function writeState(obj) {
  const p = path.join(getRuntimeDir(), "state.json");
  fs.writeFileSync(p, JSON.stringify(obj, null, 2));
}

function start() {
  if (proc) return { ok: true, already: true };

  ensureDir();
  writeState({ status: "starting" });

  const cloudflared = "cloudflared"; // PATH前提
  proc = spawn(cloudflared, ["tunnel", "--url", "http://127.0.0.1:8080"], {
    stdio: ["ignore", "pipe", "pipe"],
  });

  const onData = (d) => {
    const txt = d.toString();
    const m = txt.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m) writeState({ status: "running", publicUrl: m[0] });
  };

  proc.stdout.on("data", onData);
  proc.stderr.on("data", onData);

  proc.on("exit", (code, signal) => {
    proc = null;
    writeState({ status: "stopped", code, signal });
  });

  return { ok: true };
}

function stop() {
  if (proc) {
    proc.kill();
    proc = null;
  }
  writeState({ status: "stopped" });
  return { ok: true };
}

module.exports = { start, stop };
