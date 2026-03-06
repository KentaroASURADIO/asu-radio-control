import Stripe from "stripe";

type Env = {
  STRIPE_SECRET_KEY: string;          // wrangler secret
  STRIPE_PRICE_ID_PHASE1_JPY: string; // wrangler vars
  STRIPE_SUCCESS_URL?: string;
  STRIPE_CANCEL_URL?: string;
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    try {
      if (url.pathname === "/healthz") {
        return json({ ok: true, ts: Date.now() }, 200, corsHeaders(request));
      }

      if (url.pathname === "/api/checkout" && request.method === "POST") {
        const body = await safeJson(request);
        const stationId = String(body?.stationId ?? "").trim();
        if (!stationId) {
          return json({ ok: false, error: "missing stationId" }, 400, corsHeaders(request));
        }

        if (!env.STRIPE_SECRET_KEY) {
          return json({ ok: false, error: "missing STRIPE_SECRET_KEY" }, 500, corsHeaders(request));
        }
        if (!env.STRIPE_PRICE_ID_PHASE1_JPY) {
          return json({ ok: false, error: "missing STRIPE_PRICE_ID_PHASE1_JPY" }, 500, corsHeaders(request));
        }

        const stripe = new Stripe(env.STRIPE_SECRET_KEY, { apiVersion: "2024-06-20" });

        const session = await stripe.checkout.sessions.create({
          mode: "subscription",
          client_reference_id: stationId,
          line_items: [{ price: env.STRIPE_PRICE_ID_PHASE1_JPY, quantity: 1 }],
          success_url: env.STRIPE_SUCCESS_URL ?? "https://example.com/success",
          cancel_url: env.STRIPE_CANCEL_URL ?? "https://example.com/cancel",
        });

        return json({ ok: true, url: session.url, mode: "stripe" }, 200, corsHeaders(request));
      }

      return json({ ok: false, error: "not_found" }, 404, corsHeaders(request));
    } catch (e: any) {
      return json(
        { ok: false, error: "internal_error", detail: String(e?.message ?? e) },
        500,
        corsHeaders(request)
      );
    }
  },
} satisfies ExportedHandler<Env>;

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") ?? "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Max-Age": "86400",
  };
}

function json(obj: any, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra },
  });
}

async function safeJson(req: Request) {
  const ct = req.headers.get("content-type") || "";
  if (!ct.includes("application/json")) return {};
  return await req.json();
}