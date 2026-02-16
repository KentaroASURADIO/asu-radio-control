const tunnelManager = require("./tunnel_manager");
let CURRENT_CONFIG = null;

const http = require("http");
function httpGetJson(url){
  return new Promise((resolve,reject)=>{
    const req=http.get(url,(res)=>{
      let body="";
      res.setEncoding("utf8");
      res.on("data",c=>body+=c);
      res.on("end",()=>{
        try{resolve({status:res.statusCode,json:JSON.parse(body)})}
        catch(e){reject(e)}
      });
    });
    req.on("error",reject);
  });
}

const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const axios = require("axios");
const keytar = require("keytar");
const Mustache = require("mustache");
const { loadConfig, saveConfig, saveState, configPaths } = require("./config");
const SERVICE = "AsuRadioControl";
const ACCOUNT = "duckdns_token";

let nginxProc = null;
let icecastProc = null;

function resPath(...p) {
  // 開発中: プロジェクト直下 / パッケージ後: resources/
  const base = app.isPackaged ? process.resourcesPath : __dirname;
  return path.join(base, ...p);
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function writeFromTemplate(templateFile, outFile, view) {
  const tpl = fs.readFileSync(templateFile, "utf8");
  const rendered = Mustache.render(tpl, view);
  fs.writeFileSync(outFile, rendered, "utf8");
}

function isProcessAlive(proc) {
  return proc && proc.pid && !proc.killed;
}

function killProc(proc) {
  try {
    if (proc && !proc.killed) proc.kill("SIGTERM");
  } catch (_) {}
}

// ===== process utils =====
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function safeReadFile(p) {
  try { return fs.readFileSync(p, "utf8"); } catch { return null; }
}

async function httpGetText(url, timeoutMs = 800) {
  const axios = require("axios");
  const res = await axios.get(url, {
    timeout: timeoutMs,
    responseType: "text",
    validateStatus: () => true,
  });
  return { status: res.status, text: typeof res.data === "string" ? res.data : "" };
}

async function checkIcecast(host = "127.0.0.1", port = 8000) {
  const url = `http://${host}:${port}/status-json.xsl`;
  try {
    const r = await httpGetText(url, 1000);
    if (r.status !== 200) return { ok: false, where: "icecast", status: r.status };
    try {
      JSON.parse(r.text.trim());
      return { ok: true, where: "icecast", status: 200 };
    } catch (e) {
      return { ok: false, where: "icecast", status: 200, error: "json_parse_failed" };
    }
  } catch (e) {
    return { ok: false, where: "icecast", error: e.code || String(e) };
  }
}

async function checkNginxStream(host = "127.0.0.1", port = 8080, mount = "/asuradio") {
  const url = `http://${host}:${port}${mount}`;
  try {
    const axios = require("axios");
    const res = await axios.get(url, {
      timeout: 1200,
      responseType: "stream",
      validateStatus: () => true,
    });

    // 200 でも stream は無限なので、少し読んだら即キャンセル
    let bytes = 0;
    res.data.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > 32 * 1024) {
        res.data.destroy(); // enough
      }
    });

    // 少し待ってから判定
    await new Promise((r) => setTimeout(r, 200));
    const status = res.status;

    return { ok: status === 200, where: "nginx", status, bytes };
  } catch (e) {
    return { ok: false, where: "nginx", error: e.code || String(e) };
  }
}

function killProcHard(proc, timeoutMs = 1500) {
  try {
    if (!proc || !proc.pid) return;
    try { proc.kill("SIGTERM"); } catch (_) {}
    const pid = proc.pid;
    setTimeout(() => {
      try { process.kill(pid, "SIGKILL"); } catch (_) {}
    }, timeoutMs);
  } catch (_) {}
}


function safeUnlink(p) {
  try { fs.unlinkSync(p); } catch {}
}

function killPid(pid, signal = "SIGTERM") {
  try { process.kill(pid, signal); return true; } catch { return false; }
}

function killProcessGroup(pid, signal = "SIGTERM") {
  try { process.kill(-pid, signal); return true; } catch { return false; }
}
// =========================

function getRuntimeDir() {
  // userData配下に展開して動かす（書き込みOK & 安定）
  const base = path.join(app.getPath("userData"), "runtime");
  ensureDir(base);
  ensureDir(path.join(base, "logs"));
  ensureDir(path.join(base, "nginx"));
  ensureDir(path.join(base, "icecast"));
  ensureDir(path.join(base, "web"));
  ensureDir(path.join(base, "admin"));
  return base;
}

