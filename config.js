const fs = require("fs");
const path = require("path");

const DEFAULT_CONFIG = {
  version: 1,
  station: { name: "" },
  mode: { type: "internal" }, // "internal" | "external"
  network: {
    publicAccess: {
      enabled: true,
      ddns: { provider: "duckdns", domain: "", enabled: true }
    }
  },
  stream: { mount: "/asuradio" },
  ports: {
    preferred: { icecast: 8000, nginxHttp: 8080, nginxHttps: 8443 }
  }
};

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function configPaths(userDataDir) {
  const configDir = path.join(userDataDir, "config");
  const runtimeDir = path.join(userDataDir, "runtime");
  const logsDir = path.join(userDataDir, "logs");
  return {
    configDir,
    runtimeDir,
    logsDir,
    configFile: path.join(configDir, "app.json"),
    stateFile: path.join(runtimeDir, "state.json"),
  };
}

function loadConfig(userDataDir) {
  const p = configPaths(userDataDir);
  ensureDir(p.configDir);
  if (!fs.existsSync(p.configFile)) return { ok: true, config: DEFAULT_CONFIG, isDefault: true };

  try {
    const raw = fs.readFileSync(p.configFile, "utf8");
    const cfg = JSON.parse(raw);
    // 超軽量バリデーション
    if (!cfg || typeof cfg !== "object") throw new Error("Invalid JSON");
    if (!cfg.version) cfg.version = 1;
    if (!cfg.station) cfg.station = { name: "" };
    if (!cfg.mode) cfg.mode = { type: "internal" };
    if (!cfg.stream) cfg.stream = { mount: "/asuradio" };
    if (!cfg.ports) cfg.ports = DEFAULT_CONFIG.ports;
    return { ok: true, config: { ...DEFAULT_CONFIG, ...cfg }, isDefault: false };
  } catch (e) {
    return { ok: false, error: `設定ファイルが壊れています: ${e.message}` };
  }
}

function saveConfig(userDataDir, config) {
  const p = configPaths(userDataDir);
  ensureDir(p.configDir);
  fs.writeFileSync(p.configFile, JSON.stringify(config, null, 2), "utf8");
  return { ok: true };
}

function saveState(userDataDir, state) {
  const p = configPaths(userDataDir);
  ensureDir(p.runtimeDir);
  fs.writeFileSync(p.stateFile, JSON.stringify(state, null, 2), "utf8");
  return { ok: true };
}

module.exports = {
  DEFAULT_CONFIG,
  configPaths,
  loadConfig,
  saveConfig,
  saveState,
};
