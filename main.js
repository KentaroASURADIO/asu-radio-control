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

// ---- single instance (Electron native) ----
const gotLock = app.requestSingleInstanceLock();
console.log("[single-instance] gotLock=", gotLock, "pid=", process.pid);

if (!gotLock) {
  console.log("[single-instance] another instance is running -> exit pid=", process.pid);
  app.quit();
  process.exit(0);
}

app.on("second-instance", () => {
  try {
    if (globalThis.__MAIN_WIN__) {
      const w = globalThis.__MAIN_WIN__;
      if (w.isMinimized()) w.restore();
      w.focus();
    }
  } catch (_) {}
});
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const axios = require("axios");
const keytar = require("keytar");
const Mustache = require("mustache");
const { loadConfig, saveConfig, saveState, configPaths } = require("./config");
const SERVICE = "AsuRadioControl";
const ACCOUNT = "duckdns_token";

let IS_PRIMARY_INSTANCE = false;

let nginxProc = null;
let icecastProc = null;
const net = require("net");

function isPortListening(host, port, timeoutMs = 300) {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    let done = false;

    const finish = (ok) => {
      if (done) return;
      done = true;
      try { sock.destroy(); } catch (_) {}
      resolve(ok);
    };

    sock.setTimeout(timeoutMs);
    sock.once("connect", () => finish(true));
    sock.once("timeout", () => finish(false));
    sock.once("error", () => finish(false));

    sock.connect(port, host);
  });
}

async function waitPortUp(host, port, tries = 60, intervalMs = 250) {
  for (let i = 0; i < tries; i++) {
    const ok = await isPortListening(host, port, 300);
    if (ok) return true;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`port not up: ${host}:${port}`);
}
async function waitHttpOk(url, tries = 80, intervalMs = 250, timeoutMs = 1200) {
  for (let i = 0; i < tries; i++) {
    try {
      const u = new URL(url);
      const mod = (u.protocol === "https:") ? require("https") : require("http");

      const ok = await new Promise((resolve) => {
        const req = mod.request(
          {
            protocol: u.protocol,
            hostname: u.hostname,
            port: u.port,
            path: u.pathname + (u.search || ""),
            method: "GET",
            rejectUnauthorized: false,
          },
          (res) => {
            const code = res.statusCode || 0;
            res.resume();
            resolve(code >= 200 && code < 300);
          }
        );

        req.on("error", () => resolve(false));
        req.setTimeout(timeoutMs, () => {
          try { req.destroy(); } catch (_) {}
          resolve(false);
        });
        req.end();
      });

      if (ok) return true;
    } catch (_) {}

    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`health not ok: ${url}`);
}

// --- watchdog (24h endurance) ---
let wdTimer = null;
let wdFail = 0;
let wdCooldownUntil = 0;

const WD_INTERVAL_MS = 30_000;   // 30s
const WD_TIMEOUT_MS  = 5_000;    // 5s
const WD_COOLDOWN_MS = 5 * 60_000; // 5min

function terminateChild(child) {
  if (!child) return;
  try { child.kill("SIGTERM"); } catch (_) {}
  setTimeout(() => { try { child.kill("SIGKILL"); } catch (_) {} }, 1500);
}

function probeStreamOnce(url, timeoutMs) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const mod = (u.protocol === "https:") ? https : require("http");

    const req = mod.request(
      {
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + (u.search || ""),
        method: "GET",
        headers: { Range: "bytes=0-0" }, // 先頭1バイトで即判定を狙う
        rejectUnauthorized: false, // curl -k 相当（ローカル自己署名対策）
      },
      (res) => {
        const code = res.statusCode || 0;

        // 200/206 を成功扱い（ストリームは206になりがち）
        if (code === 200 || code === 206) {
          let done = false;
          res.once("data", () => {
            if (done) return;
            done = true;
            try { req.destroy(); } catch (_) {}
            try { res.destroy(); } catch (_) {}
            resolve({ ok: true, code });
          });

          // データが来ない場合もあるので保険
          res.once("end", () => resolve({ ok: true, code }));
          return;
        }

        resolve({ ok: false, code });
      }
    );

    req.on("timeout", () => {
      try { req.destroy(); } catch (_) {}
      resolve({ ok: false, code: 0, error: "timeout" });
    });

    req.on("error", (e) => resolve({ ok: false, code: 0, error: String(e && e.message ? e.message : e) }));
    req.setTimeout(timeoutMs);
    req.end();
  });
}

