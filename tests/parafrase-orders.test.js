"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { boot, docx, jpg } = require("./pf-helper");






test("QRIS: unggah admin, tersaji publik, jalur berkas tidak bocor", async () => {
  const t = await boot();
  try {
    assert.strictEqual((await fetch(t.base + "/ms/parafrase/qris")).status, 404);
    const fd = new FormData(); fd.append("qris", new Blob([await jpg(30)]), "q.jpg");
    assert.strictEqual((await fetch(t.base + "/ms/admin/parafrase/qris", { method: "POST", body: fd, headers: t.H })).status, 401);
    t.setAdmin(true);
    assert.strictEqual((await fetch(t.base + "/ms/admin/parafrase/qris", { method: "POST", body: fd, headers: t.H })).status, 200);
    const r = await fetch(t.base + "/ms/parafrase/qris"); assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get("content-type"), "image/png");
    const cfg = await (await fetch(t.base + "/ms/public-config")).json();
    assert.strictEqual(cfg.has_qris, true); assert.ok(!JSON.stringify(cfg).includes("qris.png"));
  } finally { t.srv.close(); }
});
