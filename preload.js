const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("asu", {
  getConfig: () => ipcRenderer.invoke("asu:get-config"),
  saveConfig: (cfg) => ipcRenderer.invoke("asu:save-config", cfg),
  provisionStationTunnel: () => ipcRenderer.invoke("asu:provision-station-tunnel"),
getStationIdentity: () => ipcRenderer.invoke("asu:get-station-identity"),

  getButtInstallerUrl: () => ipcRenderer.invoke("asu:get-butt-installer-url"),

  getBillingInfo: () => ipcRenderer.invoke("asu:get-billing-info"),
  getCheckoutUrl: () => ipcRenderer.invoke("asu:get-checkout-url"),
  getTransferContext: () => ipcRenderer.invoke("asu:get-transfer-context"),
createMigrationKey: () => ipcRenderer.invoke("asu:create-migration-key"),
claimMigration: (args) => ipcRenderer.invoke("asu:claim-migration", args),
  getUrls: () => ipcRenderer.invoke("asu:get-urls"),
  getLanIp: () => ipcRenderer.invoke("asu:get-lan-ip"),
  copyText: (t) => ipcRenderer.invoke("asu:copy-text", String(t ?? "")),

  // NOTE: BUTT 情報
  getButtInfo: () => ipcRenderer.invoke("asu:get-butt-info"),

  // Trial: first listener check trigger
  trialStartIfNeeded: (meta) => ipcRenderer.invoke("asu:trial-start-if-needed", meta),
getAnalyticsSummary: () => ipcRenderer.invoke("asu:get-analytics-summary"),

  getStatus: () => ipcRenderer.invoke("asu:get-status"),
    getTunnelState: () => ipcRenderer.invoke("asu:get-tunnel-state"),
openExternal: (url) => ipcRenderer.invoke("asu:open-external", url),
  quit: () => ipcRenderer.invoke("asu:quit"),
});

// --- asuTunnel (file-based, no main.js required) ---
(() => {
  try {
    const { contextBridge, clipboard } = require('electron');
    const fs = require('fs');
    const path = require('path');

    const statePath = path.join(process.cwd(), 'runtime', 'tunnel', 'state.json');

    function readState() {
      try {
        const txt = fs.readFileSync(statePath, 'utf-8');
        return JSON.parse(txt);
      } catch (e) {
        return { status: 'none', error: String(e && e.message ? e.message : e) };
      }
    }

    function copyPublicUrl() {
      const st = readState();
      const url = st && st.publicUrl;
      if (!url) return false;
      clipboard.writeText(url);
      return true;
    }

    contextBridge.exposeInMainWorld('asuTunnel', {
      getState: () => readState(),
      copyPublicUrl: () => copyPublicUrl(),
      getPublicUrl: () => (readState().publicUrl || null),
    });
    console.log("[asuTunnel] exposed OK");

    // Optional debug (safe):
    // console.log('[asuTunnel] exposed');
  } catch (e) {
    // preload should never crash the app because of tunnel UI
    // console.error('[asuTunnel] failed to expose', e);
  }
})();

// --- asuTunnel (DIRECT attach; works even without contextBridge) ---
(() => {
  try {
    const fs = require('fs');
    const path = require('path');
    const { clipboard } = require('electron');

    const statePath = path.join(process.cwd(), 'runtime', 'tunnel', 'state.json');

    function readState() {
      try {
        const txt = fs.readFileSync(statePath, 'utf-8');
        return JSON.parse(txt);
      } catch (e) {
        return { status: 'none', error: String(e && e.message ? e.message : e) };
      }
    }

    function copyPublicUrl() {
      const st = readState();
      const url = st && st.publicUrl;
      if (!url) return false;
      clipboard.writeText(url);
      return true;
    }

    // 既にあれば上書きしない（安全）
    if (!window.asuTunnel) {
      window.asuTunnel = {
        getState: () => readState(),
        getPublicUrl: () => (readState().publicUrl || null),
        copyPublicUrl: () => copyPublicUrl(),
      };
    }
  } catch (e) {
    // do nothing
  }
})();

// ---- tunnel probe (one-shot) ----
setTimeout(async () => {
  try {
    const st = await ipcRenderer.invoke("asu:get-tunnel-state");
    console.log("[preload][tunnel-state]", JSON.stringify(st));
  } catch (e) {
    console.log("[preload][tunnel-state] error", String(e));
  }
}, 800);
