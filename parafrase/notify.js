/* Kotak keluar WhatsApp. Pesan selalu dicatat dulu (wa_outbox), lalu dikirim lewat bot bila PARAFRASE_WA_WEBHOOK diatur.
   Kontrak webhook: POST JSON {to:"628...", text:"..."} dengan header Authorization: Bearer <PARAFRASE_WA_SECRET>; balasan 2xx = terkirim.
   Tanpa webhook, pesan berstatus "manual": admin bisa membukanya lewat tautan wa.me dari panel. */
"use strict";

module.exports = function createNotifier({ db, settings, fetchImpl }) {
  const doFetch = fetchImpl || (typeof fetch === "function" ? fetch : null);
  const hook = () => process.env.PARAFRASE_WA_WEBHOOK || "";

  function enqueue({ orderId, to, kind, text, dedupe, now = Date.now() }) {
    const key = dedupe || null;
    try {
      db.prepare("INSERT INTO wa_outbox(order_id,to_number,kind,text,status,dedupe_key,created_at) VALUES(?,?,?,?,?,?,?)")
        .run(orderId || null, to, kind, text, hook() ? "queued" : "manual", key, now);
      return true;
    } catch (e) { if (/UNIQUE/.test(String(e.message))) return false; throw e; }
  }

  async function flush(now = Date.now()) {
    const url = hook(); if (!url || !doFetch) return 0;
    const rows = db.prepare("SELECT * FROM wa_outbox WHERE status='queued' AND attempts<5 ORDER BY id LIMIT 20").all();
    let sent = 0;
    for (const r of rows) {
      try {
        const res = await doFetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + (process.env.PARAFRASE_WA_SECRET || "") }, body: JSON.stringify({ to: r.to_number, text: r.text }), signal: AbortSignal.timeout(15000) });
        if (!res.ok) throw new Error("HTTP " + res.status);
        db.prepare("UPDATE wa_outbox SET status='sent', attempts=attempts+1, sent_at=?, last_error=NULL WHERE id=?").run(now, r.id); sent++;
      } catch (e) {
        db.prepare("UPDATE wa_outbox SET attempts=attempts+1, last_error=?, status=CASE WHEN attempts+1>=5 THEN 'failed' ELSE 'queued' END WHERE id=?").run(String(e.message).slice(0, 200), r.id);
      }
    }
    return sent;
  }

  const site = () => (process.env.ACAD_URL || process.env.SITE_URL || "https://catatanakademik.com").replace(/\/+$/, "");
  const link = o => `${site()}${process.env.ACAD_URL ? "" : "/ruangakademikut"}/pesanan/${o.public_token}`;
  /* Hanya dua pesan ke pelanggan: yang butuh tindakan (bukti bayar ditolak) dan hasil selesai. Status lain terlihat di tautan pesanan. */
  const days = cfg => Math.max(1, Math.round((cfg.retention_hours || 720) / 24));
  const T = {
    ditolak: o => `Halo, bukti bayar pesanan ${o.id} belum bisa diverifikasi (${o.reject_reason || "tidak sesuai"}). Silakan unggah bukti yang benar di: ${link(o)}`,
    diterima: o => `Halo, file dan pembayaran pesanan ${o.id} sudah kami terima dan masuk antrean. Pantau statusnya di: ${link(o)}`,
    dikerjakan: o => `Pesanan ${o.id} sekarang sedang dikerjakan admin. Kami kabari lagi begitu selesai. Status: ${link(o)}`,
    selesai: (o, cfg) => `Pesanan ${o.id} sudah selesai! Unduh hasilnya di: ${link(o)} . File dihapus otomatis ${o.doc_type === "layanan" ? Math.max(1, Math.round((cfg.retention_hours || 24) / 24)) : days(cfg)} hari setelah diunggah, jadi segera unduh. Ada revisi? Hubungi admin (nomor di bawah).\n\nTerima kasih sudah memakai Catatan Akademik. Jangan lupa follow Instagram https://instagram.com/catatanakademikut dan TikTok https://www.tiktok.com/@catatanakademik ya.`,
  };
  const footer = cfg => cfg.admin_wa_number ? `\n\nPesan otomatis, mohon tidak dibalas ke nomor ini. Pertanyaan atau revisi? Hubungi admin: https://wa.me/${cfg.admin_wa_number}` : `\n\nPesan otomatis, mohon tidak dibalas ke nomor ini.`;
  function send(kind, o, now = Date.now()) {
    const cfg = settings.getAll();
    return enqueue({ orderId: o.id, to: o.wa_number, kind, text: T[kind](o, cfg) + footer(cfg), dedupe: `${o.id}:${kind}:${o.revision_no || 0}`, now });
  }
  return { enqueue, flush, send, hookConfigured: () => !!hook() };
};
