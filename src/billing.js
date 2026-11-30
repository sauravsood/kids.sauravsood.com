// Trace's subscription: a free trial that starts when a family first signs in
// (once billing is switched on), then $1.99 a month through Stripe Checkout.
//
// Billing is off until the secret STRIPE_SECRET_KEY is set on the Worker:
// until then everyone has every animal ("free"). With it on, each grown-up
// account (the whole family) is in one of these plans:
//
//   trial  every animal, until TRIAL_DAYS have passed since the trial began or
//          TRIAL_MINUTES of Trace time have been used, whichever comes first
//   paid   a Stripe subscription that is active, trialing or past_due
//   ended  only the STARTER_ANIMALS (ids from animals.js / letters.js), so
//          Trace never shuts completely; drawings stay viewable in History
//
// The limits are vars in wrangler.jsonc. Empty TRIAL_MINUTES = no minute cap.
// Grown-ups listed in the secret FREE_EMAILS (comma separated) are always paid.
//
// Payment state comes back three ways, so a missed webhook never loses a
// payment: /api/billing/confirm after Checkout returns, the Stripe webhook
// (/api/billing/webhook, needs STRIPE_WEBHOOK_SECRET), and a check with Stripe
// whenever a paid period has run out (at most once an hour).

export const BILLING_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS billing (
     user_id INTEGER PRIMARY KEY,
     trial_started_at INTEGER NOT NULL,
     trial_seconds INTEGER NOT NULL DEFAULT 0,
     customer_id TEXT,
     subscription_id TEXT,
     status TEXT,
     period_end INTEGER,
     checked_at INTEGER,
     updated_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS billing_by_customer ON billing (customer_id)`,
];

const PAID = new Set(["active", "trialing", "past_due"]);
const DAY_MS = 86400000;

export const billingOn = (env) => !!env.STRIPE_SECRET_KEY;

function limits(env) {
  const days = Number(env.TRIAL_DAYS);
  const minutes = Number(env.TRIAL_MINUTES);
  return {
    days: days > 0 ? days : 7,
    seconds: env.TRIAL_MINUTES && minutes > 0 ? Math.round(minutes * 60) : null,
    starter: String(env.STARTER_ANIMALS || "").split(",").map((s) => s.trim()).filter(Boolean),
  };
}

function price(env) {
  const cents = Number(env.PRICE_CENTS) || 199;
  const currency = (env.PRICE_CURRENCY || "usd").toLowerCase();
  const label = new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  return { cents, currency, label: `${label}/month` };
}

function freeEmail(env, email) {
  if (!email || !env.FREE_EMAILS) return false;
  return String(env.FREE_EMAILS).toLowerCase().split(/[\s,]+/).includes(String(email).toLowerCase());
}

async function billingRow(env, parentId) {
  let row = await env.DB.prepare("SELECT * FROM billing WHERE user_id = ?").bind(parentId).first();
  if (!row) {
    const now = Date.now();
    await env.DB.prepare("INSERT OR IGNORE INTO billing (user_id, trial_started_at, updated_at) VALUES (?, ?, ?)")
      .bind(parentId, now, now).run();
    row = await env.DB.prepare("SELECT * FROM billing WHERE user_id = ?").bind(parentId).first();
  }
  return row;
}

// What this family can use in Trace, for /api/me.
export async function access(env, parentId, email) {
  if (!billingOn(env)) return { plan: "free" };
  const { label } = price(env);
  if (freeEmail(env, email)) return { plan: "paid", price: label };
  const lim = limits(env);
  let row = await billingRow(env, parentId);
  const now = Date.now();
  if (row.subscription_id && PAID.has(row.status) && row.period_end && row.period_end < now
      && (!row.checked_at || row.checked_at < now - 3600_000)) {
    // The paid period is over: ask Stripe whether it renewed.
    try {
      const sub = await stripe(env, "GET", `subscriptions/${row.subscription_id}`);
      await saveSubscription(env, parentId, sub);
      row = await billingRow(env, parentId);
    } catch (err) {
      console.error("Stripe check failed", err);
      await env.DB.prepare("UPDATE billing SET checked_at = ? WHERE user_id = ?").bind(now, parentId).run();
    }
  }
  const manage = !!row.customer_id;
  if (row.subscription_id && PAID.has(row.status)) {
    return { plan: "paid", price: label, manage, renewsAt: row.period_end || null };
  }
  const trialEndsAt = row.trial_started_at + lim.days * DAY_MS;
  const trialSecondsLeft = lim.seconds === null ? null : Math.max(0, lim.seconds - row.trial_seconds);
  if (now < trialEndsAt && (trialSecondsLeft === null || trialSecondsLeft > 0)) {
    return { plan: "trial", price: label, manage, trialEndsAt, trialSecondsLeft, starter: lim.starter };
  }
  return { plan: "ended", price: label, manage, starter: lim.starter };
}

// Trace time counts against the trial minutes (the whole family's).
export function countTrialTime(env, parentId, seconds) {
  if (!billingOn(env)) return null;
  return env.DB.prepare("UPDATE billing SET trial_seconds = trial_seconds + ? WHERE user_id = ?").bind(seconds, parentId);
}

// ---------- Routes ----------

// /api/billing/* for a signed-in grown-up. Returns null for other paths.
export async function handleBilling(request, env, url, user, reply) {
  const path = url.pathname;
  if (request.method !== "POST") return null;
  if (!billingOn(env)) return reply({ error: "Billing isn't set up" }, 503);
  const parentId = user.parentId;
  const row = await billingRow(env, parentId);
  const origin = url.origin;

  if (path === "/api/billing/checkout") {
    const p = price(env);
    const lim = limits(env);
    const params = {
      mode: "subscription",
      client_reference_id: String(parentId),
      success_url: `${origin}/trace/?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/trace/`,
      line_items: [env.STRIPE_PRICE_ID
        ? { price: env.STRIPE_PRICE_ID, quantity: 1 }
        : { quantity: 1, price_data: { currency: p.currency, unit_amount: p.cents, recurring: { interval: "month" }, product_data: { name: "Trace" } } }],
      metadata: { account: String(parentId) },
      subscription_data: { metadata: { account: String(parentId) } },
      allow_promotion_codes: "true",
    };
    if (row.customer_id) params.customer = row.customer_id;
    else if (user.email && !/privaterelay\.appleid\.com$/i.test(user.email)) params.customer_email = user.email;
    // Paying during the trial: the first charge waits until the trial would
    // have ended (Stripe needs that to be at least 48 hours away).
    const trialEnd = row.trial_started_at + lim.days * DAY_MS;
    const minutesLeft = lim.seconds === null || row.trial_seconds < lim.seconds;
    if (minutesLeft && trialEnd - Date.now() > 49 * 3600_000 && !row.subscription_id) {
      params.subscription_data.trial_end = Math.floor(trialEnd / 1000);
    }
    const session = await stripe(env, "POST", "checkout/sessions", params);
    return reply({ url: session.url });
  }

  // Back from Checkout with ?paid=<session id>: record it straight away.
  if (path === "/api/billing/confirm") {
    const { session: id } = await request.json().catch(() => ({}));
    if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(String(id || ""))) return reply({ error: "Bad session" }, 400);
    const session = await stripe(env, "GET", `checkout/sessions/${id}?expand[]=subscription`);
    if (String(session.client_reference_id) !== String(parentId)) return reply({ error: "Not this account" }, 403);
    if (session.subscription && typeof session.subscription === "object") {
      await saveSubscription(env, parentId, session.subscription);
    }
    return reply({ ok: true });
  }

  // Stripe's own page for changing the card or cancelling.
  if (path === "/api/billing/portal") {
    if (!row.customer_id) return reply({ error: "No subscription yet" }, 404);
    const portal = await stripe(env, "POST", "billing_portal/sessions", { customer: row.customer_id, return_url: `${origin}/trace/` });
    return reply({ url: portal.url });
  }
  return null;
}

// POST /api/billing/webhook from Stripe (no session; signed instead).
// Events to send: checkout.session.completed, customer.subscription.created,
// customer.subscription.updated, customer.subscription.deleted.
export async function handleWebhook(request, env, reply) {
  if (!env.STRIPE_WEBHOOK_SECRET || !billingOn(env)) return reply({ error: "Not set up" }, 503);
  const payload = await request.text();
  if (!(await validSignature(payload, request.headers.get("Stripe-Signature"), env.STRIPE_WEBHOOK_SECRET))) {
    return reply({ error: "Bad signature" }, 400);
  }
  const event = JSON.parse(payload);
  const obj = event.data && event.data.object;
  if (event.type === "checkout.session.completed" && obj.subscription) {
    const parentId = Number(obj.client_reference_id);
    if (parentId > 0) {
      const sub = await stripe(env, "GET", `subscriptions/${obj.subscription}`);
      await saveSubscription(env, parentId, sub);
    }
  } else if (event.type && event.type.startsWith("customer.subscription.")) {
    let parentId = Number(obj.metadata && obj.metadata.account);
    if (!(parentId > 0)) {
      const row = await env.DB.prepare("SELECT user_id FROM billing WHERE customer_id = ?").bind(obj.customer).first();
      parentId = row && row.user_id;
    }
    if (parentId > 0) await saveSubscription(env, parentId, obj);
  }
  return reply({ received: true });
}

async function saveSubscription(env, parentId, sub) {
  // Newer Stripe API versions keep the period on the subscription's items.
  const item = sub.items && sub.items.data && sub.items.data[0];
  const end = sub.current_period_end || (item && item.current_period_end) || sub.trial_end || null;
  const customer = typeof sub.customer === "object" && sub.customer ? sub.customer.id : sub.customer;
  const now = Date.now();
  await billingRow(env, parentId);
  await env.DB.prepare(
    `UPDATE billing SET customer_id = ?, subscription_id = ?, status = ?, period_end = ?, checked_at = ?, updated_at = ?
     WHERE user_id = ?`)
    .bind(customer || null, sub.id, sub.status, end ? end * 1000 : null, now, now, parentId).run();
}

// ---------- Stripe ----------

async function stripe(env, method, path, params) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: params ? formEncode(params).toString() : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${(data.error && data.error.message) || "error"}`);
  return data;
}

// Stripe's form encoding: { a: { b: [ { c: 1 } ] } } -> a[b][0][c]=1
export function formEncode(value, prefix = "", out = new URLSearchParams()) {
  for (const [key, v] of Object.entries(value)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (v === null || v === undefined) continue;
    if (typeof v === "object") formEncode(v, name, out);
    else out.append(name, String(v));
  }
  return out;
}

// Stripe-Signature: t=<time>,v1=<hex hmac of "<time>.<payload>">
export async function validSignature(payload, header, secret, now = Date.now()) {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.split("="));
  const t = parts.find(([k]) => k === "t");
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(now / 1000 - Number(t[1])) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t[1]}.${payload}`));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((s) => s.length === hex.length && timingSafe(s, hex));
}

function timingSafe(a, b) {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
