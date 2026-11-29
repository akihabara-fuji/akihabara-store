/* Cek dan Parafrase Mandiri: modul mandiri. Dipasang dari server.js dengan satu baris:
     require("./parafrase")({ app, express, requireAdmin, ROOT });
   Tidak mengubah rute atau data yang sudah ada. */
"use strict";
const path = require("path");
const { open } = require("./db");
const crypto = require("crypto");
const fs = require("fs");
const { create } = require("./settings");
const mountUploads = require("./uploads");
const mountCards = require("./cards");
const mountSiteImg = require("./siteimg");
const mountUlasan = require("./ulasan");
const mountKonten = require("./konten");
const mountBedahTeks = require("./bedahteks");
const mountPages = require("./pages");
const createTexts = require("./sitetexts");
const mountAudit = require("./audit");
const mountBedah = require("./bedah");
const mountDokumen = require("./dokumen");
const mountLayanan = require("./layanan");
const mountKisi = require("./kisi");
const mountBotApi = require("./botapi");
const mountOrders = require("./orders");
const createTraffic = require("./traffic").create;
const createNotifier = require("./notify");

module.exports = function mount(ctx) {
  const { app, express, requireAdmin, ROOT, sameOrigin, userFrom, users } = ctx;
  const db = ctx.db || open(process.env.PARAFRASE_DB || path.join(ROOT, "data", "parafrase.db"));
  const settings = create(db);

  /* Publik: hanya harga, minimum, jalur cepat, dan kontak. Cache pendek agar perubahan admin cepat terlihat. */
  app.get("/ms/public-config", (req, res) => {
    res.set("Cache-Control", "public, max-age=10");
    res.json(settings.publicConfig());
  });

  /* Admin: lihat dan ubah pengaturan, riwayat perubahan. requireAdmin sudah memeriksa sesi dan asal permintaan. */
  app.get("/ms/admin/parafrase/settings", requireAdmin, (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json({ values: settings.getAll(), log: settings.log(30), fastLane: settings.publicConfig().fast_lane });
  });
  app.put("/ms/admin/parafrase/settings", requireAdmin, express.json({ limit: "8kb" }), (req, res) => {
    try {
      const values = settings.set(req.body && req.body.values, (req.admin && req.admin.name) || "admin");
      res.json({ ok: true, values });
    } catch (e) { res.status(400).json({ error: e.message }); }
  });

  /* Rahasia untuk meng-hash IP (tidak menyimpan IP mentah). Disimpan di data/private. */
  const secretFile = path.join(ROOT, "data", "private", ".parafrase-secret");
  let secret = ""; try { secret = fs.readFileSync(secretFile, "utf8").trim(); } catch {}
  if (secret.length < 32) { fs.mkdirSync(path.dirname(secretFile), { recursive: true }); secret = crypto.randomBytes(32).toString("hex"); fs.writeFileSync(secretFile, secret, { mode: 0o600 }); }

  const texts = createTexts({ db, dir: path.join(__dirname, "pages") });
  const notifier = createNotifier({ db, settings });
  const kisi = mountKisi({ notifier, app, express, db, settings, root: ROOT, sameOrigin: sameOrigin || (() => true), requireAdmin, secret });
  const pages = mountPages({ app, express, texts, settings, kisi });
  mountCards({ app, root: ROOT, requireAdmin });
  mountSiteImg({ app, root: ROOT, requireAdmin });
  mountUlasan({ app, root: ROOT, requireAdmin });
  mountBedahTeks({ app, express, settings });
  mountKonten({ app, express, root: ROOT, requireAdmin, getBlogPosts: () => (app.locals.acadPosts ? app.locals.acadPosts() : []) });
  /* Pelacak: GA4 langsung, atau GTM bila diisi (GTM yang memuat GA4, supaya tidak dihitung dua kali). ID diatur dari admin. */
  app.get("/t.js", (req, res) => {
    const c = settings.getAll(), G = c.ga_id || "", T = c.gtm_id || "";
    res.set({ "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=300" });
    res.send(`(function(){var G=${JSON.stringify(G)},T=${JSON.stringify(T)};if(!G&&!T)return;window.dataLayer=window.dataLayer||[];
function ld(u){var s=document.createElement("script");s.async=true;s.src=u;document.head.appendChild(s)}
function gtag(){dataLayer.push(arguments)}
if(T){dataLayer.push({"gtm.start":Date.now(),event:"gtm.js"});ld("https://www.googletagmanager.com/gtm.js?id="+T)}
else{gtag("js",new Date());gtag("config",G,{anonymize_ip:true});ld("https://www.googletagmanager.com/gtag/js?id="+G)}
function ev(n,p){p=p||{};p.page_path=location.pathname;if(T)dataLayer.push(Object.assign({event:n},p));else gtag("event",n,p)}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href")||"";
if(/wa\\.me\\//.test(h))ev("click_whatsapp",{link_url:h.split("?")[0]});
else if(/\\/(?:ruangakademikut\\/)?(layanan|cek-parafrase-mandiri|audit)(?:[\\/?#]|$)/.test(h))ev("klik_layanan",{link_url:h})},true);})();`);
  });
  /* Verifikasi Google Search Console lewat berkas HTML: admin cukup menempel nama berkas di Pengaturan. */
  app.get(/^\/(google[a-z0-9]{8,40}\.html)$/, (req, res) => {
    const want = settings.get("google_verify_file");
    if (!want || want !== req.params[0]) return res.status(404).end();
    res.type("text/html").send("google-site-verification: " + want);
  });
  const dokumen = mountDokumen({ app, express, db, root: ROOT, requireAdmin });
  const uploads = mountUploads({ library: dokumen, userFrom, app, db, settings, root: ROOT, sameOrigin: sameOrigin || (() => true), secret });
  const orders = mountOrders({ app, express, db, settings, notifier, root: ROOT, sameOrigin: sameOrigin || (() => true), requireAdmin, secret, userFrom });
  mountAudit({ library: dokumen, app, express, db, settings, orders, root: ROOT, sameOrigin: sameOrigin || (() => true), secret, userFrom });
  mountBedah({ library: dokumen, app, express, db, settings, orders, root: ROOT, sameOrigin: sameOrigin || (() => true), secret, requireAdmin, userFrom });
  const traffic = createTraffic(db, { secret });
  /* Tautan pendek grup WhatsApp: /grup?dari=menu|banner|artikel|panduan. Klik dihitung per asal (tanpa IP, tanpa cookie), lalu dialihkan ke tautan di pengaturan. */
  const SRC = new Set(["menu", "banner", "artikel", "panduan", "beranda", "alat", "blog"]);
  /* Panduan terpopuler 30 hari terakhir (dari statistik pengunjung) untuk beranda. */
  app.locals.acadTop = (n = 6) => traffic.summary(30).pages.filter(x => /^\/blog\/[a-z0-9-]+$/.test(x.path)).map(x => ({ slug: x.path.slice(6), views: x.views })).map(x => ({ slug: x.slug, title: typeof app.locals.acadPostTitle === "function" ? app.locals.acadPostTitle(x.slug) : null })).filter(x => x.title).slice(0, n);
  const clickGrup = db.prepare("INSERT INTO pv_day(day,path,views) VALUES(?,?,1) ON CONFLICT(day,path) DO UPDATE SET views=views+1");
  /* Hitung pemakaian alat tanpa menyimpan isian atau identitas: hanya jumlah per hari. Dibatasi 30 kiriman per menit per alamat. */
  const EV = new Set(["kalkulator", "checklist"]), evHit = new Map();
  app.post("/ms/ev", (req, res) => {
    const e = String(req.query.e || ""), ip = String(req.ip || ""), m = Math.floor(Date.now() / 6e4), k = ip + m;
    if (evHit.size > 5000) evHit.clear();
    evHit.set(k, (evHit.get(k) || 0) + 1);
    if (!EV.has(e) || evHit.get(k) > 30 || /bot|crawl|spider|curl|python|headless/i.test(String(req.headers["user-agent"] || ""))) return res.status(204).end();
    try { clickGrup.run(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), "/event/" + e); } catch { /* abaikan */ }
    res.status(204).end();
  });
  app.get(["/grup", "/ruangakademikut/grup"], (req, res) => {
    const url = String(settings.get("update_group_url") || "");
    if (!/^https:\/\/chat\.whatsapp\.com\//.test(url)) return res.redirect(302, "/panduan-maba");
    const ua = String(req.headers["user-agent"] || "");
    if (ua && !/bot|crawl|spider|preview|curl|wget|python|headless/i.test(ua)) {
      const d = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), src = SRC.has(req.query.dari) ? req.query.dari : "lain";
      try { clickGrup.run(d, "/klik-grup/" + src); } catch { /* statistik tidak boleh menghalangi pengunjung */ }
    }
    res.set({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }).redirect(302, url);
  });
  /* Tautan pelacak sosmed: /go/<ig|fb|tt>/<slug> dihitung per platform di statistik, lalu diarahkan ke artikel dengan UTM. */
  const GO = { ig: "instagram", fb: "facebook", tt: "tiktok", li: "linkedin" };
  app.get("/go/:src/:slug", (req, res) => {
    const src = GO[req.params.src], slug = String(req.params.slug || "");
    if (!src || !/^[a-z0-9][a-z0-9-]{0,118}$/.test(slug)) return res.redirect(302, "/blog");
    const ua = String(req.headers["user-agent"] || "");
    if (ua && !/bot|crawl|spider|preview|curl|wget|python|headless/i.test(ua)) {
      const d = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
      try { clickGrup.run(d, "/klik-sosmed/" + src); } catch { /* statistik tidak boleh menghalangi pengunjung */ }
    }
    res.set({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }).redirect(302, `/blog/${slug}?utm_source=${src}&utm_medium=social&utm_campaign=studio`);
  });
  mountBotApi({ app, express, db });
  mountLayanan({ app, express, db, settings, orders, notifier, root: ROOT, sameOrigin: sameOrigin || (() => true), secret, requireAdmin, userFrom });
  const t = setInterval(() => { try { kisi.expire(); } catch {} uploads.purgeExpired().catch(() => {}); orders.expireUnpaid().catch(() => {}); orders.sweepRetention().catch(() => {}); dokumen.purgeExpired().catch(() => {}); }, 10 * 60 * 1000); t.unref();
  const t2 = setInterval(() => { try { kisi.expire(); } catch {} return notifier.flush().catch(() => {}); }, 30 * 1000); t2.unref();

  return { db, settings, uploads, orders, notifier, texts, pages, traffic, kisi };
};
