function el(id){ return document.getElementById(id); }
function setLamp(id, ok){
  const n = document.getElementById(id);
  if(!n) return;

  n.textContent = "●";
  n.style.color = ok ? "#35ff5a" : "#ff4040";
}

function setIndicatorLamps(state={}){
  if ("butt" in state)   setLamp("lampButt", !!state.butt);
  if ("ice" in state)    setLamp("lampIce", !!state.ice);
  if ("http" in state)   setLamp("lampHttp", !!state.http);
  if ("https" in state)  setLamp("lampHttps", !!state.https);
  if ("tunnel" in state) setLamp("lampTunnel", !!state.tunnel);
}

function setText(id, text){ const n=el(id); if(n) n.textContent=String(text??""); }
function setBadge(id, kind, text){
  const n=el(id); if(!n) return;
  n.textContent=text;
  n.className="badge "+kind;
}

function okOf(x){ return !!(x && x.ok); }
const BASE_PUBLIC = "https://asuradiocontrol.live";

async function updatePublicLinkPreview(){
  const box = document.getElementById("publicLinkPreview");
  if (!box) return;

const url = await getPublicListenUrl();

  if ("value" in box) box.value = url;
  else box.textContent = url;

}

// iPhone 1台 = 2接続 が安定している前提で「端末数」を推定する
function estimateDevicesFromConnections(connections){
  const n = Number(connections || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.ceil(n / 2);
}

function formatLocalTime(now = new Date()){
  const hh = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  return `${hh}:${mi}:${ss}`;
}

function renderLocalTime(){
  const node = document.getElementById("arcLocalTime");
  if (!node) return;
  node.textContent = formatLocalTime(new Date());
}

function startLocalTimeClock(){
  renderLocalTime();

  if (window.__asuLocalTimeTimer) return;
  window.__asuLocalTimeTimer = setInterval(() => {
    renderLocalTime();
  }, 1000);
}

async function refresh(){
  try{
    const urls = await window.asu.getUrls();
    updatePublicLinkPreview();
    console.log("[DBG nodeIntegration]", typeof require === "function");
    console.log("[DBG window.asu exists]", !!window.asu);
setText("urlHttp", urls.http);
    setText("urlHttps", urls.https);

    const st = await window.asu.getStatus();

    let tunnelState = {};
    try {
      tunnelState =
        (window.asu && typeof window.asu.getTunnelState === "function")
          ? await window.asu.getTunnelState()
          : {};
    } catch (_) {
      tunnelState = {};
    }

    setLamp("lampTunnel", !!(tunnelState && tunnelState.publicUrl));
//setLamp("lampTunnel", true);

    console.log('[DBG getStatus]', JSON.stringify(st));
    console.log('[DBG tunnelState]', JSON.stringify(tunnelState));

    // Total Listening Sessions (ARC analytics)
    try{
      console.log("[analytics] requesting summary...");
      const a = await window.asu.getAnalyticsSummary();
      console.log("[analytics] response =", a);

      const total = Number(a?.analytics?.totalListeningSessions || 0);
      setText("totalAccessDaily", total.toLocaleString("en-US"));

      const raw = a?.analytics?.lastScanAt || "";
      if (raw) {
        const dt = new Date(raw);
        if (!Number.isNaN(dt.getTime())) {
          const yyyy = dt.getFullYear();
          const mm = String(dt.getMonth() + 1).padStart(2, "0");
          const dd = String(dt.getDate()).padStart(2, "0");
          const hh = String(dt.getHours()).padStart(2, "0");
          const mi = String(dt.getMinutes()).padStart(2, "0");
          setText("totalAccessDate", `Updated: ${yyyy}-${mm}-${dd} ${hh}:${mi}`);
        } else {
          setText("totalAccessDate", "Updated: -");
        }
      } else {
        setText("totalAccessDate", "Updated: -");
      }
    } catch (e) {
      console.error("[analytics] getAnalyticsSummary failed:", e);
      setText("totalAccessDate", "Updated: error");
    }

// Phase2: public config を入力欄へ反映（StationNameのみ）
// Phase2: public config を表示へ反映（StationName）
try {
  const nameEl = document.getElementById("stationName");

  const applyName = (nextVal) => {
    if (!nameEl) return;
    const next = String(nextVal || "").trim();
    if (!next) return;

    if ("value" in nameEl) {
      if (document.activeElement !== nameEl && String(nameEl.value || "") !== next) {
        nameEl.value = next;
      }
    } else {
      if (String(nameEl.textContent || "").trim() !== next) {
        nameEl.textContent = next;
      }
    }
  };

  if (window.asu && window.asu.getConfig) {
    const cfg = await window.asu.getConfig();
    const pub = (cfg && cfg.public) ? cfg.public : {};
    const station = (cfg && cfg.station) ? cfg.station : {};
    applyName(pub.stationName || station.name || "");
  } else {
    applyName(localStorage.getItem("asu.stationName") || "");
  }

  updatePublicLinkPreview();
} catch (e) {

  console.error(e);
}

    // Flow view (troubleshooting)
    updateFlow(st);
    updateBroadcastBanner(st);
    updateListeners(st);
  refreshBillingFooter();

    // Icecast
    const iceOk = okOf(st.icecast);
    setBadge("bIce", iceOk ? "ok" : "ng", iceOk ? "準備OK" : "停止中");
    setText("iceInfo", iceOk ? "配信サーバーは起動しています。" : (st.icecast?.error || "配信サーバーが止まっています。"));

    // Nginx HTTP/HTTPS
    const httpOk = okOf(st.nginxHttp);
    // https は main.js 側の都合で enabled 表示があるので、ok扱いで言葉を整える
    const httpsOk = okOf(st.nginxHttps);
    const proxyOk = httpOk && httpsOk;

    setBadge("bProxy", proxyOk ? "ok" : (httpOk || httpsOk ? "warn" : "ng"),
      proxyOk ? "準備OK" : (httpOk || httpsOk ? "一部OK" : "停止中")
    );

    const proxyMsg = proxyOk
      ? "リスナー用の入口（HTTP/HTTPS）は動作しています。"
      : (httpOk || httpsOk
          ? "中継は一部だけ動作しています（詳細を確認）。"
          : "中継（入口）が止まっています。");
    setText("proxyInfo", proxyMsg);

    setText("httpInfo", httpOk ? "OK（HTTPで確認できます）" : (st.nginxHttp?.error || "-"));
    // httpsInfo の表示を人間向けに整形
    let httpsInfo = "-";
    if (httpsOk) {
      const raw = st.nginxHttps?.msg || "";
      httpsInfo = raw.includes("enabled") ? "OK（HTTPSあり：開発中は自己署名）" : "OK（HTTPSで確認できます）";
    } else {
      httpsInfo = st.nginxHttps?.error || "-";
    }
    setText("httpsInfo", httpsInfo);

    // 全体ステータス
    const allOk = iceOk && proxyOk;

    if (allOk){
      setBadge("overallBadge","ok","準備OK");
      setText("overallText","配信の準備はできています");
      setText("overallHint","あとは BUTT などの送信（source）を /asuradio に接続すると「放送中」になります。");
      setText("nextAction","1) BUTTで 127.0.0.1:8000 の /asuradio に接続\n2) リスナーには HTTPS のURLを案内（開発中は警告が出るのは正常）");
    } else if (!iceOk){
      setBadge("overallBadge","ng","要確認");
      setText("overallText","配信サーバーが停止しています");
      setText("overallHint","まず配信サーバー（Icecast）を起動してください。");
      setText("nextAction","「終了」→ もう一度起動し直す（必要なら FORCE_REGEN=1 で起動）");
    } else {
      setBadge("overallBadge","warn","要確認");
      setText("overallText","入口（中継）が不安定です");
      setText("overallHint","HTTP/HTTPS のどちらかが止まっている可能性があります。詳細を開いて確認してください。");
      setText("nextAction","Nginx の起動状況を確認 → それでもダメならログ確認");
    }

    setText("lastUpdate", new Date().toLocaleString());
  }catch(e){
    setBadge("overallBadge","ng","エラー");
    setText("overallText","状態取得に失敗しました");
    setText("overallHint", String(e));
    setText("lastUpdate", new Date().toLocaleString());
  }
}

let __setupDownloadStarted = false;
let __setupSourceConnected = false;

function clearSetupStepState(){
  ["setupStep1","setupStep2","setupStep3"].forEach((id) => {
    const n = el(id);
    if (!n) return;
    n.classList.remove("is-active", "is-done", "arc-setup-blink");
  });
}

function setupStepBlink(stepNo, on = true){
  const n = el(`setupStep${stepNo}`);
  if (!n) return;
  n.classList.remove("is-done");
  if (on) {
    n.classList.add("is-active", "arc-setup-blink");
  } else {
    n.classList.remove("is-active", "arc-setup-blink");
  }
}

function setupStepDone(stepNo){
  const n = el(`setupStep${stepNo}`);
  if (!n) return;
  n.classList.remove("is-active", "arc-setup-blink");
  n.classList.add("is-done");
}

function renderSetupProgress(){
  clearSetupStepState();

  if (__setupSourceConnected) {
    setupStepDone(1);
    setupStepDone(2);
    setupStepBlink(3, true);
    return;
  }

  setupStepBlink(1, true);

  if (__setupDownloadStarted) {
    setupStepBlink(2, true);
  }
}

function setupStartInitial(){
  renderSetupProgress();
}

function setupMarkDownloadStarted(){
  __setupDownloadStarted = true;
  renderSetupProgress();
}

function setupMarkSourceConnected(){
  __setupSourceConnected = true;
  renderSetupProgress();
}

function flashCopyButton(btn, okText="COPIED"){
  if (!btn) return;
  const old = btn.textContent;
  btn.textContent = okText;
  setTimeout(() => { btn.textContent = old; }, 1200);
}

function escapeHtml(v){
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function copyTextSafe(text){
  try{
    await navigator.clipboard.writeText(String(text ?? ""));
    return true;
  }catch(_){
    return false;
  }
}

async function mountSetupButtCard(){
  const host = el("setupButtCardHost");
  if (!host) return;

  let info = {};
  try{
    if (window.asu && typeof window.asu.getButtInfo === "function"){
      info = await window.asu.getButtInfo();
    }
  }catch(_){
    info = {};
  }

  const address  = String(info?.host  || "127.0.0.1");
  const port     = String(info?.port  || "8000");
  const mount    = String(info?.mount || "/asuradio");
  const user     = String(info?.user  || "source");
  const password = String(info?.pass  || "");

  host.innerHTML = `
    <div class="arc-butt-setup-card">

      <div class="arc-butt-setup-grid">

        <div class="arc-butt-setup-field">
          <div class="arc-butt-setup-label">Address:</div>
          <div class="arc-butt-setup-line">
            <input class="arc-butt-setup-input" type="text" value="${escapeHtml(address)}" readonly>
            <button id="btnCopyButtAddress" type="button" class="arc-butt-setup-copy">COPY</button>
          </div>
        </div>

        <div class="arc-butt-setup-field">
          <div class="arc-butt-setup-label">Port:</div>
          <div class="arc-butt-setup-line">
            <input class="arc-butt-setup-input" type="text" value="${escapeHtml(port)}" readonly>
            <button id="btnCopyButtPort" type="button" class="arc-butt-setup-copy">COPY</button>
          </div>
        </div>

        <div class="arc-butt-setup-field arc-butt-setup-field--full">
          <div class="arc-butt-setup-label">Password:</div>
          <div class="arc-butt-setup-line">
            <input class="arc-butt-setup-input" type="text" value="${escapeHtml(password || "-")}" readonly>
            <button id="btnCopyButtPassword" type="button" class="arc-butt-setup-copy">COPY</button>
          </div>
        </div>

     </div>

      <div class="arc-butt-setup-inline-two">

        <div class="arc-butt-setup-field">
          <div class="arc-butt-setup-label">Icecast mountpoint:</div>
          <div class="arc-butt-setup-line">
            <input class="arc-butt-setup-input" type="text" value="${escapeHtml(mount)}" readonly>
            <button id="btnCopyButtMount" type="button" class="arc-butt-setup-copy">COPY</button>
          </div>
        </div>

        <div class="arc-butt-setup-field">
          <div class="arc-butt-setup-label">Icecast user:</div>
          <div class="arc-butt-setup-line">
            <input class="arc-butt-setup-input" type="text" value="${escapeHtml(user)}" readonly>
            <button id="btnCopyButtUser" type="button" class="arc-butt-setup-copy">COPY</button>
          </div>
        </div>

      </div>

    </div>
  `;

  const bindCopy = (id, value) => {
    const btn = el(id);
    if (!btn) return;
    btn.addEventListener("click", async () => {
      const ok = await copyTextSafe(value);
      flashCopyButton(btn, ok ? "COPIED" : "FAILED");
    });
  };

  bindCopy("btnCopyButtAddress", address);
  bindCopy("btnCopyButtPort", port);
  bindCopy("btnCopyButtPassword", password);
  bindCopy("btnCopyButtMount", mount);
  bindCopy("btnCopyButtUser", user);
}

async function isSetupCompleted(){
  try {
    if (window.asu && typeof window.asu.getConfig === "function") {
      const cfg = await window.asu.getConfig();

      const onboardingDone = !!(cfg && cfg.onboarding && cfg.onboarding.setupCompleted === true);
      if (onboardingDone) return true;

      const stationName =
        String(cfg?.public?.stationName || cfg?.station?.name || "").trim();

      const stationId =
        String(cfg?.station?.identity?.stationId || "").trim();

      const hostname =
        String(cfg?.station?.identity?.hostname || "").trim();

      // 既存局情報が残っている個体は「初回」ではない
      if (stationName || stationId || hostname) return true;
    }
  } catch (_) {}

  const n = el("stationName");
  const v =
    n
      ? (("value" in n) ? String(n.value || "").trim() : String(n.textContent || "").trim())
      : "";

  const stationNameDone = !!v && v !== "< Your STATION NAME >";

  return !!(__setupDownloadStarted && __setupSourceConnected && stationNameDone);
}

function setArcUiLocked(locked){
  const shell = document.querySelector(".arc-shell");
  if (!shell) return;
  shell.classList.toggle("arc-ui-locked", !!locked);
}

function setQrBlink(on){
  const qr = document.querySelector(".arc-qr-box");
  if (!qr) return;
  qr.classList.toggle("arc-qr-box--blink", !!on);
}

async function renderArcSetupCompletionState(){
  const done = await isSetupCompleted();
  setArcUiLocked(!done);
  setQrBlink(done);
}

function markFirstListenerReached(){
  setQrBlink(false);
}

function wire(){

// ===== ARC SETUP MODAL =====
const btnOpenSetup = el("btnOpenSetup");
const setupModal = el("arcSetupModal");
const btnCloseSetup = el("btnCloseSetup");

if (btnOpenSetup && setupModal) {
  btnOpenSetup.addEventListener("click", async () => {
    setupModal.style.display = "block";
    setupStartInitial();
await mountSetupButtCard();
await renderArcSetupCompletionState();
  });
}

if (btnCloseSetup && setupModal) {
  btnCloseSetup.addEventListener("click", () => {
    setupModal.style.display = "none";
  });
}

  // 初回セットアップ入力欄へ既存configを反映（空欄ならlocalStorageも見る）
  (async () => {
    try {
      if (!(window.asu && window.asu.getConfig)) return;
      const cfg = await window.asu.getConfig();

      const base = (cfg && cfg.public && cfg.public.baseUrl) ? String(cfg.public.baseUrl).trim() : "";
      const slug = (cfg && cfg.public && cfg.public.slug) ? String(cfg.public.slug).trim() : "";
      const name = (cfg && cfg.station && cfg.station.name) ? String(cfg.station.name).trim() : "";

      const elBase = document.getElementById("publicBaseUrl");
      if (elBase && !String(elBase.value || "").trim()) {
        const v = base || (localStorage.getItem("asu.publicBaseUrl") || "").trim();
        if (v) elBase.value = v;
      }

      const elSlug = document.getElementById("publicSlug");
      if (elSlug && !String(elSlug.value || "").trim()) {
        const v = slug || (localStorage.getItem("asu.publicSlug") || "").trim();
        if (v) elSlug.value = v;
      }

const elName = document.getElementById("stationName");
if (elName) {
  const v = name || (localStorage.getItem("asu.stationName") || "").trim();
  if (v) {
    if ("value" in elName) {
      if (!String(elName.value || "").trim()) elName.value = v;
    } else {
      const cur = String(elName.textContent || "").trim();
      if (!cur || cur === "< Your STATION NAME >") {
        elName.textContent = v;
      }
    }
  }
}
    } catch (_) {
      // ignore
    }
  })();

const btnOpenHttps = el("btnOpenHttps");
if (btnOpenHttps) btnOpenHttps.addEventListener("click", async()=>{ const u=(await window.asu.getUrls()).https; await window.asu.openExternal(u); });

const btnButtDownload = el("btnButtDownload");
if (btnButtDownload) {
  btnButtDownload.addEventListener("click", async () => {
    try {
      const url = await window.asu.getButtInstallerUrl();
      if (!url) throw new Error("BUTT installer URL not found");
      await window.asu.openExternal(url);
    } catch (e) {
      console.error("[BUTT] installer open failed:", e);
    }
  });
}

const btnButtDownloadOk = el("btnButtDownloadOk");
if (btnButtDownloadOk) {
  btnButtDownloadOk.addEventListener("click", () => {
    setupMarkDownloadStarted();
  });
}

const btnSaveStationName = el("btnSaveStationName");
if (btnSaveStationName) {
  btnSaveStationName.addEventListener("click", async () => {
    const setupInput = el("setupStationName");
    const mainTitle = el("stationName");

    const stationName = String(setupInput?.value || "").trim();
    if (!stationName) return;

    const invalidForUrl = /[\\/:*?"<>|#%&{}~]/;
    if (invalidForUrl.test(stationName)) {
      window.alert('STATION NAME contains characters that cannot be used in URL.\n\nDo not use: \\ / : * ? " < > | # % & { } ~');
      return;
    }

    try { localStorage.setItem("asu.stationName", stationName); } catch (_) {}

    if (!(window.asu && typeof window.asu.saveConfig === "function")) {
      if (mainTitle) mainTitle.textContent = stationName;
      btnSaveStationName.textContent = "SAVED";
      setTimeout(() => (btnSaveStationName.textContent = "Save"), 1200);
      return;
    }

    try {
const next = {
  station: { name: stationName },
  public: { stationName },
  onboarding: { setupCompleted: true },
};

      const r = await window.asu.saveConfig(next);
      console.log("[SETUP SAVE] next =", JSON.stringify(next));
console.log("[SETUP SAVE] result =", JSON.stringify(r));

const ok = !!(r && r.ok);

      if (ok && mainTitle) {
        mainTitle.textContent = stationName;
      }

      if (ok) {
        try {
          if (window.asu && typeof window.asu.provisionStationTunnel === "function") {
            const pr = await window.asu.provisionStationTunnel();
            console.log("[SETUP PROVISION] result =", JSON.stringify(pr));
          }
        } catch (e) {
          console.error("[SETUP PROVISION] failed:", e);
        }

        setupStepDone(3);

        const success = el("setupSuccess");
        if (success) {
          success.textContent = "SUCCESS! WELCOME TO ARC";
          success.style.display = "block";
        }

        btnSaveStationName.textContent = "SUCCESS!";
        await renderArcSetupCompletionState();

        setTimeout(() => {
          const modal = el("arcSetupModal");
          if (modal) modal.style.display = "none";

          if (success) success.style.display = "none";
          btnSaveStationName.textContent = "Save";
        }, 1600);
      } else {
        btnSaveStationName.textContent = "FAILED";
        setTimeout(() => {
          btnSaveStationName.textContent = "Save";
        }, 1200);
      }

    } catch (e) {
      console.error("[SETUP] save station name failed:", e);
      btnSaveStationName.textContent = "FAILED";
      setTimeout(() => {
        btnSaveStationName.textContent = "Save";
      }, 1200);
    }
  });
}

const btnRefresh = el("btnRefresh");
if (btnRefresh) btnRefresh.addEventListener("click", refresh);

const btnQuit = el("btnQuit");
if (btnQuit) btnQuit.addEventListener("click", async()=>{ await window.asu.quit(); });

  // 埋め込みコードをコピー
  const btnEmbed = el("btnCopyEmbed");
  if (btnEmbed){
    btnEmbed.addEventListener("click", async()=>{    const fb = flashButton(btnEmbed, "埋め込みコピー✅", "コピー失敗❌");

    // ローカルURL（開発用）
    const urls = await window.asu.getUrls();
    let streamUrl = (urls.https || urls.http || "").replace(/\/+$/,"") + "/asuradio";

    // 本番URL（public.baseUrl）を優先
    try{
      const cfg = (window.asu && window.asu.getConfig) ? await window.asu.getConfig() : null;
      const pub = (cfg && cfg.public && cfg.public.baseUrl) ? String(cfg.public.baseUrl).trim() : "";
      if (pub) streamUrl = pub.replace(/\/+$/,"") + "/asuradio";
    }catch(_){
      // 旧：暫定保存（localStorage）もフォールバック
      const pub = (localStorage.getItem("asu.publicBaseUrl") || "").trim();
      if (pub) streamUrl = pub.replace(/\/+$/,"") + "/asuradio";
    }

    const code = buildEmbedCode(streamUrl);
    const ok = await copyText(code);
    if(ok) fb.ok(); else fb.ng();
    toast(ok ? "埋め込みコードをコピーしました" : "コピーに失敗しました");

    });
  }

  // 配信用URLをコピー（/asuradio）
// 配信用URLをコピー（/asuradio）
const btnUrl = el("btnCopyStreamUrl");
if (btnUrl) {
  btnUrl.addEventListener("click", async () => {
    const stationId = getStationId();

    let cfg = {};
    try {
      if (window.asu && window.asu.getConfig) cfg = await window.asu.getConfig();
    } catch (_) {
      cfg = {};
    }

const baseUrl = String(
  (cfg.public && cfg.public.baseUrl) ||
  localStorage.getItem("asu.publicBaseUrl") ||
  ""
).trim().replace(/\/+$/, "");

    let slug = String(
      (cfg.public && cfg.public.slug) ||
      localStorage.getItem("asu.publicSlug") ||
      stationId
    ).trim();

    // slugサニタイズ（URLに安全な形へ）
    slug = slug
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9._-]/g, "")      // 許可: a-z 0-9 . _ -
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (!slug) slug = String(stationId);

const shareUrl = await getPublicListenUrl();

    const ok = await copyText(shareUrl);
    btnUrl.textContent = ok ? "URLコピーOK" : "コピー失敗";
    setTimeout(() => (btnUrl.textContent = "配信用URLをコピー"), 1200);
  });
  // ★★★★★ BUTT Copy buttons（IPC copyText 経由）ここから
  const bindCopy = (btnId, valueId) => {
    const b = el(btnId);
    const v = el(valueId);
    if (!b || !v) return;
    b.addEventListener("click", async () => {
      try {
        const t = String(v.textContent || "").trim();
        if (!t || t === "-") return;
        await window.asu.copyText(t);
      } catch (_) {}
    });
  };

bindCopy("btnCopyButtHost",  "txtButtHost");
bindCopy("btnCopyButtPort",  "txtButtPort");
bindCopy("btnCopyButtUser",  "txtButtUser");
bindCopy("btnCopyButtMount", "txtButtMount");
// Password は伏字表示なので、取得値からコピーする（これは既存のままでOK）

  // Password は表示が伏字なので、getButtInfo() の pass をコピーする
  const bPass = el("btnCopyButtPass");
  if (bPass) {
    bPass.addEventListener("click", async () => {
      try {
        const info = await window.asu.getButtInfo();
        const p = (info && info.pass) ? String(info.pass) : "";
        if (!p) return;
        await window.asu.copyText(p);
      } catch (_) {}
    });
  }
  // ★★★★★ BUTT Copy buttons ここまで
}



  // 本番URL（public.baseUrl）保存
  const inputPublic = document.getElementById("publicBaseUrl");
  const btnSavePublic = document.getElementById("btnSavePublicUrl");
  if (btnSavePublic && inputPublic){
    btnSavePublic.addEventListener("click", async()=>{
      const v = String(inputPublic.value || "").trim().replace(/\/+$/,"");
      // まずはAPIがあれば正式に保存、無ければlocalStorageに保存（製品化前の暫定でも動く）
      try{
        if (window.asu && window.asu.getConfig && window.asu.saveConfig){
          const cfg = await window.asu.getConfig();
          cfg.public = cfg.public || {};
          cfg.public.baseUrl = v;
          const r = await window.asu.saveConfig(cfg);
          btnSavePublic.textContent = (r && r.ok) ? "保存しました！" : "保存失敗";
        } else {
          localStorage.setItem("asu.publicBaseUrl", v);
          btnSavePublic.textContent = "保存しました！（暫定）";
        }
      }catch(e){
        console.error(e);
        localStorage.setItem("asu.publicBaseUrl", v);
        btnSavePublic.textContent = "保存しました！（暫定）";
      }
      setTimeout(()=> btnSavePublic.textContent="本番URLを保存", 1200);
    });
  }

// 局名・slug・baseUrl 保存（Phase2: runtime/config.json に統一）
const inputStationName = document.getElementById("stationName");
const inputSlug = document.getElementById("publicSlug");
const inputPublicBaseUrl = document.getElementById("publicBaseUrl");
const btnSaveSetup = document.getElementById("btnSaveSetup");

function sanitizeSlug(raw) {
  let slug = String(raw || "").trim();
  slug = slug
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug;
}

function normalizeBaseUrl(raw) {
  const v = String(raw || "").trim();
  return v.replace(/\/+$/, "");
}

if (btnSaveSetup && inputStationName) {
  btnSaveSetup.addEventListener("click", async () => {
    const stationName = String(inputStationName.value || "").trim();

    // 最低限：ローカルに保存（UI保持用）
    try { localStorage.setItem("asu.stationName", stationName); } catch (_) {}

    // APIが無い場合でも「保存したつもり」で止めない
    if (!(window.asu && typeof window.asu.saveConfig === "function")) {
      btnSaveSetup.textContent = "保存OK";
      setTimeout(() => (btnSaveSetup.textContent = "設定を保存"), 1200);
      try { updatePublicLinkPreview(); } catch (_) {}
      return;
    }

    try {
      // Phase2: runtime/config.json に StationName だけ保存
      const next = {
  station: { name: stationName },
  public: { stationName },
};

      const r = await window.asu.saveConfig(next);
      const ok = !!(r && r.ok);

      btnSaveSetup.textContent = ok ? "保存OK" : "保存失敗";

      if (ok) {
        try { markPublishSavedOnce(); } catch (_) {}
        try { applyOnboardingHighlights(); } catch (_) {}
      }
    } catch (e) {
      console.error("saveConfig failed:", e);
      btnSaveSetup.textContent = "保存失敗";
      try { toast("保存に失敗しました（ログを確認）"); } catch (_) {}
    }

    setTimeout(() => (btnSaveSetup.textContent = "設定を保存"), 1200);
    try { updatePublicLinkPreview(); } catch (_) {}
  });
}

  // 3種コピー：公開URL / LAN内URL / 公開埋め込みコード
  const btnCopyPublicListen = document.getElementById("btnCopyPublicListen");
  const btnCopyLanListen = document.getElementById("btnCopyLanListen");
  const btnCopyPublicEmbed = document.getElementById("btnCopyPublicEmbed");

  async function getSlugSafe() {
    const stationId = getStationId();
    let cfg = {};
    try { if (window.asu && window.asu.getConfig) cfg = await window.asu.getConfig(); } catch (_) {}

    let slug = String(
      (cfg.public && cfg.public.slug) ||
      (localStorage.getItem("asu.publicSlug") || "") ||
      stationId
    ).trim();

    slug = slug
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9._-]/g, "")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (!slug) slug = String(stationId);
    return slug;
  }

  async function getPublicBaseUrl() {
    // 1) config
    let cfg = {};
    try { if (window.asu && window.asu.getConfig) cfg = await window.asu.getConfig(); } catch (_) {}

    let baseUrl = String(
      (cfg.public && cfg.public.baseUrl) ||
      (localStorage.getItem("asu.publicBaseUrl") || "") ||
      ""
    ).trim().replace(/\/+$/, "");
    if (baseUrl) return baseUrl;

    // 2) tunnel state（Named Tunnel の publicUrl）
    try{
      if (window.asu && typeof window.asu.getTunnelState === "function"){
        const st = await window.asu.getTunnelState();
        const u = (st && st.publicUrl) ? String(st.publicUrl).trim() : "";
        if (u) return u.replace(/\/+$/, "");
      }
    }catch(_){}

    // 3) last resort
    return "";
  }

  // 公開URL（/s/<slug>/listen）
    if (btnCopyPublicListen) {
    btnCopyPublicListen.addEventListener("click", async () => {
      const baseUrl = await getPublicBaseUrl();
      if (!baseUrl) {
        btnCopyPublicListen.textContent = "PUBLIC URL NOT SET";
        setTimeout(() => (btnCopyPublicListen.textContent = "COPY LINK"), 1200);
        return;
      }
      const stationId = getStationId();
      const url = await getPublicListenUrl();
      const ok = await copyText(url);
      btnCopyPublicListen.textContent = ok ? "LINK COPIED" : "COPY FAILED";
      setTimeout(() => (btnCopyPublicListen.textContent = "COPY LINK"), 1200);
    });
  }

  // LAN内URL（LAN IPで /s/<slug>/listen を作る：127.0.0.1は別端末から開けない）
  if (btnCopyLanListen) {
    btnCopyLanListen.addEventListener("click", async () => {

      let urls = {};
      try { urls = await window.asu.getUrls(); } catch (_) { urls = {}; }

      const base = String(urls.http || urls.https || "").trim().replace(/\/+$/, "");
      if (!base) {
        toast("LAN URL could not be generated. Please start Nginx first.");
        return;
      }

      let fixedBase = base;
      try {
        const u = new URL(base);
        if (window.asu && window.asu.getLanIp) {
          const lan = String(await window.asu.getLanIp()).trim();
          if (lan) u.hostname = lan;
        }
        fixedBase = u.toString().replace(/\/+$/, "");
      } catch (_) {}

      const stationId = getStationId();
const publicUrl = await getPublicListenUrl();
const url = publicUrl.replace(/^https?:\/\/[^/]+/i, fixedBase);
      const ok = await copyText(url);
      btnCopyLanListen.textContent = ok ? "LOCAL LINK COPIED" : "COPY FAILED";
      setTimeout(() => (btnCopyLanListen.textContent = "COPY LOCAL LINK"), 1200);
    });
  }

  // 公開URL埋め込みコード（公開の /asuradio を使う）
  if (btnCopyPublicEmbed) {
    btnCopyPublicEmbed.addEventListener("click", async () => {
      const baseUrl = await getPublicBaseUrl();
      if (!baseUrl) {
        btnCopyPublicEmbed.textContent = "PUBLIC URL NOT SET";
        setTimeout(() => (btnCopyPublicEmbed.textContent = "COPY EMBED CODE"), 1200);
        return;
      }
      const stationId = getStationId();
      const streamUrl = await getPublicListenUrl();
      const code = buildEmbedCode(streamUrl);
      const ok = await copyText(code);
      btnCopyPublicEmbed.textContent = ok ? "EMBED CODE COPIED" : "COPY FAILED";
      setTimeout(() => (btnCopyPublicEmbed.textContent = "COPY EMBED CODE"), 1200);
    });
  }

}

