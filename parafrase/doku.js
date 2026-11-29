/* DOKU Checkout: bikin tautan pembayaran (QRIS, VA, e-wallet) dan verifikasi notifikasi (webhook). Kunci disimpan di tabel pay_cfg, tidak pernah dikirim balik ke browser. */
"use strict";
const crypto = require("crypto");
const BASE = { sandbox: "https://api-sandbox.doku.com", production: "https://api.doku.com" };
const sha = b => crypto.createHash("sha256").update(b).digest("base64");
const sig = (secret, { id, reqId, ts, target, digest }) => "HMACSHA256=" + crypto.createHmac("sha256", secret).update(`Client-Id:${id}\nRequest-Id:${reqId}\nRequest-Timestamp:${ts}\nRequest-Target:${target}` + (digest ? `\nDigest:${digest}` : "")).digest("base64");

function store(db) {
  db.exec("CREATE TABLE IF NOT EXISTS pay_cfg (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
  const get = () => { const m = Object.fromEntries(db.prepare("SELECT k,v FROM pay_cfg").all().map(r => [r.k, r.v])); return { enabled: m.enabled === "1", env: m.env === "production" ? "production" : "sandbox", clientId: m.clientId || "", secret: m.secret || "" }; };
  const set = (k, v) => db.prepare("INSERT INTO pay_cfg(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(k, String(v));
  return { get, set, ready: () => { const c = get(); return c.enabled && !!c.clientId && !!c.secret; } };
}

async function createCheckout(cfg, { invoice, amount, name, callbackUrl, dueMin }) {
  const target = "/checkout/v1/payment";
  const body = JSON.stringify({ order: { amount, invoice_number: invoice, callback_url: callbackUrl, auto_redirect: true }, payment: { payment_due_date: dueMin }, customer: { name: String(name || "Pelanggan").slice(0, 60) } });
  const reqId = crypto.randomUUID(), ts = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const r = await fetch(BASE[cfg.env] + target, { method: "POST", headers: { "Content-Type": "application/json", "Client-Id": cfg.clientId, "Request-Id": reqId, "Request-Timestamp": ts, Signature: sig(cfg.secret, { id: cfg.clientId, reqId, ts, target, digest: sha(body) }) }, body, signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({})), url = j && j.response && j.response.payment && j.response.payment.url;
  if (!r.ok || !url) { console.error("[doku] checkout gagal", r.status, JSON.stringify(j).slice(0, 300)); throw Object.assign(new Error("Pembayaran otomatis sedang tidak tersedia. Pakai unggah bukti transfer."), { status: 502 }); }
  return { url };
}

function verifyNotify(cfg, headers, raw, target) {
  const id = headers["client-id"], reqId = headers["request-id"], ts = headers["request-timestamp"], got = String(headers["signature"] || "");
  if (!cfg.secret || !id || !reqId || !ts || id !== cfg.clientId) return false;
  const want = sig(cfg.secret, { id, reqId, ts, target, digest: sha(raw) });
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
module.exports = { store, createCheckout, verifyNotify };
