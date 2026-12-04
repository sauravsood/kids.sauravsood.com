// Trace's subscription: a free trial that starts when a family first signs in
// (once billing is switched on), then $1.99 a month (or a yearly price)
// through Dodo Payments, which sells as merchant of record (it handles tax and
// pays out to India, where Stripe is invite-only).
//
// Billing is off until the secret DODO_API_KEY and the var DODO_PRODUCT_MONTH
// (a subscription product made in the Dodo dashboard) are set on the Worker:
// until then everyone has every animal ("free"). With it on, each grown-up
// account (the whole family) is in one of these plans:
//
//   trial  every animal, until TRIAL_DAYS have passed since the trial began or
//          TRIAL_MINUTES of Trace time have been used, whichever comes first
//   paid   a Dodo subscription that is active or past_due
//   ended  only the STARTER_ANIMALS (ids from animals.js / letters.js), so
//          Trace never shuts completely; drawings stay viewable in History
//
// The limits are vars in wrangler.jsonc. Empty TRIAL_MINUTES = no minute cap.
// Grown-ups listed in the secret FREE_EMAILS (comma separated) are always paid.
//
// Test mode (DODO_MODE not "live"): billing applies only to the grown-ups in
// the secret TEST_EMAILS; every other family stays "free", so real families
// never meet a test checkout. Test-mode state lives in its own table
// (billing_test), so switching to live starts everyone fresh and no test
// subscription carries over as paid.
//
// Payment state comes back three ways, so a missed webhook never loses a
// payment: /api/billing/confirm after checkout returns, the Dodo webhook
// (/api/billing/webhook, needs DODO_WEBHOOK_SECRET), and a check with Dodo
// whenever a paid period has run out (at most once an hour).

export const BILLING_SCHEMA = ["billing", "billing_test"].flatMap((t) => [
  `CREATE TABLE IF NOT EXISTS ${t} (
     user_id INTEGER PRIMARY KEY,
     trial_started_at INTEGER NOT NULL,
     trial_seconds INTEGER NOT NULL DEFAULT 0,
     customer_id TEXT,
     subscription_id TEXT,
     status TEXT,
     period_end INTEGER,
     checked_at INTEGER,
     updated_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS ${t}_by_customer ON ${t} (customer_id)`,
]);

const PAID = new Set(["active", "past_due"]);
const DAY_MS = 86400000;

export const billingOn = (env) => !!(env.DODO_API_KEY && env.DODO_PRODUCT_MONTH);
const live = (env) => env.DODO_MODE === "live";
// Billing everyone can see (the landing page's price line): live mode only.
export const billingPublic = (env) => billingOn(env) && live(env);
const table = (env) => live(env) ? "billing" : "billing_test";
// In test mode, only TEST_EMAILS grown-ups have billing at all.
const billedEmail = (env, email) => live(env) || listed(env.TEST_EMAILS, email);

function limits(env) {
  const days = Number(env.TRIAL_DAYS);
  const minutes = Number(env.TRIAL_MINUTES);
  return {
    days: days > 0 ? days : 7,
    seconds: env.TRIAL_MINUTES && minutes > 0 ? Math.round(minutes * 60) : null,
    starter: String(env.STARTER_ANIMALS || "").split(",").map((s) => s.trim()).filter(Boolean),
  };
}

// Labels only: the amounts charged are the Dodo products' own prices, so
// PRICE_CENTS / YEAR_PRICE_CENTS must match them. The yearly plan shows only
// when DODO_PRODUCT_YEAR is set.
export function price(env) {
  const currency = (env.PRICE_CURRENCY || "usd").toLowerCase();
  const money = (cents) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  const year = env.DODO_PRODUCT_YEAR && Number(env.YEAR_PRICE_CENTS) > 0 ? `${money(Number(env.YEAR_PRICE_CENTS))}/year` : null;
  return { label: `${money(Number(env.PRICE_CENTS) || 199)}/month`, year };
}

function listed(list, email) {
  if (!email || !list) return false;
  return String(list).toLowerCase().split(/[\s,]+/).includes(String(email).toLowerCase());
}

async function billingRow(env, parentId) {
  const t = table(env);
  let row = await env.DB.prepare(`SELECT * FROM ${t} WHERE user_id = ?`).bind(parentId).first();
  if (!row) {
    const now = Date.now();
    await env.DB.prepare(`INSERT OR IGNORE INTO ${t} (user_id, trial_started_at, updated_at) VALUES (?, ?, ?)`)
      .bind(parentId, now, now).run();
    row = await env.DB.prepare(`SELECT * FROM ${t} WHERE user_id = ?`).bind(parentId).first();
  }
  return row;
}

