// stripe-webhook: a completed Stripe Checkout (test mode) becomes a row in
// public.districts. Realtime then raises a gold tower on every screen.
import { createClient } from "jsr:@supabase/supabase-js@2";

const enc = new TextEncoder();

async function verify(payload: string, header: string, secret: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = parts["t"];
  const v1 = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || v1.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${payload}`));
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return v1.some((s) => s.length === hex.length && s === hex);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secret) return new Response("webhook secret not configured", { status: 500 });

  const payload = await req.text();
  const ok = await verify(payload, req.headers.get("stripe-signature") ?? "", secret);
  if (!ok) return new Response("bad signature", { status: 400 });

  const event = JSON.parse(payload);
  if (event.type !== "checkout.session.completed") return Response.json({ received: true, ignored: event.type });

  const s = event.data.object;
  const name = String(s.client_reference_id || s.customer_details?.name || "Anonymous patron").slice(0, 40);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // Idempotent: Stripe retries land on the unique stripe_session and are ignored.
  const { error } = await supabase.from("districts").upsert(
    { sponsor_name: name, amount_cents: s.amount_total ?? 500, stripe_session: s.id },
    { onConflict: "stripe_session", ignoreDuplicates: true },
  );
  if (error) return new Response(error.message, { status: 500 });
  return Response.json({ received: true });
});
