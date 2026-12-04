import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const supabase = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  : null;

const responseHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin ?? "https://nilsbyikinnebandy.se",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

function jsonResponse(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...responseHeaders(origin), "Content-Type": "application/json" },
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin");
  const localOrigin = origin ? /^http:\/\/localhost:\d+$/.test(origin) : false;
  const approvedOrigin = !origin || localOrigin || origin === "https://nilsbyikinnebandy.se" || origin === "https://www.nilsbyikinnebandy.se";

  if (!approvedOrigin) return jsonResponse({ error: "Origin is not allowed." }, 403, null);
  if (request.method === "OPTIONS") return new Response("ok", { headers: responseHeaders(origin) });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405, origin);
  if (!supabase) return jsonResponse({ error: "Order service is not configured." }, 503, origin);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request." }, 400, origin);
  }

  if (!body || typeof body !== "object") return jsonResponse({ error: "Invalid request." }, 400, origin);
  const input = body as Record<string, unknown>;
  const action = input.action;
  if (action === "cancel" || action === "mark_paid") {
    const orderId = typeof input.orderId === "string" ? input.orderId : "";
    const requestId = typeof input.requestId === "string" ? input.requestId : "";
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(orderId) || !uuidPattern.test(requestId)) return jsonResponse({ error: "Ordern kunde inte hittas." }, 400, origin);

    if (action === "cancel") {
      const { data, error } = await supabase.from("orders")
        .update({ payment_status: "rejected", order_status: "cancelled" })
        .eq("id", orderId).eq("client_request_id", requestId).eq("payment_status", "pending")
        .select("id").maybeSingle();
      if (error) return jsonResponse({ error: "Betalningen kunde inte avbrytas just nu. Försök igen." }, 500, origin);
      if (data) return jsonResponse({ ok: true }, 200, origin);
      const existing = await supabase.from("orders").select("payment_status,order_status")
        .eq("id", orderId).eq("client_request_id", requestId).maybeSingle();
      if (existing.data?.payment_status === "rejected" && existing.data.order_status === "cancelled") return jsonResponse({ ok: true }, 200, origin);
      return jsonResponse({ error: "Ordern kan inte avbrytas eftersom dess betalningsstatus redan har ändrats." }, 409, origin);
    }

    const { data, error } = await supabase.from("orders")
      .update({ customer_marked_paid_at: new Date().toISOString() })
      .eq("id", orderId).eq("client_request_id", requestId).eq("payment_status", "pending")
      .is("customer_marked_paid_at", null).select("id").maybeSingle();
    if (error) return jsonResponse({ error: "Vi kunde inte registrera din betalningsanmälan. Om du redan har swishat ska du inte betala igen." }, 500, origin);
    if (data) return jsonResponse({ ok: true }, 200, origin);
    const existing = await supabase.from("orders").select("payment_status,customer_marked_paid_at")
      .eq("id", orderId).eq("client_request_id", requestId).maybeSingle();
    if (existing.data?.payment_status === "pending" && existing.data.customer_marked_paid_at) return jsonResponse({ ok: true }, 200, origin);
    return jsonResponse({ error: "Ordern kan inte markeras som betald eftersom dess status redan har ändrats." }, 409, origin);
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const items = Array.isArray(input.items) ? input.items : [];

  if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || phone.length < 6 || phone.length > 30 || items.length < 1 || items.length > 50) {
    return jsonResponse({ error: "Kontrollera namn, e-post, mobilnummer och varukorg." }, 400, origin);
  }

  const lines: { id: string; quantity: number; size: string | null }[] = [];
  for (const rawItem of items) {
    if (!rawItem || typeof rawItem !== "object") return jsonResponse({ error: "Varukorgen innehåller en ogiltig vara." }, 400, origin);
    const item = rawItem as Record<string, unknown>;
    if (typeof item.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.id) || typeof item.quantity !== "number" || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99 || (item.size !== undefined && item.size !== null && typeof item.size !== "string")) {
      return jsonResponse({ error: "Varukorgen innehåller en ogiltig vara." }, 400, origin);
    }
    lines.push({ id: item.id, quantity: item.quantity, size: typeof item.size === "string" ? item.size : null });
  }

  const { data, error } = await supabase.rpc("create_merch_order", {
    p_client_request_id: typeof input.requestId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId)
      ? input.requestId
      : crypto.randomUUID(),
    p_customer_name: name,
    p_customer_email: email,
    p_customer_phone: phone,
    p_lines: lines,
  });

  if (error) {
    if (error.message.includes("ITEM_UNAVAILABLE")) return jsonResponse({ error: "En vara har tagit slut eller lagret har ändrats. Uppdatera varukorgen och försök igen." }, 409, origin);
    if (error.code === "22023") return jsonResponse({ error: "Kontrollera produktval och storlekar i varukorgen." }, 400, origin);
    return jsonResponse({ error: "Beställningen kunde inte sparas. Försök igen om en liten stund." }, 500, origin);
  }

  const result = data as { order_id: string; total_sek: number };
  return jsonResponse({ orderId: result.order_id, total: result.total_sek }, 201, origin);
});
