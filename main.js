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

// ---- arc helpers ----
function arcPick(line, key){
  const s = String(line || "");
  const re = new RegExp("\\b" + key + '="([^"]*)"');
  const m = s.match(re);
  return m ? m[1] : "";
}

function arcIsoMs(line){
  const s = String(line || "");
  const iso = s.split(" ")[0];
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}

function hasRecentExternalAsuradioHit(windowMs = 120000){
  const p = nginxAccessLogPath();
  if (!fs.existsSync(p)) return false;

  try {
    const txt = fs.readFileSync(p, "utf8");
    const lines = String(txt || "").split(/\r?\n/);
    const now = Date.now();

    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (!line) continue;
      if (!line.includes('req="GET /asuradio ')) continue;
      if (!(line.includes(' st=200 ') || line.includes(' st=206 '))) continue;

      const cfip = arcPick(line, "cfip");
      const tms = arcIsoMs(line);
      if (!Number.isFinite(tms) || (now - tms) > windowMs) continue;

      if (!isPrivateOrLocalIp(cfip)) {
        return true;
      }
    }
  } catch (_) {}

  return false;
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

function appendBootLog(line) {
  try {
    const dir = app.getPath("userData");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, "boot.log");
    const ts = new Date().toISOString();
    fs.appendFileSync(file, `[${ts}] ${line}\n`, "utf8");
  } catch (_) {}
}

const { spawn } = require("child_process");
const axios = require("axios");
const keytar = require("keytar");
// 笘・secrets (Icecast passwords)
const SECRET_SERVICE = "AsuRadioControl";

function genPassword(len = 20) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_";
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

async function getOrCreateSecret(accountKey) {
  try {
    const cur = await keytar.getPassword(SECRET_SERVICE, accountKey);
    if (cur && String(cur).trim()) return String(cur);
    const p = genPassword(20);
    await keytar.setPassword(SECRET_SERVICE, accountKey, p);
    return p;
  } catch (e) {
    // keytar荳榊庄縺ｧ繧ょ虚菴懊・豁｢繧√↑縺・ｼ医◆縺縺怜・襍ｷ蜍輔〒螟峨ｏ繧具ｼ・
    return genPassword(20);
  }
}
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

// ===== Total Access (Nginx access_log based; persistent; daily finalize at 00:00) =====
function totalAccessStatePath(){
  const runtimeDir = getRuntimeDir();
  return path.join(runtimeDir, "metrics", "total_access.json");
}

function readTotalAccessState(){
  try{
    const p = totalAccessStatePath();
    if(!fs.existsSync(p)){
return { total:0, pending:0, lastByte:0, dailyDate:"", lastSeen:{} };
    }
    const j = JSON.parse(fs.readFileSync(p, "utf-8"));
return Object.assign({ total:0, pending:0, lastByte:0, dailyTotal:0, dailyDate:"" }, j || {});
  }catch(_){
return { total:0, pending:0, lastByte:0, dailyDate:"", lastSeen:{} };
  }
}

function writeTotalAccessState(st){
  try{
    const p = totalAccessStatePath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(st, null, 2), "utf-8");
  }catch(_){}
}

function ymdLocal(d=new Date()){
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth()+1).padStart(2,"0");
  const dd = String(d.getDate()).padStart(2,"0");
  return `${yyyy}-${mm}-${dd}`;
}

// 笘・ｻ雁屓遒ｺ螳夲ｼ嗷untime/logs/access.log
function nginxAccessLogPath(){
  const runtimeDir = getRuntimeDir();
  return path.join(runtimeDir, "nginx", "logs", "stream_access.log");
}

function arcPick(line, key){
  const s = String(line || "");
  const re = new RegExp("\\b" + key + '="([^"]*)"');
  const m = s.match(re);
  return m ? m[1] : "";
}

function arcIsoMs(line){
  const s = String(line || "");
  const iso = s.split(" ")[0]; // 2026-...+09:00
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}

function isPrivateOrLocalIp(rawIp){
  const ip0 = String(rawIp || "").trim().toLowerCase();
  if (!ip0 || ip0 === "-" || ip0 === "unknown") return true;

  const ip = ip0.replace(/^::ffff:/, "");

  if (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip === "localhost"
  ) {
    return true;
  }

  if (
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("169.254.")
  ) {
    return true;
  }

  const m172 = ip.match(/^172\.(\d{1,3})\./);
  if (m172) {
    const n = Number(m172[1]);
    if (n >= 16 && n <= 31) return true;
  }

  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80:")) {
    return true;
  }

  return false;
}

function hasRecentExternalAsuradioHit(windowMs = 120000){
  const p = nginxAccessLogPath();
  if (!fs.existsSync(p)) return false;

  try {
    const txt = fs.readFileSync(p, "utf8");
    const lines = String(txt || "").split(/\r?\n/);
    const now = Date.now();

    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (!line) continue;
      if (!line.includes('req="GET /asuradio ')) continue;
      if (!(line.includes(' st=200 ') || line.includes(' st=206 '))) continue;

      const cfip = arcPick(line, "cfip");
      const tms = arcIsoMs(line);
      if (!Number.isFinite(tms) || (now - tms) > windowMs) continue;

      if (!isPrivateOrLocalIp(cfip)) {
        return true;
      }
    }
  } catch (_) {}

  return false;
}

