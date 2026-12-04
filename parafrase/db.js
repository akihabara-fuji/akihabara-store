/* Cek dan Parafrase Mandiri: database SQLite + migrasi.
   Berkas: data/parafrase.db (tidak masuk git). Migrasi memakai PRAGMA user_version, jalan otomatis, bisa diulang. */
"use strict";
const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");

const MIGRATIONS = [
  /* 1: skema awal */
  `
  CREATE TABLE settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,           -- JSON
    updated_by TEXT,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE settings_log (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    key       TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    by        TEXT,
    at        INTEGER NOT NULL
  );
  CREATE INDEX settings_log_at ON settings_log(at);

  CREATE TABLE orders (
    id               TEXT PRIMARY KEY,             -- NA-1042, permanen
    public_token     TEXT NOT NULL UNIQUE,         -- acak panjang untuk halaman pesanan
    user_id          TEXT,                         -- opsional (akun pelanggan)
    wa_number        TEXT NOT NULL,
    title            TEXT,
    language         TEXT,
    doc_type         TEXT,                         -- umum | metopen | artikel
    word_count       INTEGER NOT NULL DEFAULT 0,
    original_file    TEXT,                         -- jalur berkas privat
    status           TEXT NOT NULL DEFAULT 'menunggu_bayar',
      -- menunggu_bayar | menunggu_verifikasi | baru_dibayar | dianalisis | dikerjakan | cek_ulang | terkirim | dibatalkan | kedaluwarsa | dikembalikan
    lane             TEXT NOT NULL DEFAULT 'biasa', -- biasa | cepat
    price_per_word   INTEGER NOT NULL,             -- snapshot harga saat pesan
    min_price        INTEGER NOT NULL,
    fast_price       INTEGER NOT NULL DEFAULT 0,
    base_total       INTEGER NOT NULL,
    unique_code      INTEGER NOT NULL DEFAULT 0,
    total            INTEGER NOT NULL,
    deadline_at      INTEGER,                      -- epoch ms
    pay_expires_at   INTEGER,
    proof_path       TEXT,
    proof_hash       TEXT,
    proof_uploaded_at INTEGER,
    confirmed_at     INTEGER,
    confirmed_by     TEXT,
    reject_reason    TEXT,
    queue_time       INTEGER,                      -- dasar urutan antrean (waktu bukti diunggah)
    work_started_at  INTEGER,
    sent_at          INTEGER,
    delete_at        INTEGER,
    parent_order_id  TEXT,
    revision_no      INTEGER NOT NULL DEFAULT 0,
    created_at       INTEGER NOT NULL,
    updated_at       INTEGER NOT NULL
  );
  CREATE INDEX orders_status ON orders(status);
  CREATE INDEX orders_queue  ON orders(lane, queue_time);
  CREATE INDEX orders_proof_hash ON orders(proof_hash);

  CREATE TABLE findings (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id  TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    seq       INTEGER NOT NULL,                    -- urutan dalam dokumen
    code      TEXT NOT NULL,                       -- M O K B U H P A
    para_idx  INTEGER NOT NULL,
    sent_idx  INTEGER NOT NULL,
    text      TEXT NOT NULL,                       -- teks asli (jangan dikirim ke klien sebelum bayar)
    reason    TEXT,
    status    TEXT NOT NULL DEFAULT 'terbuka',     -- terbuka | selesai | diabaikan
    created_at INTEGER NOT NULL
  );
  CREATE INDEX findings_order ON findings(order_id, seq);

  CREATE TABLE order_events (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    type     TEXT NOT NULL,
    detail   TEXT,
    at       INTEGER NOT NULL
  );
  CREATE INDEX order_events_order ON order_events(order_id, at);

  CREATE TABLE fast_reservations (
    order_id   TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
    day        TEXT NOT NULL,                      -- tanggal WIB YYYY-MM-DD
    status     TEXT NOT NULL,                      -- reserved | confirmed | released
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX fast_res_day ON fast_reservations(day, status);
  `,
  /* 2: unggahan dokumen murid (sebelum jadi pesanan) */
  `
  CREATE TABLE uploads (
    id            TEXT PRIMARY KEY,             -- acak 32 hex
    path          TEXT NOT NULL,                -- relatif ke data/private
    original_name TEXT,
    size          INTEGER NOT NULL,
    sha256        TEXT NOT NULL,
    detected      TEXT NOT NULL,                -- JSON ringkasan deteksi otomatis
    ip_hash       TEXT,
    order_id      TEXT,                         -- terisi saat jadi pesanan
    created_at    INTEGER NOT NULL,
    expires_at    INTEGER NOT NULL
  );
  CREATE INDEX uploads_exp ON uploads(expires_at);
  `,
  /* 3: hasil, retensi, dan kotak keluar WhatsApp */
  `
  ALTER TABLE orders ADD COLUMN result_path TEXT;
  ALTER TABLE orders ADD COLUMN result_name TEXT;
  ALTER TABLE orders ADD COLUMN revised_path TEXT;
  ALTER TABLE orders ADD COLUMN reminder_sent_at INTEGER;
  ALTER TABLE orders ADD COLUMN files_deleted_at INTEGER;
  CREATE TABLE wa_outbox (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id   TEXT,
    to_number  TEXT NOT NULL,
    kind       TEXT NOT NULL,
    text       TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'queued',   -- queued | sent | failed | manual
    attempts   INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    dedupe_key TEXT UNIQUE,
    created_at INTEGER NOT NULL,
    sent_at    INTEGER
  );
  CREATE INDEX wa_outbox_status ON wa_outbox(status, created_at);
  `,
  /* 4: layanan (Tugas, Diskusi, Metopen, Revisi) memakai tabel pesanan yang sama */
  `
  ALTER TABLE orders ADD COLUMN service TEXT;
  ALTER TABLE orders ADD COLUMN brief TEXT;
  ALTER TABLE orders ADD COLUMN attach_json TEXT;
  ALTER TABLE orders ADD COLUMN result_text TEXT;
  `,
  /* 5: panel admin Catatan Akademik (terpisah dari admin nextaja): akun + peran, sesi, log aktivitas, catatan internal pesanan */
  `
  CREATE TABLE ca_admins (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    role          TEXT NOT NULL,              -- owner | editor | cs
    salt          TEXT NOT NULL,
    hash          TEXT NOT NULL,
    active        INTEGER NOT NULL DEFAULT 1,
    created_at    INTEGER NOT NULL,
    last_login_at INTEGER
  );
  CREATE TABLE ca_sessions (
    token_hash TEXT PRIMARY KEY,              -- sha256 token; token mentah hanya di cookie
    admin_id   INTEGER NOT NULL,              -- 0 = pemilik (sandi dari .env)
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX ca_sessions_exp ON ca_sessions(expires_at);
  CREATE TABLE ca_admin_log (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    at      INTEGER NOT NULL,
    admin   TEXT NOT NULL,
    role    TEXT NOT NULL,
    action  TEXT NOT NULL,                    -- mis. "POST /ms/admin/posts"
    target  TEXT,
    status  INTEGER,
    ip_hash TEXT
  );
  CREATE INDEX ca_admin_log_at ON ca_admin_log(at);
  CREATE TABLE order_notes (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    admin    TEXT NOT NULL,
    text     TEXT NOT NULL,
    at       INTEGER NOT NULL
  );
  CREATE INDEX order_notes_order ON order_notes(order_id, at);
  `,
  /* 6: kamus teks situs akademik yang bisa diubah admin tanpa menyentuh VPS (sitetexts.js) + riwayat perubahannya */
  `
  CREATE TABLE site_texts (
    orig       TEXT PRIMARY KEY,           -- teks asli di halaman (spasi dirapikan)
    value      TEXT NOT NULL,              -- teks pengganti
    updated_by TEXT,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE site_texts_log (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    orig      TEXT NOT NULL,
    old_value TEXT,                        -- null = bawaan
    new_value TEXT,                        -- null = dikembalikan ke bawaan
    by        TEXT,
    at        INTEGER NOT NULL
  );
  CREATE INDEX site_texts_log_at ON site_texts_log(at);
  `,
  `
  /* Koin: 1 koin = Rp1.000. Saldo = jumlah delta di buku koin (tidak ada kolom saldo yang bisa menyimpang).
     UNIQUE(kind,ref) membuat setiap top-up, pemakaian, dan pengembalian hanya bisa tercatat satu kali. */
  CREATE TABLE coin_ledger (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       TEXT NOT NULL,
    delta         INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    kind          TEXT NOT NULL,           -- topup | order | refund | adjust
    ref           TEXT NOT NULL,
    note          TEXT,
    created_at    INTEGER NOT NULL,
    UNIQUE(kind, ref)
  );
  CREATE INDEX coin_ledger_user ON coin_ledger(user_id, id);
  CREATE TABLE coin_topups (
    token        TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL,
    base         INTEGER NOT NULL,         -- rupiah, kelipatan 1000
    coins        INTEGER NOT NULL,
    unique_code  INTEGER NOT NULL DEFAULT 0,
    total        INTEGER NOT NULL,
    status       TEXT NOT NULL,            -- menunggu_bayar | menunggu_verifikasi | dikonfirmasi | ditolak | kedaluwarsa
    proof_path   TEXT,
    proof_hash   TEXT,
    reject_reason TEXT,
    pay_expires_at INTEGER NOT NULL,
    created_at   INTEGER NOT NULL,
    proof_at     INTEGER,
    confirmed_at INTEGER,
    confirmed_by TEXT
  );
  CREATE INDEX coin_topups_user ON coin_topups(user_id, created_at);
  CREATE INDEX coin_topups_status ON coin_topups(status);
  CREATE TABLE fund_withdrawals (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    amount   INTEGER NOT NULL CHECK(amount > 0),
    category TEXT NOT NULL,
    note     TEXT,
    by       TEXT,
    from_holding INTEGER NOT NULL DEFAULT 0,  -- bagian yang berasal dari saldo titipan mahasiswa (di luar pendapatan terpakai)
    at       INTEGER NOT NULL
  );
  /* Simulasi presentasi: tanya jawab lengkap dibuka sekali per pesanan. Pembukaan pertama tiap akun gratis, berikutnya bayar koin. */
  CREATE TABLE sim_unlocks (
    order_id TEXT PRIMARY KEY,
    user_id  TEXT NOT NULL,
    how      TEXT NOT NULL,                  -- gratis | koin
    coins    INTEGER NOT NULL DEFAULT 0,
    at       INTEGER NOT NULL
  );
  CREATE INDEX sim_unlocks_user ON sim_unlocks(user_id);
  /* Statistik pengunjung milik sendiri (lihat traffic.js): tanpa cookie, tanpa IP. */
  CREATE TABLE pv_day  (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,path)) WITHOUT ROWID;
  CREATE TABLE pv_uniq (day TEXT NOT NULL, path TEXT NOT NULL, vh TEXT NOT NULL, PRIMARY KEY(day,path,vh)) WITHOUT ROWID;
  CREATE TABLE pv_ref  (day TEXT NOT NULL, ref TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,ref)) WITHOUT ROWID;
  `,
  `
  /* Metopen hanya sampai Tugas 3: harga baru. Hanya menimpa harga yang sudah pernah disimpan admin; bila belum pernah disimpan, nilai bawaan baru berlaku. */
  UPDATE settings SET value='300000', updated_by='migrasi', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE key='price_metopen1';
  UPDATE settings SET value='250000', updated_by='migrasi', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE key='price_metopen2';
  UPDATE settings SET value='350000', updated_by='migrasi', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE key='price_metopen3';
  UPDATE settings SET value='799000', updated_by='migrasi', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE key='price_metopen_paket';
  `,
  `
  /* Bedah Laporan Penelitian UT: set kalibrasi (file asli + laporan Drillbit) yang dikumpulkan HANYA bila mahasiswa memberi izin. */
  CREATE TABLE kalibrasi (
    id          TEXT PRIMARY KEY,
    created_at  INTEGER NOT NULL,
    words       INTEGER,
    has_ai      INTEGER NOT NULL DEFAULT 0,
    has_sim     INTEGER NOT NULL DEFAULT 0,
    ai_pct      REAL,
    sim_pct     REAL,
    ext         TEXT,
    summary     TEXT NOT NULL,              -- JSON ringkasan tanpa identitas
    revoked_at  INTEGER
  );
  CREATE INDEX kalibrasi_at ON kalibrasi(created_at);
  `,
  `
  ALTER TABLE kalibrasi ADD COLUMN verdict TEXT;
  `,
  /* pustaka dokumen admin: file yang disimpan pemilik, 30 hari kecuali disematkan */
  `
  CREATE TABLE doc_library (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    title      TEXT NOT NULL DEFAULT '',        -- judul dokumen/penelitian
    kind       TEXT NOT NULL DEFAULT 'lain',   -- bedah | parafrase | metopen | lain
    ai_pct     REAL,                           -- persen AI Drillbit (laporan atau isian manual)
    sim_pct    REAL,                           -- persen similarity Drillbit
    target_ai  REAL,                           -- batas AI yang dituju
    target_sim REAL,                           -- batas similarity yang dituju
    note       TEXT NOT NULL DEFAULT '',
    size       INTEGER NOT NULL,
    path       TEXT NOT NULL,                  -- relatif ke data/private
    ai_path    TEXT,                           -- laporan AI Drillbit (PDF), dari Bedah
    sim_path   TEXT,                           -- laporan similarity Drillbit (PDF), dari Bedah
    words      INTEGER,
    student_key  TEXT,                         -- nim:… atau wa:… (pengelompokan satu mahasiswa)
    student_name TEXT,
    nim          TEXT,
    wa           TEXT,                         -- 62812…
    status       TEXT NOT NULL DEFAULT 'baru', -- baru | diproses | perbaikan_dikirim | revisi
    revision_no  INTEGER NOT NULL DEFAULT 0,   -- 0 = unggahan pertama, 1 = revisi ke-1, dst
    fix_path     TEXT,                         -- file perbaikan yang dikirim admin
    fix_name     TEXT,
    fix_sent_at  INTEGER,
    data       TEXT,                           -- JSON hasil baca laporan (angka, blok, sumber)
    source     TEXT NOT NULL DEFAULT 'manual', -- manual | pesanan | bedah
    order_id   TEXT,
    pinned     INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX doc_library_at ON doc_library(created_at);
  CREATE INDEX doc_library_student ON doc_library(student_key);
  `,
  /* Perbaikan: migrasi pustaka dokumen pernah diubah di tempat, jadi server yang sudah melewatinya tidak punya kolom-kolom ini
     (error "no such column: student_key" saat simpan ke Dokumen Saya). Melengkapi kolom yang hilang, aman dijalankan ulang. */
  db => {
    const have = new Set(db.prepare("PRAGMA table_info(doc_library)").all().map(c => c.name));
    const cols = [["ai_path", "TEXT"], ["sim_path", "TEXT"], ["words", "INTEGER"], ["student_key", "TEXT"], ["student_name", "TEXT"], ["nim", "TEXT"], ["wa", "TEXT"],
      ["status", "TEXT NOT NULL DEFAULT 'baru'"], ["revision_no", "INTEGER NOT NULL DEFAULT 0"], ["fix_path", "TEXT"], ["fix_name", "TEXT"], ["fix_sent_at", "INTEGER"], ["data", "TEXT"]];
    for (const [n, t] of cols) if (!have.has(n)) db.exec(`ALTER TABLE doc_library ADD COLUMN ${n} ${t}`);
    db.exec("CREATE INDEX IF NOT EXISTS doc_library_student ON doc_library(student_key)");
  },
  /* Masa simpan file 30 hari: file dihapus, baris (identitas + angka Drillbit) tetap untuk bahan analisis. */
  db => {
    const have = new Set(db.prepare("PRAGMA table_info(doc_library)").all().map(c => c.name));
    if (!have.has("purged_at")) db.exec("ALTER TABLE doc_library ADD COLUMN purged_at INTEGER");
  },
  /* Kisi-kisi: katalog mata kuliah, voucher, klaim potongan, pesanan. Isi awal 16 MK + 5 soal latihan (INSERT OR IGNORE, tidak menimpa ubahan admin). */
  db => {
    db.exec(`
    CREATE TABLE IF NOT EXISTS kisi_mk (
      id INTEGER PRIMARY KEY AUTOINCREMENT, kode TEXT NOT NULL UNIQUE, nama TEXT NOT NULL, jenis TEXT NOT NULL DEFAULT 'Objektif',
      periode TEXT NOT NULL DEFAULT '20262', slug TEXT NOT NULL UNIQUE, harga INTEGER NOT NULL DEFAULT 79000, tampil INTEGER NOT NULL DEFAULT 1,
      soal TEXT NOT NULL DEFAULT '[]', file_path TEXT, file_name TEXT, created_at INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS kisi_voucher (
      code TEXT PRIMARY KEY, pct INTEGER NOT NULL, kuota INTEGER NOT NULL DEFAULT 1, terpakai INTEGER NOT NULL DEFAULT 0, berlaku_sampai INTEGER,
      mk_id INTEGER, wa TEXT, klaim_id INTEGER, aktif INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS kisi_klaim (
      id INTEGER PRIMARY KEY AUTOINCREMENT, mk_id INTEGER NOT NULL, wa TEXT NOT NULL, shots TEXT NOT NULL DEFAULT '[]', hashes TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'baru', voucher_code TEXT, note TEXT, created_at INTEGER NOT NULL DEFAULT 0, decided_at INTEGER);
    CREATE UNIQUE INDEX IF NOT EXISTS kisi_klaim_aktif ON kisi_klaim(wa, mk_id) WHERE status IN ('baru','valid');
    CREATE TABLE IF NOT EXISTS kisi_pesanan (
      id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, mk_id INTEGER NOT NULL, wa TEXT NOT NULL, harga INTEGER NOT NULL, voucher_code TEXT,
      potongan INTEGER NOT NULL DEFAULT 0, unique_code INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'menunggu_bayar',
      created_at INTEGER NOT NULL DEFAULT 0, paid_claimed_at INTEGER, confirmed_at INTEGER, sent_at INTEGER);
    CREATE INDEX IF NOT EXISTS kisi_pesanan_status ON kisi_pesanan(status);
    `);
    const slugOf = require("./kisi").slugOf;
    const { MK } = require("./kisi-seed");
    const ins = db.prepare("INSERT OR IGNORE INTO kisi_mk (kode,nama,jenis,periode,slug,harga,tampil,soal,created_at) VALUES (?,?,?,?,?,79000,1,?,?)");
    const now = Date.now();
    for (const [kode, jenis, nama, soal] of MK) ins.run(kode, nama, jenis, "20262", slugOf(kode, nama), JSON.stringify(soal), now);
  },
  /* Kisi-kisi: seluruh mata kuliah (1.470) dari kisi-daftar.txt, baris "KODE|J|Nama" (J: O objektif, U uraian, - tidak disebut; angka 1 di belakang J = periode 20261).
     Hanya kode, nama, jenis; soal latihan kosong sampai diisi admin. INSERT OR IGNORE: MK yang sudah ada (16 awal, ubahan admin) tidak disentuh. */
  db => {
    const slugOf = require("./kisi").slugOf;
    const txt = require("fs").readFileSync(require("path").join(__dirname, "kisi-daftar.txt"), "utf8");
    const rows = txt.split("\n").map(l => l.trim()).filter(Boolean).map(l => { const [kode, j, ...n] = l.split("|"); return { kode: kode.trim(), j: (j || "").trim(), nama: n.join("|").trim() }; })
      .filter(r => /^[A-Z]{4}\d{4}$/.test(r.kode) && r.nama).sort((a, b) => (a.kode < b.kode ? -1 : a.kode > b.kode ? 1 : 0));
    const ins = db.prepare("INSERT OR IGNORE INTO kisi_mk (kode,nama,jenis,periode,slug,harga,tampil,soal,created_at) VALUES (?,?,?,?,?,79000,1,'[]',?)");
    const now = Date.now();
    db.transaction(() => { for (const r of rows) ins.run(r.kode, r.nama, r.j[0] === "O" ? "Objektif" : r.j[0] === "U" ? "Uraian" : "", r.j.endsWith("1") ? "20261" : "20262", slugOf(r.kode, r.nama), now); })();
  },
  /* Kisi-kisi: draf 5 soal latihan untuk 4 MK EMBS. Disembunyikan (tampil=0) sampai admin memeriksa lalu mencentang "tampil". Hanya mengisi MK yang soalnya masih kosong. */
  db => {
    const { DRAF } = require("./kisi-draf");
    const up = db.prepare("UPDATE kisi_mk SET soal=?, tampil=0 WHERE kode=? AND (soal IS NULL OR soal='[]')");
    for (const [kode, soal] of DRAF) up.run(JSON.stringify(soal), kode);
  },
  /* Kisi-kisi: bukti bayar wajib. Foto disimpan di data/private/kisi/bukti, hash untuk cegah foto sama dipakai di pesanan lain. */
  db => {
    for (const c of ["proof_path TEXT", "proof_hash TEXT", "proof_at INTEGER", "reject_note TEXT"]) db.exec("ALTER TABLE kisi_pesanan ADD COLUMN " + c);
  },
  /* Kisi-kisi: keranjang. Satu pesanan boleh berisi beberapa mata kuliah; mk_id di kisi_pesanan tetap menyimpan item pertama (pesanan lama tanpa baris di sini dianggap satu item). */
  db => {
    db.exec("CREATE TABLE IF NOT EXISTS kisi_item (pesanan_id TEXT NOT NULL, mk_id INTEGER NOT NULL, harga INTEGER NOT NULL, potongan INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (pesanan_id, mk_id))");
    /* Voucher potongan nominal (rupiah per mata kuliah). Kolom nominal > 0 berarti potongan tetap, pct diabaikan. Kode promo umum CATATANUAS: Rp15.000 per MK, berlaku semua MK. */
    db.exec("ALTER TABLE kisi_voucher ADD COLUMN nominal INTEGER NOT NULL DEFAULT 0");
    db.prepare("INSERT OR IGNORE INTO kisi_voucher(code,pct,nominal,kuota,aktif,created_at) VALUES('CATATANUAS',0,15000,10000,1,?)").run(Date.now());
  },
  /* Pembayaran gateway (DOKU): asal pelunasan dan nomor referensi tercatat di pesanan supaya bisa dicocokkan dengan mutasi. */
  db => {
    for (const c of ["pay_via TEXT", "pay_ref TEXT", "pay_url TEXT", "pay_at INTEGER"]) db.exec("ALTER TABLE kisi_pesanan ADD COLUMN " + c);
  },
  /* Harga standar kisi-kisi: belum ada file 79k, sudah ada file 50k. Jalan otomatis sekali saat deploy, bukan nunggu admin klik tombol. */
  db => {
    db.exec("UPDATE kisi_mk SET harga=79000 WHERE file_path IS NULL AND harga<>79000");
    db.exec("UPDATE kisi_mk SET harga=50000 WHERE file_path IS NOT NULL AND harga<>50000");
  },
  /* Ganti tema aktif catatanakademik.com ke Slate Dark Merah (21st.dev slate-dark), atas permintaan Dika 4 Des 2026. */
  db => {
    const now = Date.now();
    db.prepare(`INSERT INTO settings(key,value,updated_by,updated_at) VALUES('ca_tema',?,?,?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_by=excluded.updated_by, updated_at=excluded.updated_at`)
      .run(JSON.stringify("slate"), "migrasi-tema", now);
  },
];


function open(file) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  migrate(db);
  return db;
}

function migrate(db) {
  const cur = db.pragma("user_version", { simple: true });
  for (let v = cur; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      if (typeof MIGRATIONS[v] === "function") MIGRATIONS[v](db); else db.exec(MIGRATIONS[v]);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
}

module.exports = { open, migrate, MIGRATIONS };