function copyBundledBinariesIfNeeded(runtimeDir) {
  // bundled 実体は resources/bundled にある想定（開発中は ./bundled）
  const bundledNginx = resPath("bundled", "nginx", "nginx");
  const bundledIce = resPath("bundled", "icecast", "icecast");

  const outNginx = path.join(runtimeDir, "nginx", "nginx");
  const outIce = path.join(runtimeDir, "icecast", "icecast");

  if (!fs.existsSync(outNginx)) {
    fs.copyFileSync(bundledNginx, outNginx);
    fs.chmodSync(outNginx, 0o755);
  }
  if (!fs.existsSync(outIce)) {
    fs.copyFileSync(bundledIce, outIce);
    fs.chmodSync(outIce, 0o755);
  }
}

function renderConfigsIfNeeded(runtimeDir) {
  const iceConf = path.join(runtimeDir, "icecast", "icecast.xml");
  const ngxConf = path.join(runtimeDir, "nginx", "nginx.conf");

  if (!fs.existsSync(iceConf) || process.env.FORCE_REGEN === "1") {
    writeFromTemplate(
      resPath("templates", "icecast", "icecast.xml"),
      iceConf,
      {
        DATA_DIR: runtimeDir,
        ICECAST_PORT: 8000,
        HOSTNAME: "127.0.0.1",
        SOURCE_USER: "source",
        SOURCE_PASSWORD: "change-me",
        RELAY_PASSWORD: "change-me",
        ADMIN_USER: "admin",
        ADMIN_PASSWORD: "change-me",
      }
    );
  }

  if (!fs.existsSync(ngxConf) || process.env.FORCE_REGEN === "1") {
    writeFromTemplate(
      resPath("templates", "nginx", "nginx.conf"),
      ngxConf,
      {
        DATA_DIR: runtimeDir,
        ICECAST_PORT: 8000,
        NGINX_HTTP_PORT: 8080, // 初期は権限不要の8080（80/443は後で）
        NGINX_HTTPS_PORT: 8443,
        SSL_CERT: path.join(runtimeDir, "ssl", "dev.crt"),
        SSL_KEY: path.join(runtimeDir, "ssl", "dev.key"),
      }
    );
  }

  return { iceConf, ngxConf };
}

function startIcecast(runtimeDir, iceConf) {
  if (isProcessAlive(icecastProc)) return;

  const bin = path.join(runtimeDir, "icecast", "icecast");

  icecastProc = spawn(bin, ["-c", iceConf], {
    stdio: ["ignore", "pipe", "pipe"],
    detached: false,
  });

  icecastProc.stdout.on("data", (d) => {
    console.log("[icecast]", d.toString());
  });

  icecastProc.stderr.on("data", (d) => {
    console.error("[icecast]", d.toString());
  });

  icecastProc.on("exit", (code, signal) => {
    console.error("Icecast exited", { code, signal });
  });
}

function startNginx(runtimeDir, ngxConf) {
  if (isProcessAlive(nginxProc)) return;

  const bin = path.join(runtimeDir, "nginx", "nginx");
  const prefix = path.join(runtimeDir, "nginx");
  const errLogDir = path.join(runtimeDir, "logs");
  const errLog = path.join(errLogDir, "nginx_error.log");

  // ★ ここが重要：必ずディレクトリを作る
  ensureDir(prefix);
  ensureDir(errLogDir);

  // ★ mime.types を必ずコピー
  const mimeSrc = resPath("templates", "nginx", "mime.types");
  const mimeDst = path.join(prefix, "mime.types");
  if (!fs.existsSync(mimeDst)) {
    fs.copyFileSync(mimeSrc, mimeDst);
  }

  nginxProc = spawn(bin, ["-p", prefix, "-c", ngxConf, "-e", errLog, "-g", "daemon off;"], {
    stdio: ["ignore", "pipe", "pipe"],
    detached: false,
  });

  nginxProc.stdout.on("data", d => console.log("[nginx]", d.toString()));
  nginxProc.stderr.on("data", d => console.error("[nginx]", d.toString()));
  nginxProc.on("exit", (code, signal) =>
    console.error("Nginx exited", { code, signal })
  );
}

function stopAll() {
  console.log("[stopAll] called");

  // --- nginx: graceful quit (best effort) ---
  try {
    const runtimeDir = getRuntimeDir();
    const bin = path.join(runtimeDir, "nginx", "nginx");
    const prefix = path.join(runtimeDir, "nginx");
    const { spawnSync } = require("child_process");
    spawnSync(bin, ["-p", prefix, "-s", "quit"], { stdio: "ignore" });
  } catch (_) {}

  // hard kill fallback
  killProcHard(nginxProc);

  // --- icecast: pidfile kill (best effort) ---
  try {
    const runtimeDir = getRuntimeDir();
    const pidPath = path.join(runtimeDir, "icecast", "icecast.pid");
    if (fs.existsSync(pidPath)) {
      const pid = Number(String(fs.readFileSync(pidPath)).trim());
      if (pid > 1) {
        try { process.kill(pid, "SIGTERM"); } catch (_) {}
      }
    }
  } catch (_) {}

  // hard kill fallback
  killProcHard(icecastProc);

  nginxProc = null;
  icecastProc = null;
}