// access.log 繧貞燕蝗櫁ｪｭ莠・ｽ咲ｽｮ縺九ｉ蠅怜・縺縺題ｪｭ縺ｿ縲・asuradio 謌仙粥(200/206)縺ｮ陦梧焚繧呈焚縺医ｋ
function scanAsuradioAccessIncrement(){
  const p = nginxAccessLogPath();
  if(!fs.existsSync(p)) return 0;

  const st = readTotalAccessState();
  const size = fs.statSync(p).size;

  // log truncate/rotate 蟇ｾ遲・
  let start = Number(st.lastByte || 0);
  if(!Number.isFinite(start) || start < 0) start = 0;
  if(size < start) start = 0;
  if(size === start) return 0;

  const fd = fs.openSync(p, "r");
  try{
    const buf = Buffer.alloc(size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    const txt = buf.toString("utf8");

let inc = 0;
const lines = txt.split("\n");

// 30遘剃ｸｸ繧・ｼ亥酔荳遶ｯ譛ｫ縺ｮ騾｣謇難ｼ・Phone2譛ｬ蜷ｸ蜿趣ｼ・
const WINDOW_MS = 30_000;

// state縺ｫ lastSeen 繧呈戟縺溘○繧具ｼ域ｰｸ邯壼喧縺輔ｌ繧句燕謠撰ｼ・
if(!st.lastSeen || typeof st.lastSeen !== "object") st.lastSeen = {};

for(const line of lines){

  // arc_stream蠖｢蠑・ st=200 req="GET /asuradio HTTP/1.1"
  if(!line.includes('req="GET /asuradio ')) continue;
  if(!(line.includes(' st=200 ') || line.includes(' st=206 '))) continue;

  const cfip = arcPick(line, "cfip"); // 螳溘け繝ｩ繧､繧｢繝ｳ繝・P・医≠縺ｪ縺溘・繝ｭ繧ｰ縺ｧ蜿悶ｌ縺ｦ繧具ｼ・
  const ua   = arcPick(line, "ua");
  const key  = String(cfip || "-") + "|" + String(ua || "-");

  const tms  = arcIsoMs(line) || Date.now();

  const prev = Number(st.lastSeen[key] || 0);
  if(prev > 0 && (tms - prev) < WINDOW_MS) continue;

  st.lastSeen[key] = tms;
  inc++;
}

    // 隱ｭ莠・ｽ咲ｽｮ譖ｴ譁ｰ・亥ｷｨ螟ｧ繝ｭ繧ｰ蜀崎ｵｰ譟ｻ繧帝亟縺撰ｼ・
    st.lastByte = size;
    writeTotalAccessState(st);

    return inc;
  } finally {
    try{ fs.closeSync(fd); }catch(_){}
  }
}

// 譌･荳ｭ・嗔ending 縺ｫ雋ｯ繧√ｋ・・I縺ｯ dailyTotal 縺縺代ｒ隕九ｋ・・
function bumpPendingTotalAccess(){
  const inc = scanAsuradioAccessIncrement();
  if(!inc) return;

  const st = readTotalAccessState();
  st.pending = Number(st.pending || 0) + Number(inc || 0);
  writeTotalAccessState(st);
}

// 00:00・嗔ending 繧・total 縺ｫ遒ｺ螳壼渚譏・・譌･1蝗槭□縺托ｼ・
function finalizeDailyTotalAccess(){
  // 逶ｴ蜑阪・蠅怜・繧よ鏡縺・
  bumpPendingTotalAccess();

  const st = readTotalAccessState();
  const today = ymdLocal(new Date());

  // 縺吶〒縺ｫ莉頑律縺ｮ遒ｺ螳壹′貂医ｓ縺ｧ縺・ｌ縺ｰ菴輔ｂ縺励↑縺・
  if (st.dailyDate === today) return;

  st.total = Number(st.total || 0) + Number(st.pending || 0);
  st.pending = 0;
  st.dailyDate = today;
  writeTotalAccessState(st);
}

function scheduleDailyTotalAccessUpdate(){
  const now = new Date();
  const next = new Date(now);
  // 谺｡縺ｮ 00:00・・莉頑律縺ｮ24:00・・
  next.setHours(24,0,0,0);
  const ms = next.getTime() - now.getTime();

  setTimeout(()=>{
    try{ finalizeDailyTotalAccess(); }catch(_){}
    scheduleDailyTotalAccessUpdate();
  }, ms);
}

// --- watchdog (24h endurance) ---
let wdTimer = null;
let wdFail = 0;
let wdCooldownUntil = 0;

const WD_INTERVAL_MS = 30_000;   // 30s
const WD_TIMEOUT_MS  = 5_000;    // 5s
const WD_COOLDOWN_MS = 5 * 60_000; // 5min
const WD_BACKOFF_BASE_MS = 15_000; // 15s

let iceRestartStreak = 0;
let httpsRestartStreak = 0;

let lastNotifyIceAt = 0;
let lastNotifyHttpsAt = 0;

const MAX_BACKOFF_MS = 5 * 60 * 1000;     // 譛螟ｧ5蛻・
const NOTIFY_GAP_MS  = 60 * 1000;         // 騾夂衍縺ｯ譛遏ｭ縺ｧ繧・0遘偵↓1蝗・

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
        headers: { Range: "bytes=0-0" }, // 蜈磯ｭ1繝舌う繝医〒蜊ｳ蛻､螳壹ｒ迢吶≧
        rejectUnauthorized: false, // curl -k 逶ｸ蠖難ｼ医Ο繝ｼ繧ｫ繝ｫ閾ｪ蟾ｱ鄂ｲ蜷榊ｯｾ遲厄ｼ・
      },
      (res) => {
        const code = res.statusCode || 0;

        // 200/206 繧呈・蜉滓桶縺・ｼ医せ繝医Μ繝ｼ繝縺ｯ206縺ｫ縺ｪ繧翫′縺｡・・
        if (code === 200 || code === 206) {
          let done = false;
          res.once("data", () => {
            if (done) return;
            done = true;
            try { req.destroy(); } catch (_) {}
            try { res.destroy(); } catch (_) {}
            resolve({ ok: true, code });
          });

          // 繝・・繧ｿ縺梧擂縺ｪ縺・ｴ蜷医ｂ縺ゅｋ縺ｮ縺ｧ菫晞匱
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
  if (wdTimer) return; // 莠碁㍾襍ｷ蜍暮亟豁｢
  console.log("[watchdog] start");

  let inTick = false;
  let iceFail = 0;
  let httpsFail = 0;
let lastNotifyIceAt = 0;
let lastNotifyHttpsAt = 0;

  const FAIL_THRESHOLD = 2;      // 2蝗樣｣邯壹〒螟ｱ謨励＠縺溘ｉ蠕ｩ譌ｧ蜍穂ｽ・
  const COOLDOWN_MS = 10_000;    // 蜀崎ｵｷ蜍募ｾ後＠縺ｰ繧峨￥隗ｦ繧峨↑縺・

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
            rejectUnauthorized: false, // https://127.0.0.1 逕ｨ
          },
          (res) => {
            const code = res.statusCode || 0;
            // Icecast縺ｯ 200/206 縺梧ｭ｣蟶ｸ蝓溘”ealthz 縺ｯ 200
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

  function getOk(url, timeoutMs = 900) {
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
            timeout: timeoutMs,
            rejectUnauthorized: false,
          },
          (res) => {
            const code = res.statusCode || 0;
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

      // cooldown荳ｭ縺ｯ窶懆ｦｳ貂ｬ縺縺鯛昴＠縺ｦ邨ゅｏ繧・
      const now = Date.now();

      // --- health check (HTTP) ---
      const iceOk = await getOk(`http://127.0.0.1:${icePort}/status-json.xsl`, 900);      
      iceFail = iceOk ? 0 : (iceFail + 1);

      const httpsOk = await headOk(`https://127.0.0.1:${httpsPort}/healthz`, 900);
      httpsFail = httpsOk ? 0 : (httpsFail + 1);

      if (now < wdCooldownUntil) return;

      // --- recovery ---
      // --- recovery (with backoff & notify throttling) ---
      if (iceFail >= FAIL_THRESHOLD) {
        iceRestartStreak += 1;

       const backoff = Math.min(
  WD_COOLDOWN_MS,
  WD_BACKOFF_BASE_MS * Math.pow(2, Math.max(0, iceRestartStreak - 1))
);

        console.log(`[watchdog] icecast unhealthy -> restart (streak=${iceRestartStreak}, backoff=${backoff}ms)`);

if (
  typeof notify === "function" &&
  iceRestartStreak < 3 &&
  (Date.now() - lastNotifyIceAt > NOTIFY_GAP_MS)
) {
  try { notify("Icecast down", `Restarting... (x${iceRestartStreak})`); } catch (_) {}
  lastNotifyIceAt = Date.now();
}

        try { startIcecast(runtimeDir, iceConf); }
        catch (e) { console.log("[watchdog] startIcecast failed", String(e)); }

        wdCooldownUntil = Date.now() + backoff;
        iceFail = 0;
      } else if (iceOk) {
        iceRestartStreak = 0;
      }

      if (httpsFail >= FAIL_THRESHOLD) {
        httpsRestartStreak += 1;

       const backoff = Math.min(
  WD_COOLDOWN_MS,
  WD_BACKOFF_BASE_MS * Math.pow(2, Math.max(0, httpsRestartStreak - 1))
);

        console.log(`[watchdog] nginx(https) unhealthy -> restart (streak=${httpsRestartStreak}, backoff=${backoff}ms)`);

if (
  typeof notify === "function" &&
  httpsRestartStreak < 3 &&
  (Date.now() - lastNotifyHttpsAt > NOTIFY_GAP_MS)
) {
  try { notify("Nginx down", `Restarting... (x${httpsRestartStreak})`); } catch (_) {}
  lastNotifyHttpsAt = Date.now();
}

        try { startNginx(runtimeDir, ngxConf); }
        catch (e) { console.log("[watchdog] startNginx failed", String(e)); }

        wdCooldownUntil = Date.now() + backoff;
        httpsFail = 0;
      } else if (httpsOk) {
        httpsRestartStreak = 0;
      }

    } catch (e) {
      console.log("[watchdog] loop error", String(e));
    } finally {
      inTick = false;
    }
  }, WD_INTERVAL_MS);
}

function resPath(...p) {
  // 髢狗匱荳ｭ: 繝励Ο繧ｸ繧ｧ繧ｯ繝育峩荳・/ 繝代ャ繧ｱ繝ｼ繧ｸ蠕・ resources/
  const base = app.isPackaged ? process.resourcesPath : __dirname;
  return path.join(base, ...p);
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

const toNginxPath = (p) => String(p ?? "").replace(/\\/g, "/");

function writeFromTemplate(templateFile, outFile, view) {
  const tpl = fs.readFileSync(templateFile, "utf8");
  const rendered = Mustache.render(tpl, view);
  // normalize (Windows-safe): no BOM, stable newlines
  const renderedNorm = String(rendered ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  // Write as UTF-8 *without BOM* (critical for nginx on Windows)
  fs.writeFileSync(outFile, renderedNorm, { encoding: "utf8" });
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
  // NOTE: 繧ｹ繝医Μ繝ｼ繝(/asuradio)繧偵・繝ｫ繧ｹ繝√ぉ繝・け縺ｫ菴ｿ縺・→謗･邯壽焚繧帝｣溘＞貎ｰ縺吶・
  //       Nginx縺ｮ逕溷ｭ倥・霆ｽ驥上↑ /healthz 縺ｧ遒ｺ隱阪☆繧九・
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
  // userData驟堺ｸ九↓螻暮幕縺励※蜍輔°縺呻ｼ域嶌縺崎ｾｼ縺ｿOK & 螳牙ｮ夲ｼ・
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

  // 譌｢蟄倥Ο繝・け縺後≠繧後・繝√ぉ繝・け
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

  // 蜴溷ｭ千噪縺ｫ菴懊ｋ・・x・・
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
  if (!fs.existsSync(d)) {
    fs.mkdirSync(path.dirname(d), { recursive: true });
    fs.copyFileSync(s, d);
  }
}
}
}

// backward-compat: old name used by copyBundledBinariesIfNeeded
function copyDirRecursiveSync(src, dst){
  return copyDirRecursiveIfMissing(src, dst);
}

function copyDirRecursiveOverwrite(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });

  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);

    if (entry.isDirectory()) {
      copyDirRecursiveOverwrite(s, d);
    } else {
      fs.mkdirSync(path.dirname(d), { recursive: true });
      fs.copyFileSync(s, d);
    }
  }
}