// ===== BUTT Card (single) =====
let __buttInfo = { host:"", port:"", user:"", mount:"", pass:"" };

function buttSet(id, v){
  const el = document.getElementById(id);
  if (!el) return;
  const s = (v === undefined || v === null) ? "" : String(v);
  el.textContent = s.trim() ? s : "-";
}

function buttRenderPass(){
  const show = (localStorage.getItem("arc_show_butt_pass") === "1");
  const p = String(__buttInfo.pass || "");
const el = document.getElementById("buttPass"); 
  if (!el) return;
  el.textContent = show ? (p.trim() ? p : "-") : (p.trim() ? "••••••••" : "-");
}

async function refreshButtCard(){
  try{
    if (!window.asu || typeof window.asu.getButtInfo !== "function") {
      console.error("[BUTT] preload missing getButtInfo");
      ["buttHost","buttPort","buttUser","buttMount","buttPass"].forEach(id => buttSet(id, "-"));
      return;
    }

    const info = await window.asu.getButtInfo();
    console.log("[BUTT] RAW:", info);

    __buttInfo = {
      host:  String(info?.host  ?? ""),
      port:  String(info?.port  ?? ""),
      user:  String(info?.user  ?? ""),
      mount: String(info?.mount ?? ""),
      pass:  String(info?.pass  ?? ""),
    };

    buttSet("buttHost",  __buttInfo.host);
    buttSet("buttPort",  __buttInfo.port);
    buttSet("buttUser",  __buttInfo.user);
    buttSet("buttMount", __buttInfo.mount);
    buttRenderPass();

const bind = (btnId, getter, label) => {
  const b = document.getElementById(btnId);
  if (!b) return;

  const baseText = b.textContent;

  const flash = (t, ms) => {
    b.textContent = t;
    setTimeout(() => (b.textContent = baseText), ms);
  };

  b.onclick = async () => {
    const v = String(getter() || "").trim();
    if (!v) { flash("Empty", 800); return; }

    try {
      const ok = await copyText(v);
      if (ok) flash(label ? `${label} ✓` : "Copied!", 1000);
      else flash("Failed", 1200);
    } catch (e) {
      console.error("[BUTT] copy fail", btnId, e);
      flash("Failed", 1200);
    }
  };
};    

bind("btnCopyButtHost",  () => __buttInfo.host,  "Address");
bind("btnCopyButtPort",  () => __buttInfo.port,  "Port");
bind("btnCopyButtUser",  () => __buttInfo.user,  "User");
bind("btnCopyButtMount", () => __buttInfo.mount, "Mount");
bind("btnCopyButtPass",  () => __buttInfo.pass,  "Pass");

  }catch(e){
    console.error("[BUTT] refresh error:", e);
  }
}