async function restartTunnelBestEffort() {
  try { if (tunnelManager && tunnelManager.stop) tunnelManager.stop(); } catch (_) {}
  try { if (tunnelManager && tunnelManager.start) tunnelManager.start(); } catch (e) {
    console.log("[watchdog] tunnel restart error", String(e && e.message ? e.message : e));
  }
}

function startWatchdog(runtimeDir, iceConf, ngxConf) {
  if (wdTimer) return; // 二重起動防止
  console.log("[watchdog] start");

  let inTick = false;
  let iceFail = 0;
  let httpsFail = 0;

  const FAIL_THRESHOLD = 2;      // 2回連続で失敗したら復旧動作
  const COOLDOWN_MS = 10_000;    // 再起動後しばらく触らない

  function headOk(url, timeoutMs = 900) {
    return new Promise((resolve) => {
      try {
        const u = new URL(url);
        const mod = u.protocol === "https:" ? require("https") : require("http");
        const req = mod.request(
          {
            protocol: u.protocol,
            hostname: u.hostname,
            port: u.port,
            path: u.pathname + u.search,
            method: "HEAD",
            timeout: timeoutMs,
            rejectUnauthorized: false, // https://127.0.0.1 用
          },
          (res) => {
            const code = res.statusCode || 0;
            // Icecastは 200/206 が正常域、healthz は 200
            res.resume();
            resolve(code === 200 || code === 206 || code === 302);
          }
        );
        req.on("timeout", () => { try { req.destroy(); } catch (_) {} resolve(false); });
        req.on("error", () => resolve(false));
        req.end();
      } catch (_) {
        resolve(false);
      }
    });
  }

  wdTimer = setInterval(async () => {
    if (inTick) return;
    inTick = true;

    try {
      const ports =
        (CURRENT_CONFIG &&
          CURRENT_CONFIG.ports &&
          CURRENT_CONFIG.ports.preferred) || {};

      const icePort   = ports.icecast    || 8000;
      const httpsPort = ports.nginxHttps || 8443;

      // cooldown中は“観測だけ”して終わる
      const now = Date.now();

      // --- health check (HTTP) ---
      const iceOk = await headOk(`http://127.0.0.1:${icePort}/asuradio`, 900);
      iceFail = iceOk ? 0 : (iceFail + 1);

      const httpsOk = await headOk(`https://127.0.0.1:${httpsPort}/healthz`, 900);
      httpsFail = httpsOk ? 0 : (httpsFail + 1);

      if (now < wdCooldownUntil) return;

      // --- recovery ---
      if (iceFail >= FAIL_THRESHOLD) {
        console.log("[watchdog] icecast unhealthy -> restart");
        try { startIcecast(runtimeDir, iceConf); } catch (e) { console.log("[watchdog] startIcecast failed", String(e)); }
        wdCooldownUntil = Date.now() + COOLDOWN_MS;
        iceFail = 0;
      }

      if (httpsFail >= FAIL_THRESHOLD) {
        console.log("[watchdog] nginx(https) unhealthy -> restart");
        try { startNginx(runtimeDir, ngxConf); } catch (e) { console.log("[watchdog] startNginx failed", String(e)); }
        wdCooldownUntil = Date.now() + COOLDOWN_MS;
        httpsFail = 0;
      }

    } catch (e) {
      console.log("[watchdog] loop error", String(e));
    } finally {
      inTick = false;
    }
  }, WD_INTERVAL_MS);
}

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