function copyBundledBinariesIfNeeded(runtimeDir) {
  const bundledNginxDir = resPath("bundled", "nginx");
  const bundledIceDir = resPath("bundled", "icecast");
  const bundledSslDir = resPath("bundled", "ssl");
  const bundledTunnelDir = resPath("bundled", "tunnel");

  const outNginxDir = path.join(runtimeDir, "nginx");
  const outIceDir = path.join(runtimeDir, "icecast");
  const outSslDir = path.join(runtimeDir, "ssl");
  const outTunnelDir = path.join(runtimeDir, "tunnel");

  fs.mkdirSync(outNginxDir, { recursive: true });
  fs.mkdirSync(outIceDir, { recursive: true });
  fs.mkdirSync(outSslDir, { recursive: true });
  fs.mkdirSync(outTunnelDir, { recursive: true });

  copyDirRecursiveIfMissing(bundledNginxDir, outNginxDir);
  copyDirRecursiveOverwrite(bundledIceDir, outIceDir);
  copyDirRecursiveOverwrite(bundledSslDir, outSslDir);

  if (fs.existsSync(bundledTunnelDir)) {
  copyDirRecursiveIfMissing(bundledTunnelDir, outTunnelDir);
}

  const srcWeb = resPath("templates", "icecast", "web");
  const srcAdmin = resPath("templates", "icecast", "admin");
  const dstWeb = path.join(runtimeDir, "web");
  const dstAdmin = path.join(runtimeDir, "admin");

  fs.mkdirSync(dstWeb, { recursive: true });
  fs.mkdirSync(dstAdmin, { recursive: true });

  copyDirRecursiveOverwrite(srcWeb, dstWeb);
  copyDirRecursiveOverwrite(srcAdmin, dstAdmin);

  fs.mkdirSync(path.join(runtimeDir, "nginx", "logs"), { recursive: true });
  fs.mkdirSync(path.join(runtimeDir, "nginx", "temp"), { recursive: true });
  fs.mkdirSync(path.join(runtimeDir, "nginx", "temp", "client_body_temp"), { recursive: true });
  fs.mkdirSync(path.join(runtimeDir, "nginx", "temp", "proxy_temp"), { recursive: true });
  fs.mkdirSync(path.join(runtimeDir, "nginx", "temp", "fastcgi_temp"), { recursive: true });
  fs.mkdirSync(path.join(runtimeDir, "nginx", "temp", "uwsgi_temp"), { recursive: true });
  fs.mkdirSync(path.join(runtimeDir, "nginx", "temp", "scgi_temp"), { recursive: true });
}

function isoNow() { return new Date().toISOString(); }
function addDaysISO(iso, days){
  const d = iso ? new Date(iso) : new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}
function isTrialActive(billing){
  try{
    const e = billing?.trial?.endsAt;
    if (!e) return false;
    return Date.now() < new Date(e).getTime();
  }catch(_){ return false; }
}

function genStationId(){
  // 12-hex (URL fixed, enough uniqueness for ARC)
  const s = Math.random().toString(16).slice(2) + Date.now().toString(16);
  return s.replace(/[^0-9a-f]/gi, "").slice(0,12).padEnd(12,"0");
}

function ensureTrialInitialized(cfg){
  const b = cfg.billing || (cfg.billing = {});
  const t = b.trial || (b.trial = {});

    if (!t.startedAt) t.startedAt = null;
  if (!t.endsAt) t.endsAt = null;
  if (typeof b.status !== "string" || !b.status) b.status = "none";
  if (typeof b.plan !== "string" || !b.plan) b.plan = "pro";

  return b;
}

function ensureAnalyticsInitialized(cfg){
  const a = cfg.analytics || (cfg.analytics = {});
  if (typeof a.totalListeningSessions !== "number") a.totalListeningSessions = 0;
  if (!a.nginxAccess) a.nginxAccess = {};
  if (typeof a.nginxAccess.offset !== "number") a.nginxAccess.offset = 0;
  if (typeof a.nginxAccess.fileId !== "string") a.nginxAccess.fileId = "";
  if (typeof a.nginxAccess.lastScanAt !== "string") a.nginxAccess.lastScanAt = "";
  if (!a.nginxAccess.recentSessions || typeof a.nginxAccess.recentSessions !== "object") {
    a.nginxAccess.recentSessions = {};
  }
  return a;
}

function getNginxAccessLogPath(userDataDir){
  return path.join(userDataDir, "runtime", "logs", "stream_access.log");
}

function getAccessLogFileId(stat){
  try{
    return `${stat.dev || ""}:${stat.ino || ""}:${stat.size || 0}:${stat.mtimeMs || 0}`;
  }catch(_){
    return "";
  }
}

function parseNginxAccessTimeToMs(raw) {
  try {
    const m = String(raw || "").match(
      /^(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})$/
    );
    if (!m) return null;

    const [, dd, monStr, yyyy, hh, mm, ss, tz] = m;
    const months = {
      Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06",
      Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12"
    };
    const mon = months[monStr];
    if (!mon) return null;

    const tzNorm = `${tz.slice(0, 3)}:${tz.slice(3, 5)}`;
    const iso = `${yyyy}-${mon}-${dd}T${hh}:${mm}:${ss}${tzNorm}`;
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? ms : null;
  } catch (_) {
    return null;
  }
}

function cleanupRecentSessions(recentSessions, nowMs, windowMs) {
  const out = {};
  if (!recentSessions || typeof recentSessions !== "object") return out;

  for (const [key, lastMs] of Object.entries(recentSessions)) {
    if (!Number.isFinite(lastMs)) continue;
    if ((nowMs - lastMs) <= windowMs) {
      out[key] = lastMs;
    }
  }
  return out;
}

function normalizeSessionKeyPart(v){
  if (v == null) return "-";
  const s = String(v).trim();
  return s || "-";
}

function normalizeRefererForSessionKey(v){
  const s = normalizeSessionKeyPart(v);
  if (s === "-") return "-";

  try {
    const u = new URL(s);
    return `${u.origin}${u.pathname}`;
  } catch (_) {
    return s.split("?")[0].split("#")[0] || "-";
  }
}

function countSessionStartsFromAccessChunk(text, previousRecentSessions = {}, sessionWindowSec = 30){
  if (!text) {
    return {
      count: 0,
      recentSessions: cleanupRecentSessions(previousRecentSessions, Date.now(), Math.max(1, Number(sessionWindowSec || 30)) * 1000)
    };
  }

  const windowMs = Math.max(1, Number(sessionWindowSec || 30)) * 1000;
  const recentSessions = { ...(previousRecentSessions || {}) };
  const lines = String(text || "").split(/\r?\n/);

  let count = 0;
  let latestSeenMs = 0;

  for (const line of lines) {
    if (!line || !line.trim()) continue;
    if (!line.includes('"GET /asuradio')) continue;

    const m = line.match(
      /^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"([^"]*)"\s+(\d{3})\s+\S+\s+"([^"]*)"\s+"([^"]*)"/
    );
    if (!m) continue;

    const ip = normalizeSessionKeyPart(m[1]);
    const rawTime = m[2] || "";
    const request = m[3] || "";
    const status = Number(m[4] || 0);
    const referer = normalizeRefererForSessionKey(m[5]);
    const userAgent = normalizeSessionKeyPart(m[6]);

    if (!request.startsWith("GET /asuradio")) continue;
    if (status !== 200 && status !== 206) continue;

    const tsMs = parseNginxAccessTimeToMs(rawTime);
    if (!Number.isFinite(tsMs)) continue;

    if (tsMs > latestSeenMs) latestSeenMs = tsMs;

    const sessionKey = `${ip}|${userAgent}|${referer}`;
    const prevMs = recentSessions[sessionKey];

    if (!Number.isFinite(prevMs) || (tsMs - prevMs) > windowMs) {
      count += 1;
    }

    recentSessions[sessionKey] = tsMs;
  }

  const pruneBaseMs = latestSeenMs || Date.now();

  return {
    count,
    recentSessions: cleanupRecentSessions(recentSessions, pruneBaseMs, windowMs)
  };
}

function syncAnalyticsFromAccessLog(userDataDir, cfg){
  const a = ensureAnalyticsInitialized(cfg);
  const logPath = getNginxAccessLogPath(userDataDir);

  try{
    if (!fs.existsSync(logPath)){
      a.nginxAccess.lastScanAt = new Date().toISOString();
      return { added: 0, total: a.totalListeningSessions, logMissing: true };
    }

    const stat = fs.statSync(logPath);
    const currentFileId = getAccessLogFileId(stat);

    let offset = Number(a.nginxAccess.offset || 0);

const needsInitialBaseline =
  !a.nginxAccess.fileId &&
  Number(a.nginxAccess.offset || 0) === 0 &&
  stat.size > 0;

if (needsInitialBaseline) {
  a.nginxAccess.offset = stat.size;
  a.nginxAccess.fileId = currentFileId;
  a.nginxAccess.recentSessions = {};
  a.nginxAccess.lastScanAt = new Date().toISOString();

  return {
    added: 0,
    total: Number(a.totalListeningSessions || 0),
    baselineOnly: true
  };
}

// truncate 対策
if (offset > stat.size){
  offset = 0;
  a.nginxAccess.recentSessions = {};
}

    let added = 0;

    if (stat.size > offset){
      const len = stat.size - offset;
      const fd = fs.openSync(logPath, "r");
      try {
        const buf = Buffer.alloc(len);
        fs.readSync(fd, buf, 0, len, offset);
        const chunk = buf.toString("utf8");

        const result = countSessionStartsFromAccessChunk(
          chunk,
          a.nginxAccess.recentSessions || {},
          30
        );

        added = Number(result.count || 0);
        a.nginxAccess.recentSessions = result.recentSessions || {};
      } finally {
        fs.closeSync(fd);
      }
    } else {
      a.nginxAccess.recentSessions = cleanupRecentSessions(
        a.nginxAccess.recentSessions || {},
        Date.now(),
        30000
      );
    }

    a.totalListeningSessions = Number(a.totalListeningSessions || 0) + added;
    a.nginxAccess.offset = stat.size;
    a.nginxAccess.fileId = currentFileId;
    a.nginxAccess.lastScanAt = new Date().toISOString();

    return {
      added,
      total: a.totalListeningSessions,
      logMissing: false
    };
  } catch (e){
    a.nginxAccess.lastScanAt = new Date().toISOString();
    return {
      added: 0,
      total: Number(a.totalListeningSessions || 0),
      error: String(e && e.message || e)
    };
  }
}