// What this family can use in Trace, for /api/me.
export async function access(env, parentId, email) {
  if (!billingOn(env) || !billedEmail(env, email)) return { plan: "free" };
  const { label, year } = price(env);
  if (live(env) && listed(env.FREE_EMAILS, email)) return { plan: "paid", price: label, priceYear: year };
  const lim = limits(env);
  let row = await billingRow(env, parentId);
  const now = Date.now();
  if (row.subscription_id && PAID.has(row.status) && row.period_end && row.period_end < now
      && (!row.checked_at || row.checked_at < now - 3600_000)) {
    // The paid period is over: ask Dodo whether it renewed.
    try {
      const sub = await dodo(env, "GET", `subscriptions/${row.subscription_id}`);
      await saveSubscription(env, parentId, sub);
      row = await billingRow(env, parentId);
    } catch (err) {
      console.error("Dodo check failed", err);
      await env.DB.prepare(`UPDATE ${table(env)} SET checked_at = ? WHERE user_id = ?`).bind(now, parentId).run();
    }
  }
  const manage = !!row.customer_id;
  if (row.subscription_id && PAID.has(row.status)) {
    return { plan: "paid", price: label, priceYear: year, manage, renewsAt: row.period_end || null };
  }
  const trialEndsAt = row.trial_started_at + lim.days * DAY_MS;
  const trialSecondsLeft = lim.seconds === null ? null : Math.max(0, lim.seconds - row.trial_seconds);
  if (now < trialEndsAt && (trialSecondsLeft === null || trialSecondsLeft > 0)) {
    return { plan: "trial", price: label, priceYear: year, manage, trialEndsAt, trialSecondsLeft, starter: lim.starter };
  }
  return { plan: "ended", price: label, priceYear: year, manage, starter: lim.starter };
}

// Trace time counts against the trial minutes (the whole family's).
export function countTrialTime(env, parentId, seconds) {
  if (!billingOn(env)) return null;
  return env.DB.prepare(`UPDATE ${table(env)} SET trial_seconds = trial_seconds + ? WHERE user_id = ?`).bind(seconds, parentId);
}

// ---------- Routes ----------

// /api/billing/* for a signed-in grown-up. Returns null for other paths.
export async function handleBilling(request, env, url, user, reply) {
  const path = url.pathname;
  if (request.method !== "POST") return null;
  if (!billingOn(env) || !billedEmail(env, user.email)) return reply({ error: "Billing isn't set up" }, 503);
  const parentId = user.parentId;
  const row = await billingRow(env, parentId);
  const origin = url.origin;

  // { every: "month" | "year" } -> Dodo's hosted checkout page.
  if (path === "/api/billing/checkout") {
    const { every } = await request.json().catch(() => ({}));
    const product = every === "year" && env.DODO_PRODUCT_YEAR ? env.DODO_PRODUCT_YEAR : env.DODO_PRODUCT_MONTH;
    const params = {
      product_cart: [{ product_id: product, quantity: 1 }],
      return_url: `${origin}/trace/?paid=1`,
      metadata: { account: String(parentId) },
      feature_flags: { allow_discount_code: true },
      subscription_data: { trial_period_days: checkoutTrialDays(env, row) },
    };
    if (row.customer_id) params.customer = { customer_id: row.customer_id };
    else if (user.email && !/privaterelay\.appleid\.com$/i.test(user.email)) {
      params.customer = { email: user.email, name: user.email.split("@")[0] };
    }
    const session = await dodo(env, "POST", "checkouts", params);
    if (!session.checkout_url) throw new Error("Dodo gave no checkout_url");
    return reply({ url: session.checkout_url });
  }

  // Back from checkout with ?subscription_id=sub_...: record it straight away.
  if (path === "/api/billing/confirm") {
    const { subscription: id } = await request.json().catch(() => ({}));
    if (!/^sub_[A-Za-z0-9_]{6,200}$/.test(String(id || ""))) return reply({ error: "Bad subscription" }, 400);
    const sub = await dodo(env, "GET", `subscriptions/${id}`);
    if (!(await ownedBy(env, sub, parentId, user.email))) return reply({ error: "Not this account" }, 403);
    await saveSubscription(env, parentId, sub);
    return reply({ ok: true });
  }

  // Dodo's customer portal for changing the card or cancelling.
  if (path === "/api/billing/portal") {
    if (!row.customer_id) return reply({ error: "No subscription yet" }, 404);
    const q = new URLSearchParams({ return_url: `${origin}/trace/` });
    const portal = await dodo(env, "POST", `customers/${row.customer_id}/customer-portal/session?${q}`);
    return reply({ url: portal.link });
  }
  return null;
}

