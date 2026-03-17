import Stripe from "stripe";

export interface Env {
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;

  STRIPE_PRICE_ID_7000_JPY: string;
  STRIPE_PRICE_ID_11000_JPY: string;
  STRIPE_PRICE_ID_15000_JPY: string;
  STRIPE_PRICE_ID_19000_JPY: string;
  STRIPE_PRICE_ID_23000_JPY: string;
  STRIPE_PRICE_ID_27000_JPY: string;
  STRIPE_PRICE_ID_30000_JPY: string;

  STRIPE_SUCCESS_URL: string;
  STRIPE_CANCEL_URL: string;

  BILLING_KV: KVNamespace;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    },
  });
}

function text(s: string, status = 200): Response {
  return new Response(s, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    },
  });
}

function getArcPriceJPYFromJoined(joinedRaw: unknown): number {
  const joined = Math.max(0, Math.floor(Number(joinedRaw || 0) || 0));

  if (joined >= 280) return 30000;
  if (joined >= 240) return 27000;
  if (joined >= 200) return 23000;
  if (joined >= 150) return 19000;
  if (joined >= 100) return 15000;
  if (joined >= 50) return 11000;
  return 7000;
}

function getStripePriceIdForJPY(env: Env, priceJPY: number): string {
  if (priceJPY >= 30000) return env.STRIPE_PRICE_ID_30000_JPY;
  if (priceJPY >= 27000) return env.STRIPE_PRICE_ID_27000_JPY;
  if (priceJPY >= 23000) return env.STRIPE_PRICE_ID_23000_JPY;
  if (priceJPY >= 19000) return env.STRIPE_PRICE_ID_19000_JPY;
  if (priceJPY >= 15000) return env.STRIPE_PRICE_ID_15000_JPY;
  if (priceJPY >= 11000) return env.STRIPE_PRICE_ID_11000_JPY;
  return env.STRIPE_PRICE_ID_7000_JPY;
}

async function markActive(
  env: Env,
  stationId: string,
  eventId?: string,
  plan = "pro",
  priceLockedJPY = 7000
) {
  const key = `station:${stationId}`;
  const payload = {
    status: "active",
    plan,
    priceLockedJPY,
    updatedAt: new Date().toISOString(),
    lastEventId: eventId || null,
  };
  await env.BILLING_KV.put(key, JSON.stringify(payload));
  return payload;
}

async function putMigrationDraft(
  env: Env,
  stationId: string,
  migrationKey: string,
  oldDeviceId: string
) {
  const key = `migration:${migrationKey}`;
  const payload = {
    stationId,
    oldDeviceId,
    createdAt: new Date().toISOString(),
  };
  await env.BILLING_KV.put(key, JSON.stringify(payload), {
    expirationTtl: 60 * 60 * 24,
  });
  return payload;
}

async function getStationBilling(env: Env, stationId: string) {
  const key = `station:${stationId}`;
  const raw = await env.BILLING_KV.get(key);
  if (!raw) {
    return { status: "trial" };
  }
  try {
    return JSON.parse(raw);
  } catch {
    return { status: "trial" };
  }
}

async function handleCheckout(req: Request, env: Env): Promise<Response> {
  if (req.method === "OPTIONS") return text("ok");
  if (req.method !== "POST") return text("Method Not Allowed", 405);

  const body = await req.json().catch(() => null) as any;
  const stationId = body?.stationId;
  const successUrl = body?.successUrl;
  const cancelUrl = body?.cancelUrl;
  if (!stationId || typeof stationId !== "string") {
    return json({ ok: false, error: "stationId required" }, 400);
  }  

  const joined = 0;
  const priceJPY = getArcPriceJPYFromJoined(joined);
  const stripePriceId = getStripePriceIdForJPY(env, priceJPY);

  const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: "2026-02-25.clover",
  });

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: stripePriceId, quantity: 1 }],
    success_url: successUrl || env.STRIPE_SUCCESS_URL,
cancel_url: cancelUrl || env.STRIPE_CANCEL_URL,
    metadata: {
      stationId,
      plan: "pro",
      priceJPY: String(priceJPY),
    },
  });

  return json({ ok: true, url: session.url, id: session.id });
}

async function handleStatus(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const stationId = url.searchParams.get("stationId");
  const deviceId = String(url.searchParams.get("deviceId") || "").trim();
  if (!stationId) return json({ ok: false, error: "stationId required" }, 400);

  const key = `station:${stationId}`;
  const raw = await env.BILLING_KV.get(key);

  if (!raw) {
    return json({ ok: true, stationId, status: "trial" }, 200);
  }

  let data: any = null;
  try {
    data = JSON.parse(raw);
  } catch (_) {}

  const savedDeviceId = String(data?.deviceId || "").trim();

  if (savedDeviceId && deviceId && savedDeviceId !== deviceId) {
    return json({
      ok: true,
      stationId,
      status: "blocked",
      reason: "device_mismatch",
      plan: data?.plan || null,
      priceLockedJPY: data?.priceLockedJPY || null,
      updatedAt: data?.updatedAt || null,
    }, 200);
  }

  return json({
    ok: true,
    stationId,
    status: data?.status || "trial",
    plan: data?.plan || null,
    priceLockedJPY: data?.priceLockedJPY || null,
    updatedAt: data?.updatedAt || null,
  }, 200);
}