function calcMarketPriceJPY(adoptionCount){
  const n = Number(adoptionCount || 0) || 0;
  if (n >= 280) return 30000;
  if (n >= 240) return 27000;
  if (n >= 200) return 23000;
  if (n >= 150) return 19000;
  if (n >= 100) return 15000;
  if (n >= 50)  return 11000;
  return 7000;
}

function shouldBlockPublic(cfg){
  const publicEnabled = !!cfg?.network?.publicAccess?.enabled;
  if (!publicEnabled) return false;

  if (!cfg.billing?.trial?.startedAt || !cfg.billing?.trial?.endsAt){
    ensureTrialInitialized(cfg);
  }
  if (isTrialActive(cfg.billing)) return false;

  // trial終了後：active 以外はブロック
  return (cfg.billing?.status !== "active");
}

function generateDeviceId(){
  const rnd = Math.random().toString(16).slice(2);
  const t = Date.now().toString(16);
  return "dev_" + rnd + t;
}

function ensureDeviceInitialized(cfg){
  if (!cfg || typeof cfg !== "object") return false;
  if (!cfg.device || typeof cfg.device !== "object") cfg.device = {};
  if (!cfg.device.deviceId) {
    cfg.device.deviceId = generateDeviceId();
    return true;
  }
  return false;
}

function generateStationIdentityId(){
  const rnd = Math.random().toString(16).slice(2);
  const t = Date.now().toString(16);
  return "sta_" + rnd + t;
}

function ensureStationIdentityInitialized(cfg){
  if (!cfg || typeof cfg !== "object") return false;
  if (!cfg.station || typeof cfg.station !== "object") cfg.station = {};
  if (!cfg.station.identity || typeof cfg.station.identity !== "object") {
    cfg.station.identity = {};
  }

  let changed = false;

  if (!cfg.station.identity.stationId) {
    cfg.station.identity.stationId = generateStationIdentityId();
    changed = true;
  }
  if (typeof cfg.station.identity.hostname !== "string") {
    cfg.station.identity.hostname = "";
    changed = true;
  }
  if (typeof cfg.station.identity.tunnelId !== "string") {
    cfg.station.identity.tunnelId = "";
    changed = true;
  }

  return changed;
}