// Paying during the trial: the first charge waits for the whole days of trial
// left (if trial minutes are left too), so paying early never costs trial
// time. Otherwise 0, which also overrides any trial set on the Dodo product.
export function checkoutTrialDays(env, row, now = Date.now()) {
  if (row.subscription_id) return 0;
  const lim = limits(env);
  const minutesLeft = lim.seconds === null || row.trial_seconds < lim.seconds;
  const daysLeft = Math.floor((row.trial_started_at + lim.days * DAY_MS - now) / DAY_MS);
  return minutesLeft && daysLeft >= 1 ? daysLeft : 0;
}

// Is this subscription the signed-in family's? Checkout metadata names the
// account; failing that, a customer id already on file or the grown-up's email.
async function ownedBy(env, sub, parentId, email) {
  const account = Number(sub.metadata && sub.metadata.account);
  if (account > 0) return account === parentId;
  const customer = sub.customer && sub.customer.customer_id;
  if (customer) {
    const row = await env.DB.prepare(`SELECT user_id FROM ${table(env)} WHERE customer_id = ?`).bind(customer).first();
    if (row) return row.user_id === parentId;
  }
  return !!(email && sub.customer && String(sub.customer.email).toLowerCase() === String(email).toLowerCase());
}

// POST /api/billing/webhook from Dodo (no session; signed instead, Standard
// Webhooks). Subscribe the endpoint to the subscription.* events. Each event's
// subscription is re-read from Dodo, so what's stored is always Dodo's answer.
export async function handleWebhook(request, env, reply) {
  if (!env.DODO_WEBHOOK_SECRET || !billingOn(env)) return reply({ error: "Not set up" }, 503);
  const payload = await request.text();
  const h = (name) => request.headers.get(name);
  if (!(await validSignature(payload, h("webhook-id"), h("webhook-timestamp"), h("webhook-signature"), env.DODO_WEBHOOK_SECRET))) {
    return reply({ error: "Bad signature" }, 400);
  }
  const event = JSON.parse(payload);
  const id = event.data && event.data.subscription_id;
  if (String(event.type || "").startsWith("subscription.") && id) {
    const sub = await dodo(env, "GET", `subscriptions/${id}`);
    let parentId = Number(sub.metadata && sub.metadata.account);
    if (!(parentId > 0)) {
      const customer = sub.customer && sub.customer.customer_id;
      const row = customer && await env.DB.prepare(`SELECT user_id FROM ${table(env)} WHERE customer_id = ?`).bind(customer).first();
      parentId = row && row.user_id;
    }
    if (parentId > 0) await saveSubscription(env, parentId, sub);
    else console.error("Dodo webhook: no account for", id);
  }
  return reply({ received: true });
}

async function saveSubscription(env, parentId, sub) {
  // next_billing_date is the end of the period paid for (or of Dodo's trial).
  const end = sub.next_billing_date ? Date.parse(sub.next_billing_date) : NaN;
  const customer = sub.customer && sub.customer.customer_id;
  const now = Date.now();
  await billingRow(env, parentId);
  await env.DB.prepare(
    `UPDATE ${table(env)} SET customer_id = ?, subscription_id = ?, status = ?, period_end = ?, checked_at = ?, updated_at = ?
     WHERE user_id = ?`)
    .bind(customer || null, sub.subscription_id, sub.status, Number.isFinite(end) ? end : null, now, now, parentId).run();
}

// ---------- Dodo ----------

// DODO_MODE "live" uses live.dodopayments.com; anything else is test mode.
// DODO_API_BASE (local testing only, in .dev.vars) points at a mock instead.
export const dodoBase = (env) => env.DODO_API_BASE || (env.DODO_MODE === "live" ? "https://live.dodopayments.com" : "https://test.dodopayments.com");

async function dodo(env, method, path, params) {
  const res = await fetch(`${dodoBase(env)}/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.DODO_API_KEY}`,
      ...(params ? { "Content-Type": "application/json" } : {}),
    },
    body: params ? JSON.stringify(params) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Dodo ${res.status}: ${data.message || data.code || "error"}`);
  return data;
}

// Standard Webhooks: webhook-signature holds "v1,<base64 HMAC-SHA256>" entries
// (space separated) of "<webhook-id>.<webhook-timestamp>.<payload>", keyed with
// the secret's base64 part after "whsec_".
export async function validSignature(payload, id, timestamp, header, secret, now = Date.now()) {
  if (!id || !timestamp || !header) return false;
  if (!(Math.abs(now / 1000 - Number(timestamp)) <= 300)) return false;
  let raw;
  try { raw = Uint8Array.from(atob(String(secret).replace(/^whsec_/, "")), (c) => c.charCodeAt(0)); } catch { return false; }
  const key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${payload}`));
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return header.split(" ").map((s) => s.split(",")).some(([v, sig]) => v === "v1" && !!sig && sig.length === expected.length && timingSafe(sig, expected));
}

function timingSafe(a, b) {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