function wireButtPassToggle(){
  const t = document.getElementById("btnToggleButtPass");
  if (!t) return;
  t.onclick = () => {
    const cur = (localStorage.getItem("arc_show_butt_pass") === "1");
    localStorage.setItem("arc_show_butt_pass", cur ? "0" : "1");
    buttRenderPass();
  };
}

function bootButtCard(){
  // 起動時は arc_hide_butt_card が "1" の時だけ閉じる
  const card = document.getElementById("cardButt");
  if (card) {
    try { card.style.display = (localStorage.getItem("arc_hide_butt_card") === "1") ? "none" : ""; }
    catch (_) { card.style.display = ""; }
  }

  const btnClose = document.getElementById("btnCloseButtCard");
  if (btnClose && card) {
    btnClose.onclick = () => {
      card.style.display = "none";
      try { localStorage.setItem("arc_hide_butt_card", "1"); } catch(_) {}
    };
  }

  const btnShow = document.getElementById("btnShowButtCard");
  if (btnShow && card) {
    btnShow.onclick = async () => {
      card.style.display = "";
      try { localStorage.removeItem("arc_hide_butt_card"); } catch(_) {}
      await refreshButtCard();
    };
  }

  wireButtPassToggle();
  refreshButtCard();
}
// ===== /BUTT Card =====