function readTunnelIdFromRuntimeConfig(userDataDir){
  try {
    const p = path.join(userDataDir, "runtime", "tunnel", "config.yml");
    if (!fs.existsSync(p)) return "";

    const txt = fs.readFileSync(p, "utf-8");
    const m = txt.match(/^\s*tunnel:\s*([^\r\n#]+)\s*$/m);
    if (!m) return "";

    return String(m[1] || "").trim();
  } catch (_) {
    return "";
  }
}

function makeHostnameLabelFromStationName(name){
  const s = String(name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-");

  return s || "station";
}

function buildArcHostnameFromStationName(name){
return `${makeHostnameLabelFromStationName(name)}.asuradiocontrol.live`;
}

function syncTunnelHostnameToRuntimeConfig(userDataDir, hostname){
  try {
    const nextHost = String(hostname || "").trim();
    if (!nextHost) return false;

    const p = path.join(userDataDir, "runtime", "tunnel", "config.yml");
    if (!fs.existsSync(p)) return false;

    const before = fs.readFileSync(p, "utf-8");
    const after = before.replace(
      /^(\s*-\s*hostname:\s*)([^\r\n#]+)(\s*)$/m,
      `$1${nextHost}$3`
    );

    if (after === before) return false;

    fs.writeFileSync(p, after, "utf-8");
    return true;
  } catch (_) {
    return false;
  }
}

async function renderConfigsIfNeeded(runtimeDir, appConfig) {
const iceConf = path.join(runtimeDir, "icecast", "icecast.xml");
  const ngxConf = path.join(runtimeDir, "nginx", "nginx.conf");

  const listenTpl = resPath("templates", "nginx", "html", "listen.html");
  const listenOut = path.join(runtimeDir, "nginx", "html", "listen.html");
  const { loadPublicConfig } = require("./config");
  const userDataDir = app.getPath("userData");
  const pubRes = loadPublicConfig(userDataDir);
  const publicCfg = (pubRes && pubRes.ok) ? pubRes.config : { public: { stationName: "" } };
  const resolvedStationName = publicCfg?.public?.stationName || appConfig?.station?.name || "AsuRadio";

  if (!fs.existsSync(iceConf) || process.env.FORCE_REGEN === "1") {
    // 笘・蛻晏屓縺縺醍函謌・竊・莉･蠕悟崋螳夲ｼ・eytar・・
    const srcPass = await getOrCreateSecret("icecast_source_password");
    const relayPass = await getOrCreateSecret("icecast_relay_password");
    const adminPass = await getOrCreateSecret("icecast_admin_password");

    writeFromTemplate(
      resPath("templates", "icecast", "icecast.xml"),
      iceConf,
      {
DATA_DIR: toNginxPath(runtimeDir),
        ICECAST_PORT: 8000,
        HOSTNAME: "127.0.0.1",
        SOURCE_USER: "source",
        SOURCE_PASSWORD: srcPass,   // 笘・
        RELAY_PASSWORD: relayPass,  // 笘・
        ADMIN_USER: "admin",
        ADMIN_PASSWORD: adminPass,  // 笘・
      }
    );
  }

    if (!fs.existsSync(ngxConf) || process.env.FORCE_REGEN === "1") {
    // marketPriceJPY を adoptionCount から更新（Phase表）
    try {
      const b = appConfig.billing || (appConfig.billing = {});
      b.marketPriceJPY = calcMarketPriceJPY(b.adoptionCount);
    } catch (_) {}

      writeFromTemplate(
      resPath("templates", "nginx", "nginx.conf"),
      ngxConf,
      {
        publicGateEnabled: shouldBlockPublic(appConfig),
        DATA_DIR: toNginxPath(runtimeDir),
        ICECAST_PORT: 8000,
        NGINX_HTTP_PORT: 8080,
        NGINX_HTTPS_PORT: 8443,
                SSL_CERT: toNginxPath(path.join(runtimeDir, "ssl", "dev.crt")),
        SSL_KEY:  toNginxPath(path.join(runtimeDir, "ssl", "dev.key")),
        NGINX_HTML_DIR: toNginxPath(path.join(runtimeDir, "nginx", "html")),
      }
    );
  }

  writeFromTemplate(
    listenTpl,
    listenOut,
    {
stationName: resolvedStationName,
    }
  );

  return { iceConf, ngxConf };
}

function startIcecast(runtimeDir, iceConf) {
  if (isProcessAlive(icecastProc)) return;
  if (icecastProc) icecastProc = null;

 const bin = path.join(runtimeDir, "icecast", process.platform === "win32" ? "icecast.exe" : "icecast");

appendBootLog("boot: spawn icecast " + bin);

try {

  icecastProc = spawn(bin, ["-c", iceConf], {
    cwd: path.join(runtimeDir, "icecast"),
    stdio: ["ignore", "pipe", "pipe"],
    detached: false,
  });

} catch (e) {
  appendBootLog("boot: spawn icecast failed " + String(e));
  console.error("spawn icecast failed", e);
  return;
}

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

  // 笘・縺薙％縺碁㍾隕・ｼ壼ｿ・★繝・ぅ繝ｬ繧ｯ繝医Μ繧剃ｽ懊ｋ
  ensureDir(prefix);
  ensureDir(errLogDir);

  // 笘・mime.types 繧貞ｿ・★繧ｳ繝斐・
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
    nginxProc = null; // 笘・､夜Κkill/逡ｰ蟶ｸ邨ゆｺ・ｾ後↓蠕ｩ譌ｧ縺ｧ縺阪ｋ繧医≧縺ｫ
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

ipcMain.handle("asu:copy-text", async (_e, t) => {
  try {
    const { clipboard } = require("electron");
    clipboard.writeText(String(t ?? ""));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e) };
  }
});

ipcMain.handle("asu:get-station-identity", async () => {
  try {
    const userDataDir = app.getPath("userData");
    const cfgRes = loadConfig(userDataDir);
    const cfg = (cfgRes && cfgRes.config) ? cfgRes.config : {};

    ensureStationIdentityInitialized(cfg);

    return {
      ok: true,
      identity: {
        stationId: String(cfg?.station?.identity?.stationId || "").trim(),
        hostname: String(cfg?.station?.identity?.hostname || "").trim(),
        tunnelId: String(cfg?.station?.identity?.tunnelId || "").trim()
      }
    };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
});

ipcMain.handle("asu:get-lan-ip", async () => {
  try {
    const os = require("os");
    const nets = os.networkInterfaces();
    const pick = [];
    for (const name of Object.keys(nets)) {
      for (const net of (nets[name] || [])) {
        if (!net || net.family !== "IPv4" || net.internal) continue;
        const ip = String(net.address || "");
        if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(ip)) pick.push(ip);
      }
    }
    return pick[0] || "";
  } catch (_) {
    return "";
  }
});

ipcMain.handle("asu:open-external", async (_evt, url) => {
  const u = String(url || "");
  console.log("[main] open-external request:", u);

  try {
    const { shell } = require("electron");
    if (!u) return false;

    const r = await shell.openExternal(u);
    console.log("[main] open-external done. return=", r);
    return true;
  } catch (e) {
    console.error("[main] open-external error:", e);
    return false;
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

ipcMain.handle("asu:input-box", async (_evt, args) => {
  const { dialog } = require("electron");

  const result = await dialog.showMessageBox({
    type: "question",
    buttons: ["OK"],
    title: args?.title || "Input",
    message: args?.message || "",
    detail: args?.placeholder || "",
  });

  return { ok: true };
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

  // ===== status-json 縺九ｉ ON AIR / listeners 繧貞叙繧具ｼ・asuradio 縺ｯ蜿ｩ縺九↑縺・ｼ・====
  async function getIceStatsSafe() {
    try {
      const r = await httpGetText(`http://127.0.0.1:${icePort}/status-json.xsl`, 1000);
      if (r.status !== 200) return null;
      const t = String(r.text || "").trim();
      return JSON.parse(t);
    } catch (_) {
      return null;
    }
  }

  // ===== nginx /healthz 繧・HEAD 縺ｧ霆ｽ驥上メ繧ｧ繝・け・域磁邯壹・蠢・★髢峨§繧具ｼ・====
  async function headOkClose(url, timeoutMs = 900) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };

      try {
        const u = new URL(url);
        const mod = u.protocol === "https:" ? require("https") : require("http");

        const req = mod.request({
          protocol: u.protocol,
          hostname: u.hostname,
          port: u.port,
          path: u.pathname + u.search,
          method: "HEAD",
          agent: false,
          headers: { Connection: "close" },
          timeout: timeoutMs,
          rejectUnauthorized: false,
        }, (res) => {
          // 蠢ｵ縺ｮ縺溘ａ蜊ｳ繧ｯ繝ｭ繝ｼ繧ｺ譁ｹ蜷代∈
          try { res.resume(); } catch (_) {}
          try { res.destroy(); } catch (_) {}
          finish(res.statusCode === 200);
        });

        req.on("timeout", () => { try { req.destroy(); } catch (_) {} finish(false); });
        req.on("error", () => finish(false));
        req.end();
      } catch (_) {
        finish(false);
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
  out.icecast.live = false;
  out.icecast.listeners = 0;
} else {
  // /asuradio 縺ｯ蜿ｩ縺九↑縺・Ｔtatus-json.xsl 縺縺題ｦ九ｋ縲・
  let j = null;

  try {
    const http = require("http");

    const statusJson = await new Promise((resolve) => {
      const req = http.get(
        `http://127.0.0.1:${icePort}/status-json.xsl`,
        {
          timeout: 800,
          headers: { Connection: "close" },
          agent: false,
        },
        (res) => {
          let body = "";
          res.setEncoding("utf8");
          res.on("data", (c) => (body += c));
          res.on("end", () => resolve({ status: res.statusCode, text: body }));
        }
      );
      req.on("error", () => resolve(null));
      req.on("timeout", () => {
        try { req.destroy(); } catch (_) {}
        resolve(null);
      });
    });

    if (statusJson && statusJson.status === 200) {
      j = JSON.parse(statusJson.text);
    }
  } catch (_) {
    j = null;
  }

  const src = j?.icestats?.source ?? null;

  // source縺碁・蛻・蜊倅ｽ薙←縺｣縺｡縺ｧ繧ゅ悟ｭ伜惠縲阪＠縺ｦ繧後・ON AIR
  const hasSource = Array.isArray(src) ? src.length > 0 : !!src;

  out.icecast.live = !!hasSource;
  out.icecast.msg = hasSource ? "ON AIR" : "up (no source)";

  // listeners・・asuradio 繧貞━蜈医＠縺ｦ諡ｾ縺・ら┌縺代ｌ縺ｰ 0・・
  let listeners = 0;
  try {
    const pick = Array.isArray(src)
      ? (src.find(s =>
          s && (
            String(s.listenurl || "").includes("/asuradio") ||
            String(s.mount || "").includes("/asuradio")
          )
        ) || src[0])
      : src;

    if (pick && typeof pick.listeners === "number") listeners = pick.listeners;
    else if (typeof j?.icestats?.listeners === "number") listeners = j.icestats.listeners;
  } catch (_) {}

  out.icecast.listeners = listeners;
 }

  // ---- Nginx HTTP ----
  const httpUp = await isPortListening("127.0.0.1", httpPort);
  out.nginxHttp.ok = !!httpUp;
  if (!httpUp) {
    out.nginxHttp.msg = `down (port ${httpPort})`;
    out.nginxHttp.live = false;
  } else {
    const ok = await headOkClose(`http://127.0.0.1:${httpPort}/healthz`, 900);
    out.nginxHttp.live = !!ok;
    out.nginxHttp.msg = ok ? "200 /healthz" : "up (healthz failed)";
  }

  // ---- Nginx HTTPS ----
  const httpsUp = await isPortListening("127.0.0.1", httpsPort);
  out.nginxHttps.ok = !!httpsUp;
  if (!httpsUp) {
    out.nginxHttps.msg = `down (port ${httpsPort})`;
    out.nginxHttps.live = false;
  } else {
    const ok = await headOkClose(`https://127.0.0.1:${httpsPort}/healthz`, 900);
    out.nginxHttps.live = !!ok;
    out.nginxHttps.msg = ok ? "200 /healthz" : "up (healthz failed)";
  }
  // ---- Total Access (daily snapshot) ----
  try{
    // 譌･荳ｭ縺ｯ蠅怜・繧・pending 縺ｫ雋ｯ繧√ｋ縺縺托ｼ郁｡ｨ遉ｺ縺ｯ譌･谺｡遒ｺ螳壼､・・
    bumpPendingTotalAccess();

    const ta = readTotalAccessState();
out.totalAccess = {
  total: Number(ta.total || 0),
  dailyDate: String(ta.dailyDate || "")
};    

  }catch(_){
out.totalAccess = { total: 0, dailyDate: "" };    
  }
  return out;
});

async function createWindow() {
  appendBootLog("createWindow: enter");

  const win = new BrowserWindow({
    width: 880,
    height: 550,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
  });

  appendBootLog("createWindow: BrowserWindow created");
  globalThis.__MAIN_WIN__ = win;

  win.once("ready-to-show", () => {
    appendBootLog("createWindow: ready-to-show");
    try {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
      appendBootLog("createWindow: show+focus done");
    } catch (e) {
      appendBootLog("createWindow: ready-to-show error " + String(e));
    }
  });

  win.webContents.on("did-fail-load", (_e, code, desc, url) => {
    appendBootLog(`createWindow: did-fail-load code=${code} desc=${desc} url=${url}`);
    try {
      win.show();
      win.focus();
      appendBootLog("createWindow: forced show after did-fail-load");
    } catch (e) {
      appendBootLog("createWindow: forced show error " + String(e));
    }
  });

  win.webContents.on("render-process-gone", (_e, details) => {
    appendBootLog("createWindow: render-process-gone " + JSON.stringify(details));
  });

  win.webContents.on("console-message", (_e, level, message, line, sourceId) => {
    console.log(`[renderer] L${level} ${message} (${sourceId}:${line})`);
    appendBootLog(`[renderer] L${level} ${message} (${sourceId}:${line})`);
  });

  try {
    const target = path.join(__dirname, "ui_v2", "index.arcv2.html");
    appendBootLog("createWindow: loadFile target=" + target);
    await win.loadFile("ui_v2/index.arcv2.html");
    appendBootLog("createWindow: loadFile success");
  } catch (e) {
    appendBootLog("createWindow: loadFile failed " + String(e));
    try {
      win.show();
      win.focus();
      appendBootLog("createWindow: forced show after loadFile catch");
    } catch (err) {
      appendBootLog("createWindow: forced show catch error " + String(err));
    }
    throw e;
  }

  setTimeout(() => {
    try {
      if (!win.isDestroyed() && !win.isVisible()) {
        appendBootLog("createWindow: fallback show");
        win.show();
        win.focus();
      }
    } catch (e) {
      appendBootLog("createWindow: fallback show error " + String(e));
    }
  }, 1500);
}

// -------- 襍ｷ蜍輔ヵ繝ｭ繝ｼ --------
app.whenReady().then(async() => {
  appendBootLog("whenReady: enter");
  if (!acquireLockOrExit()) return;
  // Total Access: 襍ｷ蜍墓凾繧ｭ繝｣繝・メ繧｢繝・・ + 00:00譖ｴ譁ｰ繧ｹ繧ｱ繧ｸ繝･繝ｼ繝ｫ
  try{
    const st = readTotalAccessState();
    const today = ymdLocal(new Date());
    if (st.dailyDate !== today){
      // 莉頑律縺ｮ遒ｺ螳壼､縺檎┌縺代ｌ縺ｰ襍ｷ蜍墓凾縺ｫ霑ｽ縺・▽縺・
      finalizeDailyTotalAccess();
    }
  }catch(_){}

  scheduleDailyTotalAccessUpdate();
appendBootLog("boot: before get userData");
const userDataDir = app.getPath("userData");
const cfgRes = loadConfig(userDataDir);

if (!cfgRes.ok) {
  console.error(cfgRes.error);
  releaseLock();
  app.quit();
  return;
}

const appConfig = cfgRes.config;
ensureTrialInitialized(appConfig);
ensureAnalyticsInitialized(appConfig);

const stationIdentityChanged = ensureStationIdentityInitialized(appConfig);
const runtimeTunnelId = readTunnelIdFromRuntimeConfig(userDataDir);
if (runtimeTunnelId && appConfig?.station?.identity?.tunnelId !== runtimeTunnelId) {
  appConfig.station.identity.tunnelId = runtimeTunnelId;
}
const deviceChanged = ensureDeviceInitialized(appConfig);
if (
  stationIdentityChanged ||
  deviceChanged ||
  (runtimeTunnelId && appConfig?.station?.identity?.tunnelId === runtimeTunnelId)
) {
  try { saveConfig(userDataDir, appConfig); } catch (_) {}
}

console.log("Loaded config:", appConfig);
CURRENT_CONFIG = appConfig;
appendBootLog("boot: config loaded");

  const runtimeDir = getRuntimeDir();
  appendBootLog("boot: before copyBundledBinariesIfNeeded");

try {
  const nginxBin = path.join(runtimeDir, "nginx", "nginx.exe");
  const nginxPrefix = path.join(runtimeDir, "nginx");
  if (fs.existsSync(nginxBin)) {
    const { spawnSync } = require("child_process");
    spawnSync(nginxBin, ["-p", nginxPrefix, "-s", "quit"], { stdio: "ignore" });
  }
} catch (_) {}

copyBundledBinariesIfNeeded(runtimeDir);
appendBootLog("boot: before renderConfigsIfNeeded");
const { iceConf, ngxConf } = await renderConfigsIfNeeded(runtimeDir, appConfig);
syncTunnelHostnameToRuntimeConfig(userDataDir, appConfig?.station?.identity?.hostname);
appendBootLog("boot: renderConfigsIfNeeded done");
appendBootLog("boot: STEP A");

  try {
    ensureNginxHttps(ngxConf, runtimeDir, appConfig);
  } catch (e) {
    console.error("[nginx] ensure https failed", String(e));
  }

// 襍ｷ蜍包ｼ域怙蟆乗ｧ区・・俄ｻ莠碁㍾襍ｷ蜍暮亟豁｢縺､縺・
const icePort =
  (appConfig && appConfig.ports && appConfig.ports.preferred && appConfig.ports.preferred.icecast) || 8000;
const httpPort =
  (appConfig && appConfig.ports && appConfig.ports.preferred && appConfig.ports.preferred.nginxHttp) || 8080;
const httpsPort =
  (appConfig && appConfig.ports && appConfig.ports.preferred && appConfig.ports.preferred.nginxHttps) || 8443;

appendBootLog("boot: STEP B");
const iceUp = await isPortListening("127.0.0.1", icePort);
const httpUp = await isPortListening("127.0.0.1", httpPort);
const httpsUp = await isPortListening("127.0.0.1", httpsPort);

if (!iceUp) {
  console.log("[boot] icecast not listening -> start");
  appendBootLog("boot: STEP C");
startIcecast(runtimeDir, iceConf);
} else {
  console.log("[boot] icecast already listening -> skip");
}

if (!httpUp || !httpsUp) {
  console.log("[boot] nginx not listening -> start", { httpUp, httpsUp });
  appendBootLog("boot: STEP D");
startNginx(runtimeDir, ngxConf);
} else {
  console.log("[boot] nginx already listening -> skip");
}

// ---- boot wait (healthz): nginx https /healthz 縺・200 縺ｫ縺ｪ繧九∪縺ｧ蠕・▽ ----
try {
  appendBootLog("boot: STEP E");
await waitHttpOk(`https://127.0.0.1:${httpsPort}/healthz`, 80, 250, 1200); // 譛螟ｧ20遘・
  console.log("[boot] healthz ok");
} catch (e) {
  console.error("[boot] healthz not ok", String(e));
}

startWatchdog(runtimeDir, iceConf, ngxConf);

// Tunnel縺ｯ譛蠕・
try { tunnelManager.start(); } catch (e) { console.log("[tunnel] start error", String(e)); }

appendBootLog("boot: STEP F");
appendBootLog("boot: before createWindow");
await createWindow();
appendBootLog("boot: after createWindow");
});

// 邨ゆｺ・凾縺ｫ豁｢繧√ｋ
app.on("before-quit", () => {
  if (IS_PRIMARY_INSTANCE) stopAll();
  releaseLock();
});

app.on("window-all-closed", () => {
  if (IS_PRIMARY_INSTANCE) stopAll();
  releaseLock();
  app.quit();
});

// ===== Trial start (persist) =====
ipcMain.handle("asu:trial-start-if-needed", async (_ev, meta) => {
  try {
    const userDataDir = app.getPath("userData");
    appendBootLog("boot: before loadConfig");
const cfgRes = loadConfig(userDataDir);
    const cfg = (cfgRes && cfgRes.config) ? cfgRes.config : {};

    const b = cfg.billing || (cfg.billing = {});
    const t = b.trial || (b.trial = {});

    // already started
if (t.startedAt && t.endsAt) {
  return { ok: true, started: false, trialEndsAt: t.endsAt };
}

if (!hasRecentExternalAsuradioHit()) {
  return { ok: true, started: false, reason: "external_listener_not_confirmed" };
}

// start trial
t.startedAt = isoNow();
t.endsAt = addDaysISO(t.startedAt, 30);

    if (meta && meta.reason) {
      t.trigger = String(meta.reason);
    }

    saveConfig(userDataDir, cfg);

    return { ok: true, started: true, trialEndsAt: t.endsAt };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

// ===== Config IPC (PUBLIC: runtime/config.json) =====
ipcMain.handle("asu:get-billing-info", async () => {
  const userDataDir = app.getPath("userData");

  // 1) userData/config.json を読む（本命）
  let cfg = null;
try {
  const cfgRes = loadConfig(userDataDir);
  cfg = (cfgRes && cfgRes.config) ? cfgRes.config : cfgRes;
} catch (e) {
  console.log("[billing] loadConfig failed:", String(e));
  cfg = null;
}

const billing = (cfg && cfg.billing) ? cfg.billing : {};

const out = {
  ok: true,
  stationId: billing.stationId || null,
  billing,
  updated: false,
  reason: null,
};

  try {
    // 2) stationId 必須
    const stationId = cfg?.billing?.stationId;
    if (!stationId) {
      out.reason = "missing billing.stationId";
      return out;
    }

    // 3) Worker に問い合わせ
    const base = (cfg?.billing?.endpointBase || "https://arc-billing-worker.arc-billing.workers.dev").replace(/\/+$/, "");
    const url = `${base}/api/status?stationId=${encodeURIComponent(stationId)}`;

    const r = await fetch(url, { method: "GET" });
    const j = await r.json().catch(() => null);

    if (!r.ok || !j?.ok) {
      out.reason = j?.error || `status ${r.status}`;
      return out;
    }

    const remoteStatus = String(j.status || "trial");
    const remoteUpdatedAt = j.updatedAt || null;

    // 4) active なら userData/config.json を更新して保存（TRIAL停止の本命）
       if (remoteStatus === "active") {
      cfg.billing = cfg.billing || {};
      cfg.billing.status = "active";
      cfg.billing.plan = String(j.plan || cfg.billing.plan || "pro");
      if (Number.isFinite(Number(j.priceLockedJPY))) {
        cfg.billing.priceLockedJPY = Number(j.priceLockedJPY);
      }
      cfg.billing.activatedAt = cfg.billing.activatedAt || new Date().toISOString();
      cfg.billing.lastStatusSyncAt = new Date().toISOString();
      cfg.billing.remoteUpdatedAt = remoteUpdatedAt;

      try {
        saveConfig(userDataDir, cfg);
        out.updated = true;
      } catch (e) {
        console.log("[billing] saveConfig failed:", String(e));
        out.reason = "save failed";
        return out;
      }
    } else {
      cfg.billing = cfg.billing || {};
      if (j.plan) cfg.billing.plan = String(j.plan);
      if (Number.isFinite(Number(j.priceLockedJPY))) {
        cfg.billing.priceLockedJPY = Number(j.priceLockedJPY);
      }
      cfg.billing.lastStatusSyncAt = new Date().toISOString();
      cfg.billing.remoteUpdatedAt = remoteUpdatedAt;
      try { saveConfig(userDataDir, cfg); } catch (_) {}
    }

    out.billing = cfg.billing;
    out.reason = "synced";
    return out;

  } catch (e) {
    console.log("[billing] sync failed:", String(e));
    out.reason = String(e?.message || e);
    return out;
  }
});

ipcMain.handle("asu:get-transfer-context", async () => {
  try {
    const userDataDir = app.getPath("userData");
    const cfgRes = loadConfig(userDataDir);
    const cfg = (cfgRes && cfgRes.config) ? cfgRes.config : {};

    const stationId = String(cfg?.billing?.stationId || "").trim();
    const deviceId = String(cfg?.device?.deviceId || "").trim();

    return {
      ok: true,
      stationId: stationId || null,
      deviceId: deviceId || null,
    };
  } catch (e) {
    return {
      ok: false,
      error: String(e?.message || e),
      stationId: null,
      deviceId: null,
    };
  }
});

ipcMain.handle("asu:create-migration-key", async () => {
  try {
    const userDataDir = app.getPath("userData");
    const cfgRes = loadConfig(userDataDir);
    const cfg = (cfgRes && cfgRes.config) ? cfgRes.config : {};

    const stationId = String(cfg?.billing?.stationId || "").trim();
    const deviceId = String(cfg?.device?.deviceId || "").trim();
    const base = String(
      cfg?.billing?.endpointBase || "https://arc-billing-worker.arc-billing.workers.dev"
    ).replace(/\/+$/, "");

    if (!stationId) {
      return { ok: false, error: "missing billing.stationId" };
    }
    if (!deviceId) {
      return { ok: false, error: "missing device.deviceId" };
    }

    const url = `${base}/api/migration/create`;

    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        stationId,
        deviceId
      })
    });

    const j = await r.json().catch(() => null);

    if (!r.ok || !j?.ok) {
      return {
        ok: false,
        error: (j && j.error) ? j.error : `migration create failed: status ${r.status}`
      };
    }

    return {
      ok: true,
      key: j.key || null,
      expiresAt: j.expiresAt || null
    };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
});

ipcMain.handle("asu:claim-migration", async (_evt, args = {}) => {
  try {
    const userDataDir = app.getPath("userData");
    const cfgRes = loadConfig(userDataDir);
    const cfg = (cfgRes && cfgRes.config) ? cfgRes.config : {};

    const stationId = String(args.stationId || cfg?.billing?.stationId || "").trim();
    const migrationKey = String(args.migrationKey || "").trim();
    const newDeviceId = String(cfg?.device?.deviceId || "").trim();
    const base = String(
      cfg?.billing?.endpointBase || "https://arc-billing-worker.arc-billing.workers.dev"
    ).replace(/\/+$/, "");

    if (!stationId) return { ok: false, error: "missing stationId" };
    if (!migrationKey) return { ok: false, error: "missing migrationKey" };
    if (!newDeviceId) return { ok: false, error: "missing device.deviceId" };

    const url = `${base}/api/migration/claim`;

    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        stationId,
        migrationKey,
        newDeviceId
      })
    });

    const j = await r.json().catch(() => null);

    if (!r.ok || !j?.ok) {
      return {
        ok: false,
        error: (j && j.error) ? j.error : `migration claim failed: status ${r.status}`
      };
    }

        const billing = j.billing || {};

    cfg.billing = cfg.billing || {};
    cfg.billing.stationId = stationId;
    if (billing.status) cfg.billing.status = billing.status;
    if (billing.plan) cfg.billing.plan = String(billing.plan);
    if (Number.isFinite(Number(billing.priceLockedJPY))) {
      cfg.billing.priceLockedJPY = Number(billing.priceLockedJPY);
    }
    if (billing.activatedAt) cfg.billing.activatedAt = billing.activatedAt;

    try { saveConfig(userDataDir, cfg); } catch (_) {}

    return {
      ok: true,
      stationId,
      billing: cfg.billing
    };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
});

ipcMain.handle("asu:backup-station", async () => {
  try {
    const os = require("os");
    const userDataDir = app.getPath("userData");
    const cfgRes = loadConfig(userDataDir);
    const cfg = (cfgRes && cfgRes.config) ? cfgRes.config : {};

    ensureStationIdentityInitialized(cfg);

    const stationName =
      String(cfg?.station?.name || cfg?.public?.stationName || "").trim() || "station";

    const stationId =
      String(cfg?.billing?.stationId || cfg?.station?.identity?.stationId || "").trim();

    if (!stationId) {
      return { ok: false, error: "missing stationId" };
    }

    const safeName = stationName
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
      .replace(/\s+/g, "_")
      .slice(0, 60) || "station";

    const now = new Date();
    const ts =
      `${now.getFullYear()}` +
      `${String(now.getMonth() + 1).padStart(2, "0")}` +
      `${String(now.getDate()).padStart(2, "0")}` + "-" +
      `${String(now.getHours()).padStart(2, "0")}` +
      `${String(now.getMinutes()).padStart(2, "0")}` +
      `${String(now.getSeconds()).padStart(2, "0")}`;

    const desktopDir = path.join(os.homedir(), "Desktop");
    const fileName = `ARC_BACKUP_${safeName}_${ts}.json`;
    const outPath = path.join(desktopDir, fileName);

    const backup = {
      arcBackupVersion: 1,
      createdAt: new Date().toISOString(),
      app: {
        name: "asu-radio-control"
      },
      station: {
        name: String(cfg?.station?.name || "").trim(),
        identity: {
          stationId: String(cfg?.station?.identity?.stationId || "").trim(),
          hostname: String(cfg?.station?.identity?.hostname || "").trim(),
          tunnelId: String(cfg?.station?.identity?.tunnelId || "").trim()
        }
      },
      billing: {
        stationId: String(cfg?.billing?.stationId || "").trim(),
        status: String(cfg?.billing?.status || "").trim(),
        plan: String(cfg?.billing?.plan || "").trim(),
        priceLockedJPY: Number(cfg?.billing?.priceLockedJPY || 0),
        activatedAt: cfg?.billing?.activatedAt || null,
        remoteUpdatedAt: cfg?.billing?.remoteUpdatedAt || null
      },
      public: {
        baseUrl: String(cfg?.public?.baseUrl || "").trim(),
        stationName: String(cfg?.public?.stationName || "").trim(),
        slug: String(cfg?.public?.slug || "").trim()
      },
      stream: {
  mount: String(cfg?.stream?.mount || "/asuradio").trim()
},
instructions: {
  title: "ARC Station Backup File",
  summary: "This file is used to restore your ARC station on a new PC.",
  steps: [
    "1. Install ARC on the new PC.",
    "2. Open ARC.",
    "3. Click RESTORE STATION.",
    "4. Select this backup JSON file.",
    "5. ARC will restore your station settings."
  ],
  transferOption: [
    "If your old PC is still working, you can also use TRANSFER STATION for an easier move.",
    "TRANSFER STATION is recommended when the old PC is available.",
    "BACKUP RESTORE is recommended when the old PC is broken or unavailable."
  ],
  warning: [
    "Keep this file in a safe place.",
    "Do not edit this file manually unless instructed."
  ]
},
meta: {
  exportedFrom: "desktop-app",
  purpose: "station-restore"
}
    };

    fs.writeFileSync(outPath, JSON.stringify(backup, null, 2), "utf-8");
require("electron").shell.showItemInFolder(outPath);

return {
      ok: true,
      path: outPath,
      fileName,
      stationId
    };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
});

ipcMain.handle("asu:restore-station-from-backup", async () => {
  try {
    const { dialog } = require("electron");
    const { savePublicConfig } = require("./config");
    const os = require("os");

    const userDataDir = app.getPath("userData");

    const picked = await dialog.showOpenDialog({
      title: "Restore Station from Backup File",
      defaultPath: path.join(os.homedir(), "Desktop"),
      properties: ["openFile"],
      filters: [
        { name: "ARC Backup JSON", extensions: ["json"] }
      ]
    });

    if (picked.canceled || !picked.filePaths || !picked.filePaths[0]) {
      return { ok: false, error: "restore canceled" };
    }

    const backupPath = picked.filePaths[0];
    const raw = fs.readFileSync(backupPath, "utf8");
    const backup = JSON.parse(raw);

    if (!backup || Number(backup.arcBackupVersion || 0) < 1) {
      return { ok: false, error: "invalid backup file" };
    }

    const cfgRes = loadConfig(userDataDir);
    const current = (cfgRes && cfgRes.config && typeof cfgRes.config === "object")
      ? cfgRes.config
      : {};

    const merged = {
      ...current,
      station: {
        ...(current.station || {}),
        ...(backup.station || {}),
        identity: {
          ...((current.station && current.station.identity) || {}),
          ...((backup.station && backup.station.identity) || {})
        }
      },
      billing: {
        ...(current.billing || {}),
        ...(backup.billing || {})
      },
      public: {
        ...(current.public || {}),
        ...(backup.public || {})
      },
      stream: {
        ...(current.stream || {}),
        ...(backup.stream || {})
      }
    };

    ensureStationIdentityInitialized(merged);

saveConfig(userDataDir, merged);
savePublicConfig(userDataDir, merged);

CURRENT_CONFIG = merged;

const runtimeDir = getRuntimeDir();
const { iceConf, ngxConf } = await renderConfigsIfNeeded(runtimeDir, merged);

try {
  ensureNginxHttps(ngxConf, runtimeDir, merged);
} catch (_) {}

try { stopAll(); } catch (_) {}

startIcecast(runtimeDir, iceConf);
startNginx(runtimeDir, ngxConf);

const httpsPort =
  (merged && merged.ports && merged.ports.preferred && merged.ports.preferred.nginxHttps) || 8443;

try {
  await waitHttpOk(`https://127.0.0.1:${httpsPort}/healthz`, 40, 250, 1200);
} catch (_) {}

try { await restartTunnelBestEffort(); } catch (_) {}

return {

      ok: true,
      path: backupPath,
      stationId: String(merged?.billing?.stationId || merged?.station?.identity?.stationId || "").trim(),
      stationName: String(merged?.station?.name || merged?.public?.stationName || "").trim()
    };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
});

// ===== Stripe Checkout URL (ARC -> Worker) =====
ipcMain.handle("asu:get-checkout-url", async () => {
  const userDataDir = app.getPath("userData");
  const cfgRes = loadConfig(userDataDir);
  const cfg = (cfgRes && cfgRes.config) ? cfgRes.config : {};
  const b = cfg.billing || (cfg.billing = {});

  // 局ID（URL不変原則の根幹）
  const stationId = String(b.stationId || "").trim();
  if (!stationId) {
    throw new Error("missing billing.stationId in userData config.json");
  }

  // dev はローカル worker、後で本番URLに切替
  const endpoint =
  process.env.ARC_BILLING_URL ||
  "https://arc-billing-worker.arc-billing.workers.dev/api/checkout";

  // Node fetch（Node 18+ならグローバル。念のため）
  const _fetch = global.fetch || (await import("node-fetch")).default;

  const res = await _fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ stationId }),
  });

  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (_) {}

  if (!res.ok || !data || !data.url) {
    throw new Error(`checkout failed: ${res.status} ${text}`);
  }

  // キャッシュ（表示・復旧用）
  b.stripe = b.stripe || {};
  b.stripe.lastEventAt = new Date().toISOString();
  try { saveConfig(userDataDir, cfg); } catch (_) {}

  return { url: data.url };
});

ipcMain.handle("asu:get-billing-status", async (_evt, args={}) => {
  try{
    const stationId = args.stationId || CURRENT_CONFIG?.billing?.stationId;
    if(!stationId) return { ok:false, error:"stationId missing" };

    const base = (CURRENT_CONFIG?.billing?.endpointBase || "https://arc-billing-worker.arc-billing.workers.dev").replace(/\/+$/,"");
    const url = `${base}/api/status?stationId=${encodeURIComponent(stationId)}`;

    const r = await fetch(url, { method:"GET" });
    const j = await r.json().catch(()=>null);
    if(!r.ok || !j?.ok) return { ok:false, error: j?.error || `status ${r.status}` };

    return { ok:true, status:j.status, updatedAt:j.updatedAt || null };
  }catch(e){
    return { ok:false, error:String(e?.message||e) };
  }
});

ipcMain.handle("asu:get-analytics-summary", async () => {
  try{
    const userDataDir = app.getPath("userData");
    const cfg = loadConfig(userDataDir).config;

    ensureAnalyticsInitialized(cfg);

    const r = syncAnalyticsFromAccessLog(userDataDir, cfg);

    try { saveConfig(userDataDir, cfg); } catch (_) {}

    return {
      ok: true,
      analytics: {
        totalListeningSessions: Number(cfg.analytics?.totalListeningSessions || 0),
        lastAdded: Number(r?.added || 0),
        lastScanAt: cfg.analytics?.nginxAccess?.lastScanAt || ""
      }
    };

  }catch(e){
    return { ok:false, error:String(e) };
  }
});

// ===== Billing Sync (force update from Worker) =====
ipcMain.handle("asu:billing-sync-now", async () => {
  try{
    const userDataDir = app.getPath("userData");
    const cfgRes = loadConfig(userDataDir);
    const cfg = (cfgRes && cfgRes.config) ? cfgRes.config : cfgRes || {};
    const b = cfg.billing || (cfg.billing = {});

    const stationId = String(b.stationId || "").trim();
    if(!stationId) return { ok:false, error:"missing billing.stationId" };

    // Worker base（endpointBase があればそれ優先）
    const base = String(b.endpointBase || "https://arc-billing-worker.arc-billing.workers.dev").replace(/\/+$/,"");
    const url = `${base}/api/status?stationId=${encodeURIComponent(stationId)}`;

    const r = await fetch(url,{method:"GET"});
    const j = await r.json().catch(()=>null);
    if(!r.ok || !j?.ok) return { ok:false, error:j?.error || `status ${r.status}` };

    b.status = String(j.status || "trial");
    b.remoteUpdatedAt = j.updatedAt || null;
    b.lastStatusSyncAt = new Date().toISOString();
    if(b.status === "active"){
      b.activatedAt = b.activatedAt || new Date().toISOString();
    }

    saveConfig(userDataDir, cfg);
    return { ok:true, stationId, status:b.status };
  }catch(e){
    return { ok:false, error:String(e?.message||e) };
  }
});

ipcMain.handle("asu:get-config", async () => {
  try {
    const userDataDir = app.getPath("userData");
    const { loadPublicConfig } = require("./config");
    const r = loadPublicConfig(userDataDir);
    if (r && r.ok) return r.config;
    return { public: { stationName: "", slug: "", baseUrl: "" } };
  } catch (e) {
    return { public: { stationName: "", slug: "", baseUrl: "" } };
  }
});

ipcMain.handle("asu:get-butt-info", async () => {
  const userDataDir = app.getPath("userData");
  const cfgRes = loadConfig(userDataDir);
  const cfg = (cfgRes && cfgRes.config) ? cfgRes.config : {};

  const host = "127.0.0.1";
  const port = Number(cfg?.ports?.preferred?.icecast ?? 8000);
  const mount = String(cfg?.stream?.mount ?? "/asuradio");
  const user = "source";

  const iceConf = path.join(userDataDir, "runtime", "icecast", "icecast.xml");

  let pass = "";
  try {
    const xml = fs.readFileSync(iceConf, "utf8");
    const m =
      xml.match(/<source-password>([^<]+)<\/source-password>/i) ||
      xml.match(/<mount[^>]*>[\s\S]*?<password>([^<]+)<\/password>/i);
    if (m && m[1]) pass = String(m[1]).trim();
  } catch (_) {}

  if (!pass) {
    pass = await getOrCreateSecret("icecast_source_password");
  }

  return { host, port, mount, user, pass };
});

ipcMain.handle("asu:save-config", async (_ev, nextCfg) => {
  try {
    const userDataDir = app.getPath("userData");
    const { DEFAULT_PUBLIC_CONFIG, savePublicConfig } = require("./config");

    const cfgRes = loadConfig(userDataDir);
    const current =
      (cfgRes && cfgRes.config && typeof cfgRes.config === "object")
        ? cfgRes.config
        : {};

    const merged = {
      ...current,
      ...(nextCfg || {}),
      station: {
        ...(current.station || {}),
        ...((nextCfg && nextCfg.station) || {}),
      },
      public: {
        ...DEFAULT_PUBLIC_CONFIG.public,
        ...(current.public || {}),
        ...((nextCfg && nextCfg.public) || {}),
      },
    };

    if (typeof merged.station?.name !== "string") {
      merged.station = merged.station || {};
      merged.station.name = "";
    }

    if (!merged.public) merged.public = { stationName: "", slug: "", baseUrl: "" };
if (typeof merged.public.stationName !== "string") merged.public.stationName = "";
if (typeof merged.public.slug !== "string") merged.public.slug = "";
if (typeof merged.public.baseUrl !== "string") merged.public.baseUrl = "";

ensureStationIdentityInitialized(merged);

const hostnameSource =
  String(merged.public.stationName || merged.station?.name || "").trim();

if (hostnameSource) {
  merged.station.identity.hostname = buildArcHostnameFromStationName(hostnameSource);
  syncTunnelHostnameToRuntimeConfig(userDataDir, merged.station.identity.hostname);
}

saveConfig(userDataDir, merged);

    savePublicConfig(userDataDir, merged);

    CURRENT_CONFIG = merged;

    return { ok: true, config: merged };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

// --- BUTT latest Windows installer (setup.exe only) ---
ipcMain.handle("asu:get-butt-installer-url", async () => {

  // 繝輔か繝ｼ繝ｫ繝舌ャ繧ｯ・亥｣翫ｌ縺ｪ縺・◆繧√・蝗ｺ螳夲ｼ・
  const pinned = "https://danielnoethen.de/butt/release/1.46.0/butt-1.46.0-setup.exe";

  try {
    const https = require("https");

    const html = await new Promise((resolve, reject) => {
      const req = https.get("https://danielnoethen.de/butt/", (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (c) => body += c);
        res.on("end", () => resolve(body));
      });
      req.on("error", reject);
      req.setTimeout(7000, () => req.destroy(new Error("timeout")));
    });

    // setup.exe 繧呈歓蜃ｺ
    const m = html.match(/https:\/\/danielnoethen\.de\/butt\/release\/(\d+\.\d+\.\d+)\/butt-\1-setup\.exe/i);

    if (m && m[0]) {
      console.log("[main] BUTT latest installer:", m[0]);
      return m[0];
    }

    return pinned;

  } catch (e) {
    console.error("[main] get-butt-installer-url error:", e);
    return pinned;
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

    // 笘・㍾隕・ｼ咤UTT縺檎ｹ九′縺｣縺ｦ "source 縺悟ｭ伜惠縺吶ｋ" ・晄叛騾∽ｸｭ縺ｨ縺励※謇ｱ縺・ｼ・isteners=0縺ｧ繧０N AIR・・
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

      const confNorm = String(conf ?? "")
        .replace(/^\uFEFF/, "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n");
      fs.writeFileSync(ngxConfPath, confNorm, { encoding: "utf8" });
}

// ---- Tunnel IPC (safe append) ----
try {
  const { ipcMain, clipboard } = require("electron");

  // 譌｢縺ｫ逋ｻ骭ｲ貂医∩縺ｪ繧我ｺ碁㍾逋ｻ骭ｲ縺励↑縺・
  if (!ipcMain._asuTunnelRegistered) {
    ipcMain._asuTunnelRegistered = true;

    ipcMain.handle("asu:get-tunnel-state", async () => {
      // tunnel_manager 縺ｮ迥ｶ諷九ｒ蜚ｯ荳縺ｮ逵溷ｮ溘↓縺吶ｋ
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


