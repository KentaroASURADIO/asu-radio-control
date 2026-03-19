const fs = require("fs");
const path = require("path");

const DEFAULT_CONFIG = {
  version: 1,
  station: { name: "" },
  mode: { type: "internal" },
  network: {
    publicAccess: {
      enabled: true,
      ddns: { provider: "duckdns", domain: "", enabled: true }
    }
  },
  stream: { mount: "/asuradio" },
  ports: {
    preferred: { icecast: 8000, nginxHttp: 8080, nginxHttps: 8443 }
  },
  provisioning: {
    endpoint: "",
    secret: ""
  },

  analytics: {
    totalListeningSessions: 0,
    nginxAccess: {
      offset: 0,
      fileId: "",
      lastScanAt: "",
      recentSessions: {}
    }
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
    if (!cfg.provisioning || typeof cfg.provisioning !== "object") {
      cfg.provisioning = { ...DEFAULT_CONFIG.provisioning };
    } else {
      if (typeof cfg.provisioning.endpoint !== "string") cfg.provisioning.endpoint = "";
      if (typeof cfg.provisioning.secret !== "string") cfg.provisioning.secret = "";
    }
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
// ===== Public Config (Phase2) =====

const DEFAULT_PUBLIC_CONFIG = {
  public: {
    stationName: "",
    slug: "",
    baseUrl: "https://asuradiocontrol.live"
  }
};

function publicConfigPath(userDataDir) {
  const runtimeDir = path.join(userDataDir, "runtime");
  ensureDir(runtimeDir);
  return path.join(runtimeDir, "config.json");
}

function loadPublicConfig(userDataDir) {
  const file = publicConfigPath(userDataDir);

  // ファイルが無い場合 → デフォルトを返す
  if (!fs.existsSync(file)) {
    return { ok: true, config: DEFAULT_PUBLIC_CONFIG, isDefault: true };
  }

  try {
    const raw = fs.readFileSync(file, "utf8");
    const cfg = JSON.parse(raw);
    if (!cfg || typeof cfg !== "object") throw new Error("Invalid JSON");

    if (!cfg.public) cfg.public = {};
    if (typeof cfg.public.stationName !== "string") cfg.public.stationName = "";
    if (typeof cfg.public.slug !== "string") cfg.public.slug = "";
    if (typeof cfg.public.baseUrl !== "string") cfg.public.baseUrl = "";

    // 🔴 ここがSTEP3の追加部分（空ならデフォルト）
    if (!cfg.public.baseUrl.trim()) {
      cfg.public.baseUrl = "https://asuradiocontrol.live";
    }

    return { ok: true, config: { public: cfg.public }, isDefault: false };
  } catch (e) {
    return { ok: false, error: `public config が壊れています: ${e.message}` };
  }
}

function savePublicConfig(userDataDir, config) {
  const file = publicConfigPath(userDataDir);

  const input = (config && typeof config === "object") ? config : {};
  const p = (input.public && typeof input.public === "object") ? input.public : {};

  // public だけを正として保存（他のキーは捨てる）
  const merged = {
    public: {
      stationName: typeof p.stationName === "string" ? p.stationName : "",
      slug: typeof p.slug === "string" ? p.slug : "",
baseUrl:
  (typeof p.baseUrl === "string" && p.baseUrl.trim())
    ? p.baseUrl.trim().replace(/\/+$/, "")
    : "https://asuradiocontrol.live",
    }
  };

  fs.writeFileSync(file, JSON.stringify(merged, null, 2), "utf8");
  return { ok: true };
}

module.exports = {
  DEFAULT_CONFIG,
  configPaths,
  loadConfig,
  saveConfig,
  saveState,

  // Phase2 Public
  DEFAULT_PUBLIC_CONFIG,
  loadPublicConfig,
  savePublicConfig,
};