// ===== BEGIN: Minimal onboarding (blink + visible status + reset) =====
const ONB_KEYS = {
  stage: "arc_onboarding_stage",
  buttOnce: "arc_onboarding_butt_connected_once",
  pubOnce: "arc_onboarding_publish_saved_once",
};
const PUBLISH_IDS = ["publicSetupInputs"]; // card only

function lsGet(k, fallback = "") {
  try { return localStorage.getItem(k) ?? fallback; } catch (_) { return fallback; }
}
function lsSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (_) {} }
function lsDel(k) { try { localStorage.removeItem(k); } catch (_) {} }

function getOnbStage() { return lsGet(ONB_KEYS.stage, "1") || "1"; }
function setOnbStage(v) { lsSet(ONB_KEYS.stage, v); }

function hasButtConnectedOnce() { return lsGet(ONB_KEYS.buttOnce, "0") === "1"; }
function markButtConnectedOnce() { lsSet(ONB_KEYS.buttOnce, "1"); }

function hasPublishSavedOnce() { return lsGet(ONB_KEYS.pubOnce, "0") === "1"; }
function markPublishSavedOnce() { lsSet(ONB_KEYS.pubOnce, "1"); }

function blinkOn(id){
  const n = document.getElementById(id);
  if(!n) return;

  // 強い点滅（arcBlinkYellowStrong）
  n.classList.add("arc-blink-yellow");

  // もし過去の別方式が残っていたら消す
  n.classList.remove("is-blinking");
  n.style.animation = "";
}

