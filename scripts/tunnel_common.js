const path = require("path");
const os = require("os");

const PROJECT_ROOT = process.cwd();
const RUNTIME_DIR = path.join(PROJECT_ROOT, "runtime", "tunnel");
const STATE_PATH = path.join(RUNTIME_DIR, "state.json");
const PID_PATH = path.join(RUNTIME_DIR, "cloudflared.pid");
const URL_PATH = path.join(RUNTIME_DIR, "public_url.txt");

function ensureDirs() {
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
}

function writeState(state) {
  ensureDirs();
  fs.writeFileSync(STATE_PATH, JSON.stringify({ ts: new Date().toISOString(), ...state }, null, 2));
}

function readState() {
  try { return JSON.parse(fs.readFileSync(STATE_PATH, "utf-8")); } catch { return null; }
}

function writePid(pid) {
  ensureDirs();
  fs.writeFileSync(PID_PATH, String(pid));
}

function readPid() {
  try { return parseInt(fs.readFileSync(PID_PATH, "utf-8").trim(), 10); } catch { return null; }
}

function writeUrl(url) {
  ensureDirs();
  fs.writeFileSync(URL_PATH, url + "\n");
}

function cloudflaredBin() {
  // いまは brew 前提（将来ここを同梱パスに差し替える）
  return "cloudflared";
}

function tokenFilePath() {
  return path.join(os.homedir(), ".asu-radio-control", "cloudflared.token");
}

module.exports = {
  ensureDirs, writeState, readState, writePid, readPid, writeUrl,
  cloudflaredBin, tokenFilePath, STATE_PATH, PID_PATH, URL_PATH, RUNTIME_DIR
};
