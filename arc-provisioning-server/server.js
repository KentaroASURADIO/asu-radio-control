const express = require("express");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "1mb" }));

const PORT = Number(process.env.PORT || 8787);

const ENV = {
  CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN || "",
  CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID || "",
  CLOUDFLARE_ZONE_ID: process.env.CLOUDFLARE_ZONE_ID || "",
  ARC_PUBLIC_SUFFIX: process.env.ARC_PUBLIC_SUFFIX || "asuradiocontrol.live",
  ARC_SERVICE_URL: process.env.ARC_SERVICE_URL || "http://127.0.0.1:8080",
  ARC_PROVISION_SECRET: process.env.ARC_PROVISION_SECRET || ""
};

function assertEnv() {
  const missing = Object.entries(ENV)
    .filter(([k, v]) =>
      ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_ZONE_ID"].includes(k) && !v
    )
    .map(([k]) => k);

  if (missing.length) {
    throw new Error(`Missing required env: ${missing.join(", ")}`);
  }
}

function slugify(input) {
  return String(input || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-")
    .slice(0, 48);
}

function safeStationId(input) {
  return String(input || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
}

function buildHostname(stationName, stationId) {
  const base = slugify(stationName) || "station";
  const sid = safeStationId(stationId) || crypto.randomBytes(4).toString("hex");
  const shortId = sid.slice(0, 8).toLowerCase();
  return `${base}-${shortId}.${ENV.ARC_PUBLIC_SUFFIX}`;
}

function buildTunnelName(stationName, stationId) {
  const base = slugify(stationName) || "station";
  const sid = safeStationId(stationId) || crypto.randomBytes(4).toString("hex");
  const unique = Date.now().toString(36);
  return `arc-${base}-${sid.slice(0, 8)}-${unique}`.slice(0, 63);
}

function jsonError(res, status, message, detail = null) {
  return res.status(status).json({
    ok: false,
    error: message,
    detail
  });
}

async function cfFetch(path, options = {}) {
  const url = `https://api.cloudflare.com/client/v4${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      "Authorization": `Bearer ${ENV.CLOUDFLARE_API_TOKEN}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data || data.success === false) {
    const errorPayload = {
      status: response.status,
      statusText: response.statusText,
      body: data
    };
    throw new Error(`Cloudflare API error: ${JSON.stringify(errorPayload)}`);
  }

  return data.result;
}

async function createTunnel(tunnelName) {
  return cfFetch(`/accounts/${ENV.CLOUDFLARE_ACCOUNT_ID}/cfd_tunnel`, {
    method: "POST",
    body: JSON.stringify({
      name: tunnelName,
      config_src: "cloudflare"
    })
  });
}

async function createDnsRecord(hostname, tunnelId) {
  const list = await cfFetch(
    `/zones/${ENV.CLOUDFLARE_ZONE_ID}/dns_records?type=CNAME&name=${encodeURIComponent(hostname)}`
  );

  const payload = {
    type: "CNAME",
    proxied: true,
    name: hostname,
    content: `${tunnelId}.cfargotunnel.com`
  };

  const existing = Array.isArray(list) ? list[0] : null;

  if (existing && existing.id) {
    return cfFetch(`/zones/${ENV.CLOUDFLARE_ZONE_ID}/dns_records/${existing.id}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    });
  }

  return cfFetch(`/zones/${ENV.CLOUDFLARE_ZONE_ID}/dns_records`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

async function deleteTunnel(tunnelId) {
  try {
    await cfFetch(`/accounts/${ENV.CLOUDFLARE_ACCOUNT_ID}/cfd_tunnel/${tunnelId}`, {
      method: "DELETE"
    });
  } catch (err) {
    console.error("rollback deleteTunnel failed:", err.message);
  }
}

function requireProvisionSecret(req, res, next) {
  if (!ENV.ARC_PROVISION_SECRET) return next();

  const header = req.header("x-arc-provision-secret") || "";
  if (header !== ENV.ARC_PROVISION_SECRET) {
    return jsonError(res, 401, "unauthorized");
  }
  next();
}

app.get("/healthz", (_req, res) => {
  res.json({
    ok: true,
    service: "arc-provisioning-server"
  });
});

app.post("/provision", requireProvisionSecret, async (req, res) => {
  const stationName = String(req.body?.stationName || "").trim();
  const stationId = safeStationId(req.body?.stationId || "");
  const requestedServiceUrl = String(req.body?.serviceUrl || "").trim();
  const serviceUrl = requestedServiceUrl || ENV.ARC_SERVICE_URL;

  if (!stationName) {
    return jsonError(res, 400, "stationName is required");
  }
  if (!stationId) {
    return jsonError(res, 400, "stationId is required");
  }
  if (!/^https?:\/\/.+/i.test(serviceUrl)) {
    return jsonError(res, 400, "serviceUrl must start with http:// or https://");
  }

  const hostname = buildHostname(stationName, stationId);
  const tunnelName = buildTunnelName(stationName, stationId);

  let tunnel = null;
  let dns = null;

  try {
    tunnel = await createTunnel(tunnelName);
    dns = await createDnsRecord(hostname, tunnel.id);

    return res.status(201).json({
      ok: true,
      station: {
        stationId,
        stationName
      },
      tunnel: {
        id: tunnel.id,
        name: tunnel.name || tunnelName,
        token: tunnel.token
      },
      public: {
        hostname,
        url: `https://${hostname}`
      },
      dns: {
        id: dns.id,
        type: dns.type,
        name: dns.name,
        content: dns.content,
        proxied: dns.proxied
      },
      runtimeConfig: {
        station: {
          identity: {
            stationId,
            tunnelId: tunnel.id,
            tunnelToken: tunnel.token,
            hostname
          }
        }
      }
    });
  } catch (err) {
    if (tunnel?.id) {
      await deleteTunnel(tunnel.id);
    }
    console.error(err);
    return jsonError(res, 500, "provision failed", err.message);
  }
});

assertEnv();

app.listen(PORT, () => {
  console.log(`ARC provisioning server listening on http://0.0.0.0:${PORT}`);
});