async function checkNginxStream(host = "127.0.0.1", port = 8080) {
  // NOTE: ストリーム(/asuradio)をヘルスチェックに使うと接続数を食い潰す。
  //       Nginxの生存は軽量な /healthz で確認する。
  const url = `http://${host}:${port}/healthz`;
  try {
    const r = await httpGetText(url, 800);
    return { ok: r.status === 200, where: "nginx", status: r.status };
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

// ---- single instance lock (runtime/lock.json) ----
function getLockPath() {
  return path.join(getRuntimeDir(), "lock.json");
}

function pidAlive(pid) {
  try { process.kill(pid, 0); return true; } catch (_) { return false; }
}

function acquireLockOrExit() {
  const runtimeDir = getRuntimeDir();
  try { fs.mkdirSync(runtimeDir, { recursive: true }); } catch (_) {}

  const lockPath = getLockPath();
  const me = { pid: process.pid, startedAt: Date.now() };

  // 既存ロックがあればチェック
  if (fs.existsSync(lockPath)) {
    try {
      const old = JSON.parse(fs.readFileSync(lockPath, "utf-8"));
      const oldPid = old && old.pid ? Number(old.pid) : 0;
      if (oldPid && pidAlive(oldPid)) {
        console.error("[LOCK] already running pid=", oldPid);
        app.quit();
        return false;
      }
      // stale lock
      fs.unlinkSync(lockPath);
    } catch (_) {
      try { fs.unlinkSync(lockPath); } catch (_) {}
    }
  }

  // 原子的に作る（wx）
  try {
    const fd = fs.openSync(lockPath, "wx");
    fs.writeFileSync(fd, JSON.stringify(me, null, 2));
    fs.closeSync(fd);
    IS_PRIMARY_INSTANCE = true;    
    return true;
  } catch (e) {
    console.error("[LOCK] failed:", e && e.message ? e.message : String(e));
    app.quit();
    return false;
  }
}

function releaseLock() {
  try {
    const p = getLockPath();
    if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch (_) {}
}

function copyDirRecursiveIfMissing(src, dst) {
  ensureDir(dst);
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) {
      copyDirRecursiveIfMissing(s, d);
    } else {
      if (!fs.existsSync(d)) fs.copyFileSync(s, d);
    }
  }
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

  // --- icecast web/admin assets (status-json.xsl など) ---
  const srcWeb = resPath("templates", "icecast", "web");
  const srcAdmin = resPath("templates", "icecast", "admin");
  const dstWeb = path.join(runtimeDir, "web");
  const dstAdmin = path.join(runtimeDir, "admin");
  copyDirRecursiveIfMissing(srcWeb, dstWeb);
  copyDirRecursiveIfMissing(srcAdmin, dstAdmin);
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
  if (icecastProc) icecastProc = null;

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
     icecastProc = null;
  });
}