function blinkOff(id){
  const n = document.getElementById(id);
  if(!n) return;

  n.classList.remove("arc-blink-yellow");
  n.classList.remove("is-blinking");
  n.style.animation = "";
}

function renderOnbDebug() {
  const n = document.getElementById("onbDebugText");
  if (!n) return;

  const pub = document.getElementById("publicSetupInputs");
  const cls = pub ? pub.className : "none";
  let anim = "none";
  try {
    if (pub) {
      const cs = getComputedStyle(pub);
      anim = (cs.animation && cs.animation !== "none") ? cs.animation : "none";
    }
  } catch (_) {}

  n.textContent =
    `Onboarding: stage=${getOnbStage()} butt_once=${hasButtConnectedOnce()?1:0} pub_once=${hasPublishSavedOnce()?1:0}` +
    ` | pubClass=${cls}` +
    ` | pubAnim=${anim}`;
}

function applyOnboardingHighlights() {
  // まずデバッグ更新（ここはそのまま）
  renderOnbDebug();

  // 対象カード（publicSetupInputs）だけを強制的に操作する
  const id = "publicSetupInputs";
  const n = document.getElementById(id);
  if (!n) return;

  // ★強い点滅に統一：arc-blink-yellow を直付け
  // ついでに他方式を消す（混在防止）
  const shouldBlink = !hasPublishSavedOnce();

  // 常にクリアしてから付ける（どこかで外されても次tickで戻る）
  n.classList.remove("is-blinking");
  n.classList.remove("setupBlink"); // ベースはHTMLにあるが、見た目比較のため一旦外す
  n.classList.remove("arc-blink-yellow");
  n.style.animation = "";

  if (shouldBlink) {
    n.classList.add("arc-blink-yellow"); // ←これが強い点滅
  } else {
    // 何もしない（点滅OFF）
  }

  // デバッグに「今ついてるclass/animation」を上書き表示（確定ログ）
  try{
    const cs = getComputedStyle(n);
    const anim = (cs.animation && cs.animation !== "none") ? cs.animation : "none";
    const dbg = document.getElementById("onbDebugText");
    if (dbg) dbg.textContent += ` | AFTER pubClass=${n.className} | AFTER pubAnim=${anim}`;
  }catch(_){}
}
// ===== END: Minimal onboarding (blink + visible status + reset) =====

window.addEventListener("DOMContentLoaded", async () => {
  if (window.__asuBooted) return;
  window.__asuBooted = true;

  wire();
  bootButtCard(); // ★BUTTカード初期化

setupStartInitial();
await mountSetupButtCard();
await renderArcSetupCompletionState();

const setupNameInput = el("setupStationName");
const mainInput = el("stationName");

if (setupNameInput && mainInput) {
  const currentName =
    ("value" in mainInput)
      ? String(mainInput.value || "").trim()
      : String(mainInput.textContent || "").trim();

  setupNameInput.value = currentName;
}

  // refresh多重実行ガード
  let inFlight = false;
  const tick = async () => {
    if (inFlight) return;
    inFlight = true;
    try { await refresh(); } finally { inFlight = false; }
  };

  await tick();
  startLocalTimeClock();
  window.__asuRefreshTimer = setInterval(tick, 2000);

// ===== BEGIN: onboarding debug + guide reset wiring =====
applyOnboardingHighlights();

const btnGuideReset = document.getElementById("btnGuideReset");
if (btnGuideReset) {
  btnGuideReset.addEventListener("click", () => {
    lsDel(ONB_KEYS.stage);
    lsDel(ONB_KEYS.buttOnce);
    lsDel(ONB_KEYS.pubOnce);
    setOnbStage("1");
    applyOnboardingHighlights();
  });
}
// ===== END: onboarding debug + guide reset wiring =====

});
let __buttCardAutoClosed = false;
// ===== Flow troubleshooting (BUTT → Icecast → Nginx → Listener) =====
function setNode(id, kind){
  const n = document.getElementById(id);
  if (!n) return;
  n.className = "node " + kind;
}