// ===== UI IPC =====
ipcMain.handle("asu:get-urls", async () => {
  return {
    http: "http://127.0.0.1:8080/",
    https: "https://127.0.0.1:8443/",
  };
});

ipcMain.handle("asu:open-external", async (_evt, url) => {
  try {
    await shell.openExternal(String(url));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

ipcMain.handle("asu:quit", async () => {
  try {
    app.quit();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

ipcMain.handle("asu:get-status", async () => {
  // 返す形は renderer がそのまま使う
  const out = {
    icecast: { ok: false, msg: "down", live: false, mount: null, listeners: null },
    nginxHttp: { ok: false, msg: "down", live: false },
    nginxHttps: { ok: true, msg: "enabled (no httpsGetJson)" },
  };

  // Icecast (direct)
  try {
    const r = await httpGetJson("http://127.0.0.1:8000/status-json.xsl");
    const stats = r && r.json && r.json.icestats ? r.json.icestats : null;
    const src = stats ? stats.source : null;

    const hasSource = Array.isArray(src) ? (src.length > 0) : !!src;
    const first = Array.isArray(src) ? (src[0] || null) : src;

    const listeners = first && first.listeners != null ? Number(first.listeners) : null;
    const mount = first && first.listenurl ? String(first.listenurl) : null;

    out.icecast.ok = (r.status === 200);
    out.icecast.live = !!hasSource;
    out.icecast.listeners = listeners;
    out.icecast.mount = mount;
    out.icecast.msg = hasSource ? `ON AIR` : `OFF AIR (no source)`;
  } catch (e) {
    out.icecast.ok = false;
    out.icecast.live = false;
    out.icecast.msg = String(e);
  }

  // Nginx HTTP (proxy)
  try {
    const r = await httpGetJson("http://127.0.0.1:8080/status-json.xsl");
    const stats = r && r.json && r.json.icestats ? r.json.icestats : null;
    const src = stats ? stats.source : null;
    const hasSource = Array.isArray(src) ? (src.length > 0) : !!src;

    out.nginxHttp.ok = (r.status === 200);
    out.nginxHttp.live = !!hasSource;
    out.nginxHttp.msg = (r.status === 200) ? "200 via nginx" : `HTTP ${r.status}`;
  } catch (e) {
    out.nginxHttp.ok = false;
    out.nginxHttp.live = false;
    out.nginxHttp.msg = String(e);
  }

  return out;
});
async function createWindow() {
  const win = new BrowserWindow({
    width: 900,
    height: 740,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
  });

  
  // --- renderer console -> terminal ---
  win.webContents.on("console-message", (_e, level, message, line, sourceId) => {
    console.log(`[renderer] L${level} ${message} (${sourceId}:${line})`);
  });
await win.loadFile("index.html");
}

// -------- 起動フロー --------
app.whenReady().then(() => {
  try { tunnelManager.start(); } catch (e) { console.log("[tunnel] start error", String(e)); }
const userDataDir = app.getPath("userData");
const cfgRes = loadConfig(userDataDir);

if (!cfgRes.ok) {
  console.error(cfgRes.error);
  app.quit();
  return;
}

const appConfig = cfgRes.config;
console.log("Loaded config:", appConfig);
CURRENT_CONFIG = appConfig;

  // [TEST] Icecast status check once at boot (safe even if Icecast is down)
  setTimeout(async () => {
  try {
    const r = await httpGetJson("http://127.0.0.1:8000/status-json.xsl");
    console.log("[TEST icecast-status]", r.status, r.json?.icestats?.server_id);
  } catch (e) {
    console.log("[TEST icecast-status] failed", String(e));
  }
}, 500);

  const runtimeDir = getRuntimeDir();
  copyBundledBinariesIfNeeded(runtimeDir);
  const { iceConf, ngxConf } = renderConfigsIfNeeded(runtimeDir);

  
  try {
    ensureNginxHttps(ngxConf, runtimeDir, appConfig);
  } catch (e) {
    console.error("[nginx] ensure https failed", String(e));
  }
// 起動（最小構成）
  startIcecast(runtimeDir, iceConf);
  startNginx(runtimeDir, ngxConf);

  createWindow();
});

// 終了時に止める
app.on("before-quit", () => stopAll());
app.on("window-all-closed", () => {
  // macは常駐文化あるが、今回は終了に合わせて止める
  stopAll();
  if (process.platform !== "darwin") app.quit();
});




// ===== Config IPC (public.baseUrl 保存など) =====
ipcMain.handle("asu:get-config", async () => {
  return CURRENT_CONFIG;
});

ipcMain.handle("asu:save-config", async (_ev, nextCfg) => {
  try {
    const userDataDir = app.getPath("userData");
    // 軽い整形：必須キーがなければDEFAULT_CONFIGで補完
    const { DEFAULT_CONFIG, saveConfig } = require("./config");
    const merged = { ...DEFAULT_CONFIG, ...(nextCfg || {}) };
    if (!merged.public) merged.public = { baseUrl: "" };
    if (typeof merged.public.baseUrl !== "string") merged.public.baseUrl = "";
    const r = saveConfig(userDataDir, merged);
    if (r && r.ok) {
      CURRENT_CONFIG = merged;
      return { ok: true };
    }
    return { ok: false, error: "save failed" };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

// ===== Icecast status (STEP 1) =====
function parseIcecastStatus(jsonText) {
  try {
    const data = JSON.parse(jsonText);
    const stats = data && data.icestats ? data.icestats : null;
    if (!stats) return { ok: false, error: "icestats missing" };

    let src = stats.source;
    if (Array.isArray(src)) src = src[0];
    if (!src || typeof src !== "object") {
      return { ok: true, live: false, mount: null, listenUrl: null };
    }

    // ★重要：BUTTが繋がって "source が存在する" ＝放送中として扱う（listeners=0でもON AIR）
    const live = true;

    const listenUrl = typeof src.listenurl === "string" ? src.listenurl : null;

    let mount = null;
    try {
      if (listenUrl) mount = new URL(listenUrl).pathname || null;
    } catch (_) {}

    return { ok: true, live, mount, listenUrl, raw: src };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

function ensureNginxHttps(ngxConfPath, runtimeDir, appConfig) {
  const fs = require("fs");
  const path = require("path");
  const { spawnSync } = require("child_process");

  const httpsPort =
    (appConfig && appConfig.ports && appConfig.ports.preferred && appConfig.ports.preferred.nginxHttps) || 8443;

  const sslDir = path.join(runtimeDir, "ssl");
  const crt = path.join(sslDir, "dev.crt");
  const key = path.join(sslDir, "dev.key");
  fs.mkdirSync(sslDir, { recursive: true });

  if (!fs.existsSync(crt) || !fs.existsSync(key)) {
    const r = spawnSync("openssl", [
      "req","-x509","-newkey","rsa:2048","-nodes","-days","3650",
      "-keyout", key,
      "-out", crt,
      "-subj", "/CN=localhost"
    ], { stdio: "ignore" });
    if (r.error) throw r.error;
  }

  let conf = fs.readFileSync(ngxConfPath, "utf8");

  conf = conf.replaceAll("&#x2F;", "/");

  conf = conf.replace(/listen\s+ssl\s*;/g, `listen  ssl;`);
  conf = conf.replace(/ssl_certificate\s*;\s*/g, `ssl_certificate "";\n`);
  conf = conf.replace(/ssl_certificate_key\s*;\s*/g, `ssl_certificate_key "";\n`);

  fs.writeFileSync(ngxConfPath, conf, "utf8");
}

// ---- Tunnel IPC (safe append) ----
try {
  const fs = require("fs");
  const path = require("path");
  const { ipcMain, clipboard } = require("electron");

  function readTunnelStateSafe() {
    try {
      const p = path.join(__dirname, "runtime", "tunnel", "state.json");
      if (!fs.existsSync(p)) return { status: "none" };
      return JSON.parse(fs.readFileSync(p, "utf-8"));
    } catch (e) {
      return { status: "none", error: String(e && e.message ? e.message : e) };
    }
  }

  // 既に登録済みなら二重登録しない
  if (!ipcMain._asuTunnelRegistered) {
    ipcMain._asuTunnelRegistered = true;

    ipcMain.handle("asu:get-tunnel-state", async () => {
      return readTunnelStateSafe();
    });

    ipcMain.handle("asu:copy-tunnel-url", async () => {
      const st = readTunnelStateSafe();
      const url = st && st.publicUrl;
      if (!url) return false;
      clipboard.writeText(String(url));
      return true;
    });
  }
} catch (e) {
  // ここで落とさない
  console.log("[tunnel-ipc] init error", String(e));
}