async function handleMigrationCreate(req: Request, env: Env): Promise<Response> {
  if (req.method !== "POST") return text("Method Not Allowed", 405);

  const body = await req.json().catch(() => null) as any;

  const stationId = String(body?.stationId || "").trim();
  const deviceId = String(body?.deviceId || "").trim();

  if (!stationId) {
    return json({ ok: false, error: "stationId required" }, 400);
  }

  if (!deviceId) {
    return json({ ok: false, error: "deviceId required" }, 400);
  }

  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  function block(n: number) {
    let s = "";
    for (let i = 0; i < n; i++) {
      s += chars[Math.floor(Math.random() * chars.length)];
    }
    return s;
  }

  const migrationKey = `ARC-${block(4)}-${block(4)}-${block(4)}`;

  await putMigrationDraft(env, stationId, migrationKey, deviceId);

  return json({
    ok: true,
    key: migrationKey
  });
}

async function handleMigrationClaim(req: Request, env: Env): Promise<Response> {
  if (req.method !== "POST") return text("Method Not Allowed", 405);

  const body = await req.json().catch(() => null) as any;

  const stationId = String(body?.stationId || "").trim();
  const migrationKey = String(body?.migrationKey || "").trim();
  const newDeviceId = String(body?.newDeviceId || "").trim();

  if (!stationId) {
    return json({ ok: false, error: "stationId required" }, 400);
  }

  if (!migrationKey) {
    return json({ ok: false, error: "migrationKey required" }, 400);
  }

  if (!newDeviceId) {
    return json({ ok: false, error: "newDeviceId required" }, 400);
  }

  const key = `migration:${migrationKey}`;
  const raw = await env.BILLING_KV.get(key);

  if (!raw) {
    return json({ ok: false, error: "invalid migrationKey" }, 400);
  }

  let data: any = null;

  try {
    data = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "corrupt migration data" }, 400);
  }

  if (String(data.stationId) !== stationId) {
    return json({ ok: false, error: "station mismatch" }, 400);
  }

  const billing = await getStationBilling(env, stationId);

  const nextBilling = {
    ...billing,
    deviceId: newDeviceId,
    migratedAt: new Date().toISOString(),
    migratedFromDeviceId: String(data?.oldDeviceId || ""),
    updatedAt: new Date().toISOString(),
  };

  await env.BILLING_KV.put(
    `station:${stationId}`,
    JSON.stringify(nextBilling)
  );

  await env.BILLING_KV.delete(key);

  return json({
    ok: true,
    stationId,
    billing: nextBilling
  });  
}
async function handleWebhook(req: Request, env: Env): Promise<Response> {
  if (req.method === "OPTIONS") return text("ok");
  if (req.method !== "POST") return text("Method Not Allowed", 405);

  const sig = req.headers.get("stripe-signature");
  if (!sig) return text("Missing stripe-signature", 400);

  // ✅ 署名検証に raw body が必要
  const bodyText = await req.text();

const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: "2026-02-25.clover",
});

 let event: Stripe.Event;
try {
  event = await stripe.webhooks.constructEventAsync(
    bodyText,
    sig,
    env.STRIPE_WEBHOOK_SECRET
  );
} catch (e: any) {
  return text(`Webhook signature verification failed: ${e?.message || e}`, 400);
}

  // ✅ 最短の再送耐性：event.id をKVで1回処理にする
  const eventKey = `event:${event.id}`;
  const already = await env.BILLING_KV.get(eventKey);
  if (already) return text("OK (duplicate)", 200);
  await env.BILLING_KV.put(eventKey, "1", { expirationTtl: 60 * 60 * 24 * 30 });

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const stationId = session?.metadata?.stationId;

    if (!stationId) return text("Missing stationId in metadata", 400);

    const plan = String(session?.metadata?.plan || "pro");
    const priceLockedJPY = Number(session?.metadata?.priceJPY || 7000) || 7000;

    await markActive(env, stationId, event.id, plan, priceLockedJPY);
    return text("OK", 200);
  }

  // 今回は最短：他イベントは無視
  return text("OK (ignored)", 200);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (req.method === "OPTIONS") return text("ok");

if (url.pathname === "/healthz") return text("OK");
if (url.pathname === "/api/checkout") return handleCheckout(req, env);
if (url.pathname === "/api/status") return handleStatus(req, env);
if (url.pathname === "/api/migration/create") return handleMigrationCreate(req, env);
if (url.pathname === "/api/migration/claim") return handleMigrationClaim(req, env);
if (url.pathname === "/api/webhook") return handleWebhook(req, env);
return text("Not Found", 404);
  },
};
