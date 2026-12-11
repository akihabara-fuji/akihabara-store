"use strict";
/* Hook layanan di artikel: otomatis dari isi, bisa diganti atau dimatikan per artikel; tanggal rekomendasi tersimpan. */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const express = require("express");

async function setup(posts) {
  process.env.ACAD_URL = "https://akademik.test"; process.env.SITE_URL = "https://nextaja.test";
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "blog-hook-"));
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  fs.writeFileSync(path.join(root, "data", "blog.json"), JSON.stringify({ posts }));
  const app = express(); app.use(express.json());
  const blog = require("../blog-akun")({ app, express, requireAdmin: (q, r, n) => n(), sameOrigin: () => true, getCookie: () => "", SECURE_COOKIE: false, ROOT: root, SITE: "https://akademik.test", getSettings: () => ({}) });
  app.use((req, res) => blog.notFound(req, res));
  const srv = app.listen(0);
  return { srv, base: "http://127.0.0.1:" + srv.address().port };
}
const iso = new Date(Date.UTC(2026, 9, 20, 5)).toISOString();
const mk = (id, title, extra = {}) => ({ id, slug: "s-" + id, title, excerpt: "Ringkasan.", body: "## Isi\n\nParagraf.", topic: "study", status: "published", tags: [], createdAt: iso, updatedAt: iso, publishedAt: iso, ...extra });
const get = async (t, slug) => (await fetch(t.base + "/blog/" + slug)).text();

test("hook otomatis mengikuti isi artikel, ada di atas dan di samping", async () => {
  const t = await setup([mk("a", "Cara Menghindari Plagiarisme UT"), mk("b", "Panduan Metopen UT untuk Pemula")]);
  try {
    const a = await get(t, "s-a"), b = await get(t, "s-b");
    assert.ok(a.includes('class="ax-hook"') && a.includes('href="/audit"') && a.includes("ax-hook-side"));
    assert.ok(b.includes("metopen_paket"));
  } finally { t.srv.close(); }
});