function startNginx(runtimeDir, ngxConf) {
  if (isProcessAlive(nginxProc)) return;
  if (nginxProc) nginxProc = null;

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
  nginxProc.on("exit", (code, signal) => {
    console.error("Nginx exited", { code, signal });
    nginxProc = null; // ★外部kill/異常終了後に復旧できるように
  });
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

  killProcHard(icecastProc);

  if (wdTimer) {
    clearInterval(wdTimer);
    wdTimer = null;
    console.log("[watchdog] stopped");
  }
  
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
  const ports =
    (CURRENT_CONFIG &&
      CURRENT_CONFIG.ports &&
      CURRENT_CONFIG.ports.preferred) || {};

  const icePort   = ports.icecast   || 8000;
  const httpPort  = ports.nginxHttp || 8080;
  const httpsPort = ports.nginxHttps || 8443;

  const iceUrl  = `http://127.0.0.1:${icePort}/asuradio`;
  const httpUrl = `http://127.0.0.1:${httpPort}/asuradio`;
  const httpsUrl = `https://127.0.0.1:${httpsPort}/asuradio`;

  // 1byteだけ取れれば「音源到達OK」とみなす（製品思想：落ちない配信）
  async function rangeOk(url, timeoutMs = 3000) {
    return new Promise((resolve) => {
      try {
        const u = new URL(url);
        const mod = u.protocol === "https:" ? require("https") : require("http");

        const req = mod.request(
          {
            protocol: u.protocol,
            hostname: u.hostname,
            port: u.port,
            path: u.pathname + u.search,
            method: "GET",
            headers: { Range: "bytes=0-0" },
            timeout: timeoutMs,
            rejectUnauthorized: false, // https://127.0.0.1 用
          },
          (res) => {
            const ok = (res.statusCode === 200 || res.statusCode === 206);
            // すぐ閉じる（耐久のため）
            res.resume();
            res.on("end", () => resolve(ok));
            // endが来ないケースもあるので保険
            setTimeout(() => resolve(ok), 100);
          }
        );

        req.on("timeout", () => { try { req.destroy(); } catch (_) {} resolve(false); });
        req.on("error", () => resolve(false));
        req.end();
      } catch (_) {
        resolve(false);
      }
    });
  }

  const out = {
    icecast: { ok: false, msg: "down", live: false, mount: iceUrl, listeners: null },
    nginxHttp: { ok: false, msg: "down", live: false },
    nginxHttps: { ok: false, msg: "down", live: false },
  };

  // ---- Icecast ----
  const iceUp = await isPortListening("127.0.0.1", icePort);
  out.icecast.ok = !!iceUp;
  if (!iceUp) {
    out.icecast.msg = `down (port ${icePort})`;
  } else {
    const live = await rangeOk(iceUrl, 3000);
    out.icecast.live = !!live;
    out.icecast.msg = live ? "ON AIR" : "up (no stream / source?)";
  }

  // ---- Nginx HTTP (参考) ----
  const httpUp = await isPortListening("127.0.0.1", httpPort);
  out.nginxHttp.ok = !!httpUp;
  if (!httpUp) {
    out.nginxHttp.msg = `down (port ${httpPort})`;
  } else {
    const live = await rangeOk(httpUrl, 3000);
    out.nginxHttp.live = !!live;
    out.nginxHttp.msg = live ? "stream OK" : "up (stream NG)";
  }

  // ---- Nginx HTTPS (本命) ----
  const httpsUp = await isPortListening("127.0.0.1", httpsPort);
  out.nginxHttps.ok = !!httpsUp;
  if (!httpsUp) {
    out.nginxHttps.msg = `down (port ${httpsPort})`;
  } else {
    const live = await rangeOk(httpsUrl, 3000);
    out.nginxHttps.live = !!live;
    out.nginxHttps.msg = live ? "stream OK" : "up (stream NG)";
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

globalThis.__MAIN_WIN__ = win;  

  // --- renderer console -> terminal ---
  win.webContents.on("console-message", (_e, level, message, line, sourceId) => {
    console.log(`[renderer] L${level} ${message} (${sourceId}:${line})`);
  });
await win.loadFile("index.html");
}

// -------- 起動フロー --------
app.whenReady().then(async() => {
  if (!acquireLockOrExit()) return;
const userDataDir = app.getPath("userData");
const cfgRes = loadConfig(userDataDir);

if (!cfgRes.ok) {
  console.error(cfgRes.error);
  releaseLock();
  app.quit();
  return;
}

const appConfig = cfgRes.config;
console.log("Loaded config:", appConfig);
CURRENT_CONFIG = appConfig;

  const runtimeDir = getRuntimeDir();
  copyBundledBinariesIfNeeded(runtimeDir);
  const { iceConf, ngxConf } = renderConfigsIfNeeded(runtimeDir);

  
  try {
    ensureNginxHttps(ngxConf, runtimeDir, appConfig);
  } catch (e) {
    console.error("[nginx] ensure https failed", String(e));
  }

// 起動（最小構成）※二重起動防止つき
const icePort =
  (appConfig && appConfig.ports && appConfig.ports.preferred && appConfig.ports.preferred.icecast) || 8000;
const httpPort =
  (appConfig && appConfig.ports && appConfig.ports.preferred && appConfig.ports.preferred.nginxHttp) || 8080;
const httpsPort =
  (appConfig && appConfig.ports && appConfig.ports.preferred && appConfig.ports.preferred.nginxHttps) || 8443;

const iceUp = await isPortListening("127.0.0.1", icePort);
const httpUp = await isPortListening("127.0.0.1", httpPort);
const httpsUp = await isPortListening("127.0.0.1", httpsPort);

if (!iceUp) {
  console.log("[boot] icecast not listening -> start");
  startIcecast(runtimeDir, iceConf);
} else {
  console.log("[boot] icecast already listening -> skip");
}

if (!httpUp || !httpsUp) {
  console.log("[boot] nginx not listening -> start", { httpUp, httpsUp });
  startNginx(runtimeDir, ngxConf);
} else {
  console.log("[boot] nginx already listening -> skip");
}

// ---- boot wait (healthz): nginx https /healthz が 200 になるまで待つ ----
try {
  await waitHttpOk(`https://127.0.0.1:${httpsPort}/healthz`, 80, 250, 1200); // 最大20秒
  console.log("[boot] healthz ok");
} catch (e) {
  console.error("[boot] healthz not ok", String(e));
}

startWatchdog(runtimeDir, iceConf, ngxConf);

// Tunnelは最後
try { tunnelManager.start(); } catch (e) { console.log("[tunnel] start error", String(e)); }

await createWindow();
});

// 終了時に止める
app.on("before-quit", () => {
  if (IS_PRIMARY_INSTANCE) stopAll();
  releaseLock();
});

app.on("window-all-closed", () => {
  if (IS_PRIMARY_INSTANCE) stopAll();
  releaseLock();
  app.quit();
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
  const { ipcMain, clipboard } = require("electron");

  // 既に登録済みなら二重登録しない
  if (!ipcMain._asuTunnelRegistered) {
    ipcMain._asuTunnelRegistered = true;

    ipcMain.handle("asu:get-tunnel-state", async () => {
      // tunnel_manager の状態を唯一の真実にする
      return tunnelManager.status();
    });

    ipcMain.handle("asu:copy-tunnel-url", async () => {
      const st = tunnelManager.status();
      const url = st && st.publicUrl;
      if (!url) return false;
      clipboard.writeText(String(url));
      return true;
    });
  }
} catch (e) {
  console.log("[tunnel-ipc] init error", String(e));
}