async function updateFlow(st){
  // Icecast status
  const iceOk = !!(st && st.icecast && st.icecast.ok);
  if (!iceOk) setOnAir("ng","エラー","Icecastが停止しています。まずIcecastを起動してください。");
  setNode("nIce", iceOk ? "ok" : "ng");

    // Nginx HTTP/HTTPS
  const httpOk = !!(st && st.nginxHttp && st.nginxHttp.ok);
  const httpsOk = !!(st && st.nginxHttps && st.nginxHttps.ok);

  setNode("nHttp", httpOk ? "ok" : "ng");
  // https は自己署名でも動いてれば ok、取れなければ ng（ここでは st の判定に従う）
  setNode("nHttps", httpsOk ? "ok" : "ng");

  // Listener:入口がどちらか生きていればOK
  setNode("nListener", (httpOk || httpsOk) ? "ok" : "ng");

  // New UI lamps
  setLamp("lampHttp", httpOk);
  setLamp("lampHttps", httpsOk);

  // BUTT: Icecast status-json から source の有無を見る（CORS不要の同一アプリ内fetch）
  // - sourceあり: 放送中 → ok
  // - sourceなし: 未送信 → warn
  // - 取得失敗: ng
  try{    // JSONが壊れて返ることが稀にある（起動直後/瞬断）ので text→JSON.parseで安全に扱う
    async function fetchIcecastStatusSafe(retries = 2){
      let lastErr = null;
      for (let i=0; i<=retries; i++){
        try{
let base = "http://127.0.0.1:8000";
try {
  if (window.asu && typeof window.asu.getButtInfo === "function") {
    const bi = await window.asu.getButtInfo();
const h = String(bi?.host || "127.0.0.1").trim();
    const p = String(bi?.port ?? "8000").trim();
    base = `http://${h}:${p}`;
  console.log("[FLOW] buttInfo base =", base, "host=", h, "port=", p);
}
} catch (_) {}

const r = await fetch(`${base}/status-json.xsl`, { cache: "no-store" });
console.log("[FLOW] status fetch =", r.status, r.ok, `${base}/status-json.xsl`);
const t = await r.text();
console.log("[FLOW] status head =", String(t).slice(0, 160));
try{
  setLamp("lampIce", true);
  return JSON.parse(t);
}catch(e){
  setLamp("lampIce", false);
  lastErr = e;
  await new Promise(res => setTimeout(res, 150));

            // 先頭だけログに入れる（長すぎ防止）
            const head = String(t || "").slice(0, 120);
            throw new Error("Icecast JSON parse failed: " + e + " head=" + head);
          }
        }catch(e){
          lastErr = e;
          await new Promise(res => setTimeout(res, 150));
        }
      }
      throw lastErr;
    }

    const j = await fetchIcecastStatusSafe(2);
    const src = j && j.icestats ? j.icestats.source : null;
console.log("[FLOW] src =", src);

if (src) {

  if (!__buttCardAutoClosed) {
    __buttCardAutoClosed = true;
    const card = document.getElementById("cardButt");
    if (card) card.style.display = "none";
    try { localStorage.setItem("arc_hide_butt_card", "1"); } catch (_) {}
  }

  setNode("nButt", "ok");
  if (iceOk) setOnAir("ok", "ON AIR", "BUTT is connected and streaming to /asuradio.");
  setLamp("lampButt", true);
  setupMarkSourceConnected();

} else {

      setNode("nButt", "warn");
      if (iceOk) setOnAir("warn", "OFF AIR", "BUTT is not connected. Broadcast is currently off air.");
setLamp("lampButt", false);

    }
  }catch(e){

    const msg = String(e && (e.message || e.stack || e));
    console.error("[FLOW] updateFlow failed:", msg);
    setNode("nButt","ng");
    setOnAir("ng","エラー","FLOW失敗: " + msg.slice(0, 200));
  setLamp("lampButt", false);
}
}

// ===== ON AIR (big) + Embed code copy =====
function setOnAir(kind, title, hint){
  const b = document.getElementById("onAirBadge");
  const t = document.getElementById("onAirText");
  const h = document.getElementById("onAirHint");
  if (b){ b.className = "badge " + kind; b.textContent = title; }
  if (t){ t.textContent = title; }
  if (h){ h.textContent = hint || ""; }
}

function getStationId(){
  let id = (localStorage.getItem("asu.stationId") || "").trim();
  if (!id){
    const raw = (globalThis.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : (String(Math.random()).slice(2) + Date.now());
    id = raw.replace(/-/g, "").slice(0, 12); // 12桁固定
    localStorage.setItem("asu.stationId", id);
  }
  return id;
}

async function getPublicListenUrl(){
  try {
    if (window.asu && typeof window.asu.getStationIdentity === "function") {
      const r = await window.asu.getStationIdentity();
      const hostname = String(r?.identity?.hostname || "").trim();
      if (r?.ok && hostname) {
        return `https://${hostname}/listen.html`;
      }
    }
  } catch (_) {}

  try {
    if (window.asu && typeof window.asu.getTunnelState === "function") {
      const st = await window.asu.getTunnelState();
      const publicUrl = String(st?.publicUrl || "").trim().replace(/\/+$/, "");
      if (publicUrl) {
        return `${publicUrl}/listen.html`;
      }
    }
  } catch (_) {}

  return `https://${location.hostname}/listen.html`;
}

// クリップボードへコピー（Electron優先 + fallback）
async function copyText(txt){
  const s = String(txt ?? "");

  // Electron clipboard（確実）
  try{
    if (window.asu && typeof window.asu.copyText === "function"){
      const r = await window.asu.copyText(s);
      if (r && r.ok) return true;
    }
  }catch(_){}

  // fallback: navigator.clipboard
  try{
    if (navigator.clipboard && navigator.clipboard.writeText){
      await navigator.clipboard.writeText(s);
      return true;
    }
  }catch(_){}

  // last resort: execCommand
  try{
    const ta = document.createElement("textarea");
    ta.value = s;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return !!ok;
  }catch(_){
    return false;
  }
}

function buildEmbedCode(listenUrl){
  const u = String(listenUrl || "").trim();

  return `<!-- Asu Radio Player (embed iframe) -->
<div style="max-width:520px;margin:0 auto;">
  <iframe
    src="${u}"
    style="width:100%;height:210px;border:0;border-radius:12px;overflow:hidden;"
    loading="lazy"
    allow="autoplay"
    referrerpolicy="no-referrer-when-downgrade"
  ></iframe>
</div>`;
}


// ===== Button feedback (copy / action) =====
function flashButton(btn, okText, ngText){
  if(!btn) return
  const origText = btn.textContent
  const origBg = btn.style.background
  const origBorder = btn.style.borderColor

  const ok = (txt)=>{
    btn.textContent = txt
    btn.style.background = "rgba(37,194,110,.92)"
    btn.style.borderColor = "rgba(37,194,110,.92)"
    btn.style.color = "#062713"
    btn.disabled = true
    setTimeout(()=>{
      btn.textContent = origText
      btn.style.background = origBg
      btn.style.borderColor = origBorder
      btn.style.color = ""
      btn.disabled = false
    }, 1200)
  }

  const ng = (txt)=>{
    btn.textContent = txt
    btn.style.background = "rgba(255,77,109,.92)"
    btn.style.borderColor = "rgba(255,77,109,.92)"
    btn.style.color = "#2a060c"
    btn.disabled = true
    setTimeout(()=>{
      btn.textContent = origText
      btn.style.background = origBg
      btn.style.borderColor = origBorder
      btn.style.color = ""
      btn.disabled = false
    }, 1500)
  }

  return { ok: ()=>ok(okText || "コピーしました✅"), ng: ()=>ng(ngText || "コピー失敗❌") }
}


// ===== Broadcast BIG status =====
function updateBroadcastBanner(st){
  const el = document.getElementById("broadcastBanner");
  if(!el) return;

  // listeners（Icecastの現在接続数）
  const lEl = document.getElementById("broadcastListeners");
  if (lEl){
    const raw = Number(st?.icecast?.listeners ?? 0);
    const n = (Number.isFinite(raw) && raw > 0) ? raw : 0;
    const e = estimateDevicesFromConnections(n);

    // バナーは「人間向け」に推定を優先しつつ、接続数も併記
    lEl.textContent = "👂 推定 " + e + "（接続 " + n + "）";
  }


  // 正の判定：Icecastにsourceが刺さってるか（BUTT接続＝放送中）
  const live = !!(st && st.icecast && st.icecast.live);

   if(live){
    el.textContent = "ON AIR";
    el.style.background = "#22c55e";
    el.style.color = "#062713";
    el.title = "ON AIR (BUTT → Icecast is connected)";
  }else{
    el.textContent = "OFF AIR";
    el.style.background = "#ef4444";
    el.style.color = "#2a060c";
    el.title = "BUTT is not connected. Broadcast is currently off air.";
  }

  const info = document.getElementById("broadcastBannerInfo");
  if(info){
    info.textContent = live ? "Broadcast is on air." : "BUTT is not connected. Broadcast is currently off air.";
  }
}



function isMountLive(stats, mount){
  if(!stats || !stats.icestats) return false;

  let src = stats.icestats.source;

  if(!src) return false;

  // Icecast object/array 両対応
  if(!Array.isArray(src)) src = [src];

  return src.some(s => s.listenurl && s.listenurl.includes(mount));
}

// ===== Billing / Trial UI =====
let __billingFooterBusy = false;

const MAX_STATIONS = 999;
const FINAL_REVIEW_THRESHOLD = 10;

const ARC_PRICE_PHASES = [
  { upTo: 49,  price: 7000 },
  { upTo: 99,  price: 11000 },
  { upTo: 149, price: 15000 },
  { upTo: 199, price: 19000 },
  { upTo: 239, price: 23000 },
  { upTo: 279, price: 27000 },
  { upTo: 999, price: 30000 },
];

function clampJoined(joined) {
  const n = Number(joined || 0);
  if (!Number.isFinite(n)) return 0;
  return Math.min(Math.max(Math.floor(n), 0), MAX_STATIONS);
}

function getArcPricing(joinedRaw) {
  const joined = clampJoined(joinedRaw);
  const remaining = Math.max(0, MAX_STATIONS - joined);

  const currentPhase =
    ARC_PRICE_PHASES.find(p => joined <= p.upTo) ||
    ARC_PRICE_PHASES[ARC_PRICE_PHASES.length - 1];

  const currentIndex = ARC_PRICE_PHASES.findIndex(p => p === currentPhase);
  const nextPhase =
    currentIndex >= 0 && currentIndex < ARC_PRICE_PHASES.length - 1
      ? ARC_PRICE_PHASES[currentIndex + 1]
      : ARC_PRICE_PHASES[ARC_PRICE_PHASES.length - 1];

  let uiState = "normal";
  if (joined >= MAX_STATIONS) {
    uiState = "sold_out";
  } else if (remaining <= FINAL_REVIEW_THRESHOLD) {
    uiState = "final_availability";
  }

  return {
    joined,
    remaining,
    currentPrice: currentPhase.price,
    nextPrice: nextPhase.price,
    finalPrice: ARC_PRICE_PHASES[ARC_PRICE_PHASES.length - 1].price,
    uiState,
  };
}

async function refreshBillingFooter(){
  if (__billingFooterBusy) return;
  __billingFooterBusy = true;

  try{
    const api = window.asu;
    if (!api || !api.getBillingInfo) return;

        const b = await api.getBillingInfo();
if (!b) return;

        const billing = b.billing || b;
    const st = String(billing.status || "none");
    const plan = String(billing.plan || "pro");

const endsAt = (billing.trial && billing.trial.endsAt) ? new Date(billing.trial.endsAt).getTime() : 0;
const now = Date.now();
const diffMs = endsAt ? (endsAt - now) : 0;

const totalMinLeft = endsAt ? Math.max(0, Math.ceil(diffMs / 60000)) : null;
const daysLeft = (totalMinLeft !== null) ? Math.floor(totalMinLeft / (60 * 24)) : null;
const hoursLeft = (totalMinLeft !== null) ? Math.floor((totalMinLeft % (60 * 24)) / 60) : null;
const minsLeft  = (totalMinLeft !== null) ? (totalMinLeft % 60) : null;

const locked = Number(billing.priceLockedJPY || 0) || 0;
const market = Number(billing.marketPriceJPY || 0) || 0;

const joinedRaw =
  Number(
    billing.activeStations ??
    billing.joinedStations ??
    billing.stationsJoined ??
    billing.activeCount ??
    0
  ) || 0;

const arc = getArcPricing(joinedRaw);

// ===== DOM =====
const trialBar = document.getElementById("trialTop");
const trialText = document.getElementById("trialTopText");
const checkoutBtn = document.getElementById("btnCheckout"); // ←追加（Checkout）

const pEl = document.getElementById("footerPrice");
const mEl = document.getElementById("footerMarket");

let sidEl = document.getElementById("footerStationId");
let transferBtn = document.getElementById("btnTransferStation");
let restoreBtn = document.getElementById("btnRestoreStation");
let restoreInput = document.getElementById("restoreMigrationKey");
let restoreRunBtn = document.getElementById("btnRestoreRun");
if ((!sidEl || !transferBtn) && pEl && pEl.parentElement) {
  const footerRow = document.getElementById("arcFooterLeft") || pEl.parentElement;

  if (!document.getElementById("footerTransferWrap")) {
    const wrap = document.createElement("div");
    wrap.id = "footerTransferWrap";
    wrap.style.display = "inline-flex";
    wrap.style.alignItems = "center";
    wrap.style.gap = "10px";
    wrap.style.marginRight = "16px";

    const sid = document.createElement("span");
    sid.id = "footerStationId";
    sid.textContent = "Station ID: --";

const btn = document.createElement("button");
btn.id = "btnTransferStation";
btn.type = "button";
btn.textContent = "Transfer Station";

btn.style.padding = "8px 14px";
btn.style.borderRadius = "12px";
btn.style.background = "#2563eb";
btn.style.color = "#ffffff";
btn.style.fontWeight = "700";
btn.style.border = "none";
btn.style.cursor = "pointer";
btn.style.boxShadow = "0 2px 6px rgba(0,0,0,0.15)";
btn.style.transition = "all .15s ease";

btn.onmouseenter = () => btn.style.background = "#1d4ed8";
btn.onmouseleave = () => btn.style.background = "#2563eb";

const restore = document.createElement("button");
restore.id = "btnRestoreStation";
restore.type = "button";
restore.textContent = "Restore Station";

restore.style.padding = "8px 14px";
restore.style.borderRadius = "12px";
restore.style.background = "#059669";
restore.style.color = "#ffffff";
restore.style.fontWeight = "700";
restore.style.border = "none";
restore.style.cursor = "pointer";
restore.style.boxShadow = "0 2px 6px rgba(0,0,0,0.15)";
restore.style.transition = "all .15s ease";

restore.onmouseenter = () => restore.style.background = "#047857";
restore.onmouseleave = () => restore.style.background = "#059669";
const restoreInputEl = document.createElement("input");
restoreInputEl.id = "restoreMigrationKey";
restoreInputEl.type = "text";
restoreInputEl.placeholder = "Migration Key";
restoreInputEl.style.display = "none";
restoreInputEl.style.padding = "8px 12px";
restoreInputEl.style.borderRadius = "10px";
restoreInputEl.style.border = "1px solid #cbd5e1";
restoreInputEl.style.minWidth = "220px";

const restoreRun = document.createElement("button");
restoreRun.id = "btnRestoreRun";
restoreRun.type = "button";
restoreRun.textContent = "Run Restore";
restoreRun.style.display = "none";
restoreRun.style.padding = "8px 14px";
restoreRun.style.borderRadius = "12px";
restoreRun.style.background = "#047857";
restoreRun.style.color = "#ffffff";
restoreRun.style.fontWeight = "700";
restoreRun.style.border = "none";
restoreRun.style.cursor = "pointer";
restoreRun.style.boxShadow = "0 2px 6px rgba(0,0,0,0.15)";
restoreRun.style.transition = "all .15s ease";

restoreRun.onmouseenter = () => restoreRun.style.background = "#065f46";
restoreRun.onmouseleave = () => restoreRun.style.background = "#047857";
wrap.appendChild(sid);
wrap.appendChild(btn);
wrap.appendChild(restore);
wrap.appendChild(restoreInputEl);
wrap.appendChild(restoreRun);

footerRow.prepend(wrap);
  }

  sidEl = document.getElementById("footerStationId");
  transferBtn = document.getElementById("btnTransferStation");
restoreBtn = document.getElementById("btnRestoreStation");
restoreInput = document.getElementById("restoreMigrationKey");
restoreRunBtn = document.getElementById("btnRestoreRun");
}

// ===== TRIAL TOP BAR =====
let trialActive = false;

// status が trial の場合
if (st === "trial") {
  trialActive = true;
}

// endsAt が残っている場合も trial 扱い
if (!trialActive && totalMinLeft !== null && totalMinLeft > 0 && st !== "active") {
  trialActive = true;
}

if (trialBar && trialText) {
  if (trialActive) {
    trialText.textContent = `TRIAL ${daysLeft}d ${hoursLeft}h ${minsLeft}m left`;
    trialBar.style.display = "flex";
  } else {
    trialBar.style.display = "none";
  }
}

// ===== CHECKOUT BUTTON =====
// TRIAL中のみ表示 + クリックはここで一元化
if (checkoutBtn) {
  checkoutBtn.style.display = trialActive ? "flex" : "none";

  if (arc.uiState === "sold_out") {
    checkoutBtn.textContent = "ARC IS CURRENTLY FULL";
    checkoutBtn.disabled = true;
  } else if (arc.uiState === "final_availability") {
    checkoutBtn.textContent = "REQUEST ACCESS";
    checkoutBtn.disabled = false;
  } else {
    checkoutBtn.textContent = "CHECKOUT";
    checkoutBtn.disabled = false;
  }

  checkoutBtn.onclick = async () => {
    if (arc.uiState === "sold_out") return;

    if (arc.uiState === "final_availability") {
      alert("Final availability: registrations are now reviewed manually.");
      return;
    }

    try {
      const r = await window.asu.getCheckoutUrl();
      const url = r && r.url ? String(r.url) : "";
      if (!url) throw new Error("checkout url empty");
      await window.asu.openExternal(url);
    } catch (e) {
      console.error("Checkout failed:", e);
      alert("Checkout failed. See console/logs.");
    }
  };
}

// ===== FOOTER =====
if (sidEl) {
  sidEl.textContent = "Station ID: " + ((b && b.stationId) ? b.stationId : (billing.stationId || "--"));
}

if (transferBtn && !transferBtn.dataset.bound) {
  transferBtn.dataset.bound = "1";
  transferBtn.addEventListener("click", async () => {
    try {
      const r = await window.asu.getTransferContext();
      if (!r || !r.ok) {
        throw new Error((r && r.error) ? r.error : "transfer context unavailable");
      }

      const stationId = r.stationId || "--";
      const deviceId = r.deviceId || "--";

const k = await window.asu.createMigrationKey();
if (!k || !k.ok) {
  throw new Error((k && k.error) ? k.error : "key generation failed");
}

const key = k.key || "ARC-????-????-????";

await window.asu.copyText(key);

const oldText = transferBtn.textContent;
transferBtn.textContent = "COPIED";
transferBtn.disabled = true;

setTimeout(() => {
  transferBtn.textContent = oldText;
  transferBtn.disabled = false;
}, 1200);

      window.alert(
        "Transfer Station\n\n" +
        "Station ID: " + stationId + "\n" +
        "Device ID: " + deviceId + "\n\n" +
        "Migration Key:\n" + key + "\n\n" +
        "(Copied to clipboard)"
      );

    } catch (e) {
      window.alert("Transfer Station failed: " + String(e?.message || e));
    }
  });
}

if (restoreBtn && !restoreBtn.dataset.bound) {
  restoreBtn.dataset.bound = "1";
  restoreBtn.addEventListener("click", () => {
    if (!restoreInput || !restoreRunBtn) return;

    const showing = restoreInput.style.display !== "none";

    restoreInput.style.display = showing ? "none" : "";
    restoreRunBtn.style.display = showing ? "none" : "";

    if (!showing) {
      try { document.activeElement?.blur?.(); } catch (_) {}

      restoreInput.disabled = false;
      restoreInput.readOnly = false;
      restoreInput.style.pointerEvents = "auto";
      restoreInput.tabIndex = 0;

      requestAnimationFrame(() => {
        try {
          restoreInput.focus();
          restoreInput.click();
          restoreInput.select();
        } catch (_) {}
      });

      setTimeout(() => {
        try {
          restoreInput.focus();
          restoreInput.click();
          restoreInput.select();
        } catch (_) {}
      }, 30);
    }
  });
}

if (restoreRunBtn && !restoreRunBtn.dataset.bound) {
  restoreRunBtn.dataset.bound = "1";
  restoreRunBtn.addEventListener("click", async () => {
    try {
      if (!restoreInput) throw new Error("restore input missing");

      const migrationKey = String(restoreInput.value || "").trim();
      if (!migrationKey) {
        throw new Error("migration key required");
      }

      const ctx = await window.asu.getTransferContext();
      if (!ctx || !ctx.ok) {
        throw new Error((ctx && ctx.error) ? ctx.error : "transfer context unavailable");
      }

      const stationId = String(ctx.stationId || "").trim();
      if (!stationId) {
        throw new Error("stationId missing");
      }

      const r = await window.asu.claimMigration({ stationId, migrationKey });
      if (!r || !r.ok) {
        throw new Error((r && r.error) ? r.error : "restore failed");
      }

      restoreInput.value = "";
      restoreInput.style.display = "none";
      restoreRunBtn.style.display = "none";

      if (sidEl) {
        sidEl.textContent = "Station ID: " + stationId;
      }

      window.alert(
        "Restore Station\n\n" +
        "Station restored successfully.\n" +
        "Station ID: " + stationId
      );

      try {
        await refreshStatus();
      } catch (_) {}

      setTimeout(() => {
        location.reload();
      }, 300);

    } catch (e) {
      window.alert("Restore Station failed: " + String(e?.message || e));
    }
  });
}

if (pEl) {
      pEl.textContent = `  ${(locked > 0 ? "YOUR PRICE" : "CURRENT")} ¥${(locked > 0 ? locked : arc.currentPrice).toLocaleString()} / month`;
}

if (mEl) {
  mEl.textContent =
  `  NEXT ¥${arc.nextPrice.toLocaleString()} · FINAL ¥${arc.finalPrice.toLocaleString()} · STATIONS ${arc.joined}/${MAX_STATIONS}`;
}

  } catch (_) {
    // silent
  } finally {
    __billingFooterBusy = false;
  }
}

function updateListeners(st){
  const numEl = document.getElementById("listenerNumber");
  if(!numEl) return;

const raw = (st && st.icecast && typeof st.icecast.listeners === "number") ? st.icecast.listeners : 0;
const n = (Number.isFinite(raw) && raw > 0) ? raw : 0;

if (n > 0) {
  markFirstListenerReached();

  try {
    if (!__trialAutoStartSent &&
        st && st.icecast && st.icecast.ok) {

      __trialAutoStartSent = true;

      window.asu?.trialStartIfNeeded?.({
        reason: "first_listener_check",
        listeners: st.icecast.listeners,
        live: !!st.icecast.live
      }).catch(()=>{});
    }
  } catch (_) {}
}

  // 大：推定リスナー（端末推定）
  const e = estimateDevicesFromConnections(n);
  numEl.textContent = String(e);

  // 小：接続数（監視値：Icecast listeners）を併記
  const legacy = document.getElementById("listenerCount");
  if(legacy) legacy.textContent = String(n);
}

;(() => {
  // --- TopBar sync (safe) ---
  function syncTopBar(){
    try{
      const bar = document.getElementById("onAirBanner");
      const txt = document.getElementById("topBarText");
      const onText = document.getElementById("onAirText");
      const badge = document.getElementById("onAirBadge");
      if(!bar || !txt || !onText || !badge) return;
      txt.textContent = (onText.textContent || "").trim();
      bar.classList.remove("ok","ng","warn");
      if(badge.classList.contains("ok")) bar.classList.add("ok");
      else if(badge.classList.contains("ng")) bar.classList.add("ng");
      else bar.classList.add("warn");
    }catch(e){}
  }

  // UI更新タイミングに依存せず追従させる（多重防止）
  if (!window.__asuTopBarTimer) {
    window.__asuTopBarTimer = setInterval(syncTopBar, 500);
  }
})();

/* ==== ON AIR バナー色連動 ==== */
if (!window.__asuBannerTimer) {
  window.__asuBannerTimer = setInterval(() => {
    try {
      const banner = document.getElementById("onAirBanner");
      const badge = document.getElementById("onAirBadge");
      if(!banner || !badge) return;

      if (badge.classList.contains("ok")) {
        banner.classList.remove("offair");
        banner.classList.add("onair");
      } else {
        banner.classList.remove("onair");
        banner.classList.add("offair");
      }
    } catch(e){}
  }, 1000);
}

setIndicatorLamps({
  butt:false,
  ice:true
});
