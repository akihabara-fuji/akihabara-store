(function () {
  var $ = function (id) { return document.getElementById(id); };
  function rp(n) { return "Rp" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; }
  function api(url, opt) { return fetch(url, opt).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Terjadi kesalahan."); return j; }); }); }
  function post(url, body) { return api(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }); }
  function toast(t) { var e = $("kstoast"); if (!e) { e = document.createElement("div"); e.id = "kstoast"; e.className = "ks-toast"; document.body.appendChild(e); } e.textContent = t; e.style.display = "block"; setTimeout(function () { e.style.display = "none"; }, 1600); }
  function modal(html) { var m = document.createElement("div"); m.className = "ks-modal on"; m.innerHTML = '<div class="ks-box" role="dialog" aria-modal="true">' + html + "</div>"; m.addEventListener("click", function (e) { if (e.target === m) m.remove(); }); document.body.appendChild(m); return m; }
  function wire(m, sel, fn) { var e = m.querySelector(sel); if (e) e.addEventListener("click", fn); return e; }

  /* tombol kembali: balik ke halaman sebelumnya di situs ini, kalau tidak ada ke beranda */
  var bk = document.querySelector("[data-back]");
  if (bk) bk.addEventListener("click", function (e) { if (history.length > 1 && document.referrer && document.referrer.indexOf(location.origin) === 0) { e.preventDefault(); history.back(); } });

  /* ---------- keranjang: beberapa mata kuliah dalam satu pesanan. Tersimpan di perangkat; harga final dihitung server. ---------- */
  var CK = "ks_cart_v1", MAXC = 10;
  function cartGet() { try { var a = JSON.parse(localStorage.getItem(CK) || "[]"); return Array.isArray(a) ? a.filter(function (x) { return x && x.s; }).slice(0, MAXC) : []; } catch (e) { return []; } }
  function cartSet(a) { try { localStorage.setItem(CK, JSON.stringify(a)); } catch (e) {} cartSync(); }
  function cartSum(a) { return a.reduce(function (t, x) { return t + (+x.h || 0); }, 0); }
  function cartSync() {
    var a = cartGet(), bar = $("kscartbar");
    if (!bar) { bar = document.createElement("div"); bar.id = "kscartbar"; bar.className = "ks-cartbar"; bar.innerHTML = '<span id="kscn"></span><button class="ks-btn" type="button" id="kscgo">Lihat keranjang</button>'; document.body.appendChild(bar); $("kscgo").addEventListener("click", cartOpen); }
    bar.classList.toggle("on", a.length > 0);
    $("kscn").textContent = "Keranjang · " + a.length + " mata kuliah · " + rp(cartSum(a));
    [].forEach.call(document.querySelectorAll(".ks-add"), function (b) { var on = a.some(function (x) { return x.s === b.dataset.s; }); b.classList.toggle("on", on); b.textContent = on ? "✓ Di keranjang" : "+ Keranjang"; });
  }
  function cartToggle(it) {
    var a = cartGet(), i = a.findIndex(function (x) { return x.s === it.s; });
    if (i >= 0) { a.splice(i, 1); cartSet(a); return; }
    if (a.length >= MAXC) { toast("Maksimal " + MAXC + " mata kuliah per pesanan"); return; }
    a.push(it); cartSet(a); toast("Masuk keranjang");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".ks-add"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    cartToggle({ s: b.dataset.s, k: b.dataset.k, n: b.dataset.n, h: +b.dataset.h || 0 });
  }, true);
  function cartOpen() {
    var a = cartGet(); if (!a.length) return; var disc = null;
    var m = modal('<h3>Keranjang kisi-kisi</h3><div class="ks-list" id="kscl"></div><div style="margin-top:10px"><input type="tel" id="kswa" placeholder="Nomor WhatsApp, 08xxxxxxxxxx" inputmode="numeric" autocomplete="tel"></div>'
      + '<div class="ks-row"><input type="text" id="ksvc" placeholder="Kode voucher" autocapitalize="characters"><button class="ks-btn ghost sm" id="kspk" type="button">Pakai</button></div><div class="ks-msg" id="ksvm"></div>'
      + '<div class="ks-tot"><span>Total bayar</span><b id="kstt"></b></div><div class="ks-sub sm">Setelah pembayaran dikonfirmasi admin, file tiap mata kuliah bisa diunduh dari halaman pesanan.</div><div class="ks-msg bad" id="ksem"></div>'
      + '<button class="ks-btn" id="ksgo" type="button" style="margin-top:10px">Lanjut ke QRIS</button> <button class="ks-btn ghost sm" id="kstutup" type="button">Tutup</button>');
    function draw() {
      a = cartGet(); if (!a.length) { m.remove(); return; }
      $("kscl").innerHTML = a.map(function (x, i) { return '<div class="ks-ci"><div><b>' + esc(x.k) + "</b>" + esc(x.n) + '</div><em>' + rp(x.h) + '</em><button type="button" data-i="' + i + '" aria-label="Hapus ' + esc(x.n) + '">×</button></div>'; }).join("");
      $("kstt").textContent = rp(cartSum(a)); disc = null; $("ksvm").textContent = "";
      [].forEach.call(m.querySelectorAll(".ks-ci button"), function (bt) { bt.addEventListener("click", function () { var c = cartGet(); c.splice(+bt.dataset.i, 1); cartSet(c); draw(); }); });
    }
    draw();
    wire(m, "#kstutup", function () { m.remove(); });
    wire(m, "#kspk", function () {
      var kode = $("ksvc").value.trim(), vm = $("ksvm"); vm.className = "ks-msg"; vm.textContent = "";
      if (!kode) { disc = null; $("kstt").textContent = rp(cartSum(a)); return; }
      api("/ms/kisi/voucher?slugs=" + encodeURIComponent(a.map(function (x) { return x.s; }).join(",")) + "&wa=" + encodeURIComponent($("kswa").value) + "&kode=" + encodeURIComponent(kode))
        .then(function (j) { disc = kode; vm.className = "ks-msg good"; vm.textContent = "Voucher dipakai: potongan " + rp(j.potongan); $("kstt").textContent = rp(j.total); })
        .catch(function (e) { disc = null; vm.className = "ks-msg bad"; vm.textContent = e.message; $("kstt").textContent = rp(cartSum(a)); });
    });
    var go = wire(m, "#ksgo", function () {
      go.disabled = true; $("ksem").textContent = "";
      post("/ms/kisi/pesan", { slugs: a.map(function (x) { return x.s; }), wa: $("kswa").value, voucher: disc || "" })
        .then(function (j) { try { localStorage.removeItem(CK); } catch (e) {} location.href = "/ruangakademikut/kisi-kisi/pesanan/" + j.token; })
        .catch(function (e) { go.disabled = false; $("ksem").textContent = e.message; });
    });
  }
  cartSync();

  /* ---------- katalog: 8 kartu dari server; daftar lengkap dimuat saat dicari atau "Lihat semua", lalu ditampilkan bertahap ---------- */
  var grid = $("ksgrid");
  if (grid) {
    var q = $("ksq"), more = $("ksmore"), none = $("ksnone"), PAGE = 24, shown = PAGE, all = null, mode = "first", loading = null;
    var firstHtml = grid.innerHTML, total = +grid.dataset.n || 0;
    /* pola deskripsi kartu; harus sama dengan ket() di kisi-pages.js */
    function ket(kode, jenis, nama, per, jml) {
      var t = jenis === "Objektif" ? "pilihan ganda (objektif)" : jenis === "Uraian" ? "uraian" : "", n = esc(nama), k = esc(kode), p = esc(per), h = 0, i;
      for (i = 0; i < kode.length; i++) h = (h * 31 + kode.charCodeAt(i)) % 5;
      var a = [
        "Kisi-kisi UAS UT " + n + " periode " + p + (t ? ", ujian " + t : "") + ".",
        "Persiapan UAS " + k + " (" + n + "): latihan soal dan kisi-kisi lengkap.",
        "Cek kesiapan UAS " + n + " lewat latihan soal " + (t || "mata kuliah") + " periode " + p + ".",
        k + ": latihan soal " + (t ? t + " " : "") + n + " untuk UAS periode " + p + ".",
        "Belajar " + n + " jelang UAS UT? Buka kisi-kisi lengkap periode " + p + "."
      ][h];
      return a + (jml > 0 ? " 5 soal latihan gratis." : "");
    }
    function cardHtml(m) {
      var kode = m[0], jenis = m[1], nama = m[2], slug = m[3], per = m[4], jml = m[5], hrg = m[6] || 0;
      return '<a class="ks-card" href="/ruangakademikut/kisi-kisi/' + esc(slug) + '"><div class="ks-cover' + (jenis === "Uraian" ? " u" : "") + '"><span class="ks-chip">KISI-KISI</span><div class="ks-ct">' + esc(nama) + '</div><div class="ks-by"><span>Catatan Akademik</span><span>catatanakademik.com</span></div></div><div class="ks-body"><span class="ks-pill">' + esc(kode) + (jenis ? " · " + esc(jenis) : "") + "</span><h3>Kisi-kisi " + esc(nama) + "</h3><p>" + ket(kode, jenis, nama, per, jml) + '</p><div class="ks-meta">Periode ' + esc(per) + (jml > 0 ? " · 5 soal gratis" : "") + '</div><span class="ks-rd">' + (jml > 0 ? "Latihan" : "Lihat") + ' →</span><button type="button" class="ks-add" data-s="' + esc(slug) + '" data-k="' + esc(kode) + '" data-n="' + esc(nama) + '" data-h="' + hrg + '">+ Keranjang</button></div></a>';
    }
    function ensure() {
      if (all) return Promise.resolve(all);
      if (!loading) loading = api("/ms/kisi/list").then(function (j) { all = j.items; return all; }).catch(function (e) { loading = null; toast(e.message); throw e; });
      return loading;
    }
    var moreBtn = more && more.querySelector("button");
    function draw() {
      var t = (q.value || "").trim().toLowerCase();
      if (!t && mode === "first") { grid.innerHTML = firstHtml; cartSync(); none.hidden = true; if (more) { more.hidden = false; moreBtn.textContent = "Lihat semua " + String(total).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " mata kuliah"; } return; }
      ensure().then(function (items) {
        var hit = t ? items.filter(function (m) { return (m[0] + " " + m[2]).toLowerCase().indexOf(t) >= 0; }) : items;
        grid.innerHTML = hit.slice(0, shown).map(cardHtml).join(""); cartSync();
        none.hidden = hit.length > 0 || !t;
        if (more) { more.hidden = hit.length <= shown; moreBtn.textContent = "Muat lebih banyak (" + String(hit.length - shown).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " lagi)"; }
      }).catch(function () {});
    }
    var tm = null;
    q.addEventListener("input", function () { shown = PAGE; mode = q.value.trim() ? "all" : mode; clearTimeout(tm); tm = setTimeout(draw, 120); });
    if (moreBtn) moreBtn.addEventListener("click", function () { if (mode === "first") { mode = "all"; shown = PAGE; } else shown += PAGE; draw(); });
  }

  /* ---------- halaman satu mata kuliah ---------- */
  var root = $("ksmk");
  if (root) {
    var d = JSON.parse(root.dataset.mk), link = location.origin + location.pathname;
    $("kscopy").addEventListener("click", function () { (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { toast("Link disalin"); }, function () { window.prompt("Salin link ini:", link); }); });
    if ($("kscek")) $("kscek").addEventListener("click", function () {
      var benar = 0, kosong = 0;
      d.soal.forEach(function (s, i) {
        var fs = $("ksform").querySelectorAll(".ks-q")[i], pick = fs.querySelector("input:checked"), ls = fs.querySelectorAll("label"), pb = fs.querySelector(".ks-pb");
        ls.forEach(function (l) { l.classList.remove("ok", "no"); });
        ls[s.k].classList.add("ok");
        if (!pick) { kosong++; } else if (+pick.value === s.k) { benar++; } else { ls[+pick.value].classList.add("no"); }
        pb.hidden = !s.b; pb.textContent = s.b ? "Pembahasan: " + s.b : "";
      });
      $("kshasil").textContent = benar + " dari " + d.soal.length + " benar" + (kosong ? " (" + kosong + " belum dijawab)" : "") + ". " + (benar === d.soal.length ? "Mantap, tinggal ambil kisi-kisi lengkapnya." : "Bagian yang salah itu yang perlu diulang.");
    });

    /* tambah ke keranjang */
    var pay = $("kspay");
    if (pay) { var ab = document.createElement("button"); ab.type = "button"; ab.className = "ks-add"; ab.dataset.s = d.slug; ab.dataset.k = d.kode || ""; ab.dataset.n = d.nama; ab.dataset.h = d.harga; ab.textContent = "+ Keranjang"; pay.insertAdjacentElement("afterend", ab); cartSync(); }

    /* bayar QRIS */
    $("kspay").addEventListener("click", function () {
      var disc = null;
      var m = modal('<h3>Bayar via QRIS</h3><div style="font-size:14px;color:var(--muted);margin-top:6px">Kisi-kisi lengkap ' + esc(d.nama) + ', harga normal ' + rp(d.harga) + '.' + (d.ada_file ? ' Punya voucher? Masukkan kodenya.' : '') + '</div><div class="ks-sub sm" style="margin-top:6px">' + (d.ada_file ? 'Setelah pembayaran dikonfirmasi admin, file langsung bisa kamu unduh dari halaman pesanan.' : 'Setelah pembayaran dikonfirmasi, kamu chat admin lewat WhatsApp untuk menerima file.') + '</div>'
        + '<input type="tel" id="kswa" placeholder="Nomor WhatsApp, 08xxxxxxxxxx" inputmode="numeric" autocomplete="tel"><div class="ks-row"' + (d.ada_file ? '' : ' hidden') + '><input type="text" id="ksvc" placeholder="Kode voucher" autocapitalize="characters"><button class="ks-btn ghost sm" id="kspk" type="button">Pakai</button></div><div class="ks-msg" id="ksvm"></div>'
        + '<div class="ks-tot"><span>Total bayar</span><b id="kstt">' + rp(d.harga) + '</b></div><div class="ks-msg bad" id="ksem"></div><button class="ks-btn" id="ksgo" type="button" style="margin-top:10px">Lanjut ke QRIS</button> <button class="ks-btn ghost sm" id="kstutup" type="button">Tutup</button>');
      wire(m, "#kstutup", function () { m.remove(); });
      wire(m, "#kspk", function () {
        var kode = $("ksvc").value.trim(), vm = $("ksvm"); vm.className = "ks-msg"; vm.textContent = "";
        if (!kode) { disc = null; $("kstt").textContent = rp(d.harga); return; }
        api("/ms/kisi/voucher?slug=" + encodeURIComponent(d.slug) + "&wa=" + encodeURIComponent($("kswa").value) + "&kode=" + encodeURIComponent(kode)).then(function (j) { disc = kode; vm.className = "ks-msg good"; vm.textContent = "Voucher dipakai: potongan " + (j.nominal ? rp(j.potongan) : j.pct + "%"); $("kstt").textContent = rp(j.total); })
          .catch(function (e) { disc = null; vm.className = "ks-msg bad"; vm.textContent = e.message; $("kstt").textContent = rp(d.harga); });
      });
      var go = wire(m, "#ksgo", function () {
        go.disabled = true; $("ksem").textContent = "";
        post("/ms/kisi/pesan", { slug: d.slug, wa: $("kswa").value, voucher: disc || "" }).then(function (j) { location.href = "/ruangakademikut/kisi-kisi/pesanan/" + j.token; })
          .catch(function (e) { go.disabled = false; $("ksem").textContent = e.message; });
      });
    });

    /* klaim voucher */
    if ($("ksklaim")) $("ksklaim").addEventListener("click", function () {
      var m = modal('<h3>Klaim voucher 50%</h3><ol class="ks-steps"><li>Bagikan link halaman ini ke 10 grup berbeda.</li><li>Screenshot tiap grup: nama grup dan link harus terlihat.</li><li>Unggah 10 screenshot di bawah.</li><li>Admin cek. Kalau valid, kode dikirim ke WhatsApp-mu.</li></ol>'
        + '<div style="font-size:13px;margin-top:10px;color:var(--muted)">Link yang dibagikan: <b style="color:var(--text);word-break:break-all">' + esc(link.replace(/^https?:\/\//, "")) + '</b></div>'
        + '<div class="ks-shots" id="kssh">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return '<label><input type="file" accept="image/jpeg,image/png,image/webp"><span>Grup ' + (i + 1) + "</span></label>"; }).join("") + '</div>'
        + '<input type="tel" id="kskw" placeholder="Nomor WhatsApp, 08xxxxxxxxxx" inputmode="numeric"><button class="ks-btn" id="kskb" type="button">Kirim bukti</button><div class="ks-msg" id="kskm"></div><button class="ks-btn ghost sm" id="kstutup" type="button">Tutup</button>');
      wire(m, "#kstutup", function () { m.remove(); });
      var ins = [].slice.call(m.querySelectorAll("#kssh input"));
      ins.forEach(function (inp, i) { inp.addEventListener("change", function () { var l = inp.parentNode; l.className = inp.files[0] ? "ok" : ""; l.lastChild.textContent = inp.files[0] ? "Grup " + (i + 1) + " OK" : "Grup " + (i + 1); }); });
      var b = wire(m, "#kskb", function () {
        var msg = $("kskm"), fs = ins.map(function (x) { return x.files[0]; }).filter(Boolean); msg.className = "ks-msg bad";
        if (fs.length < 10) { msg.textContent = "Baru " + fs.length + " dari 10 screenshot. Lengkapi dulu ya."; return; }
        var fd = new FormData(); fd.append("slug", d.slug); fd.append("wa", $("kskw").value); fs.forEach(function (f) { fd.append("shots", f); });
        b.disabled = true; msg.className = "ks-msg"; msg.textContent = "Mengirim...";
        fetch("/ms/kisi/klaim", { method: "POST", body: fd }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Gagal mengirim."); return j; }); })
          .then(function () { msg.className = "ks-msg good"; msg.textContent = "Terkirim. Admin akan cek, lalu kode dikirim ke WhatsApp-mu."; })
          .catch(function (e) { b.disabled = false; msg.className = "ks-msg bad"; msg.textContent = e.message; });
      });
    });
  }

  /* ---------- status pesanan ---------- */
  var ps = $("ksps");
  if (ps) {
    var token = location.pathname.split("/").pop();
    var LB = { menunggu_bayar: "Menunggu pembayaran", menunggu_konfirmasi: "Menunggu konfirmasi admin", lunas: "Pembayaran dikonfirmasi", terkirim: "Selesai, file sudah diambil", dibatalkan: "Dibatalkan", dikembalikan: "Dana dikembalikan" };
    var TRACK = ["Pesanan dibuat", "Bukti bayar terkirim", "Dikonfirmasi admin", "File diambil"];
    function trackHtml(status) {
      var done = { menunggu_bayar: 0, menunggu_konfirmasi: 1, lunas: 2, terkirim: 3 }[status];
      if (done == null) return "";
      return '<div class="ks-track">' + TRACK.map(function (n, i) {
        var on = i <= done;
        return '<div class="ks-track-i' + (on ? " on" : "") + '"><div class="ks-track-col"><span class="ks-track-dot">' + (on ? "✓" : "") + '</span>' + (i < TRACK.length - 1 ? '<span class="ks-track-ln' + (i < done ? " on" : "") + '"></span>' : "") + "</div><b>" + esc(n) + "</b></div>";
      }).join("") + "</div>";
    }
    var load = function () {
      api("/ms/kisi/pesanan/" + encodeURIComponent(token), { cache: "no-store" }).then(function (o) {
        var h = '<p><span class="ks-st' + (o.status === "terkirim" || o.status === "lunas" ? " d" : "") + '">' + esc(LB[o.status] || o.status) + "</span></p><h2 style=\"margin:10px 0 4px\">" + esc(o.items && o.items.length > 1 ? o.items.length + " mata kuliah" : o.mk.nama) + '</h2>' + (o.items && o.items.length > 1 ? '<ul class="ks-sub" style="margin:4px 0 6px;padding-left:18px">' + o.items.map(function (x) { return "<li>" + esc(x.kode) + " " + esc(x.nama) + " · " + rp(x.harga) + "</li>"; }).join("") + "</ul>" : "") + '<p class="ks-sub">' + esc(o.id) + " · WhatsApp " + esc(o.wa) + "</p>";
        h += trackHtml(o.status);
        h += '<div class="ks-tot" style="max-width:420px"><span>Total bayar</span><b>' + rp(o.total) + "</b></div>";
        if (o.potongan) h += '<p class="ks-sub sm">Harga ' + rp(o.harga) + ", potongan voucher " + rp(o.potongan) + (o.kode_unik ? ", kode unik " + o.kode_unik : "") + ".</p>"; else if (o.kode_unik) h += '<p class="ks-sub sm">Termasuk kode unik ' + o.kode_unik + ".</p>";
        if (o.status === "menunggu_bayar") {
          h += (o.gateway ? '<p><button class="ks-btn" id="ksdoku" type="button">Bayar otomatis (QRIS, VA, e-wallet)</button></p><div class="ks-msg bad" id="ksdm"></div><p class="ks-sub">Lunas otomatis setelah bayar. Atau transfer manual ke QRIS di bawah lalu unggah bukti.</p>' : '') + (o.hasQris ? '<img class="ks-qr" alt="QRIS pembayaran Catatan Akademik" src="/ms/parafrase/qris?v=' + Date.now() + '" style="margin-left:0">' : '<p class="ks-msg bad">QRIS belum dipasang. Hubungi admin untuk nomor tujuan pembayaran.</p>') + (o.ditolak ? '<p class="ks-msg bad">Bukti sebelumnya ditolak: ' + esc(o.ditolak) + '. Unggah ulang.</p>' : '') + '<p class="ks-sub">Bayar tepat ' + rp(o.total) + ' lewat QRIS <b id="kscd" data-b="' + (o.batas || 0) + '"></b>, lalu unggah foto bukti bayarnya (screenshot dari m-banking atau e-wallet). Tanpa foto, pesanan tidak bisa dikonfirmasi.</p><p><input type="file" id="ksbf" accept="image/jpeg,image/png,image/webp"></p><button class="ks-btn" id="ksbayar" type="button">Kirim bukti bayar</button><div class="ks-msg bad" id="ksbm"></div>';
        } else if (o.status === "menunggu_konfirmasi") h += '<p class="ks-sub">Bukti bayar sudah diterima, admin sedang mengecek. Kamu juga dikabari lewat WhatsApp. ' + (o.ada_file ? 'Setelah dikonfirmasi, tombol unduh muncul di halaman ini.' : 'Setelah dikonfirmasi, chat admin lewat WhatsApp untuk menerima file.') + ' Simpan halaman ini untuk memantau statusnya.</p>';
        else if (o.status === "lunas" || o.status === "terkirim") {
          var its = o.items || [], manual = its.filter(function (x) { return !x.ada_file; }), nm = manual.length ? manual : its;
          if (its.length - manual.length > 0) h += '<p class="ks-sub">Pembayaran sudah dikonfirmasi. Tekan tombol di bawah untuk mengunduh file kisi-kisi lengkapnya.</p><div class="ks-dl">' + its.map(function (x, i) { return x.ada_file ? '<div class="ks-dli" data-i="' + i + '"></div>' : ""; }).join("") + "</div>";
          else h += '<p class="ks-sub">Pembayaran sudah dikonfirmasi.</p>';
          if (manual.length) { var txt = "Halo admin, saya sudah bayar Kisi-kisi " + nm.map(function (x) { return x.nama; }).join(", ") + " (" + o.id + "). Mohon dikirim file lengkapnya."; h += '<p class="ks-sub">' + (its.length > manual.length ? "File " + manual.map(function (x) { return x.kode; }).join(", ") + " dikirim" : "File untuk mata kuliah ini dikirim") + ' lewat chat admin.</p>' + (o.admin_wa ? '<a class="ks-btn" target="_blank" rel="noopener" href="https://wa.me/' + o.admin_wa + '?text=' + encodeURIComponent(txt) + '">Chat admin di WhatsApp</a>' : '<p class="ks-msg bad">Nomor admin belum diatur. Hubungi admin lewat kontak di situs.</p>'); }
        }
        else if (o.status === "dibatalkan") h += '<p class="ks-sub">Pesanan ini sudah dibatalkan (tidak dibayar dalam 3 jam atau dibatalkan admin). ' + (o.bisa_bukti ? 'Sudah terlanjur transfer? Unggah foto bukti bayarnya di bawah, pesananmu diaktifkan lagi dan dicek admin.' : 'Sudah terlanjur bayar? Hubungi admin.') + ' Buat pesanan baru dari <a href="/ruangakademikut/kisi-kisi/' + esc(o.mk.slug) + '">halaman mata kuliahnya</a>.</p>';
        else if (o.status === "dikembalikan") h += '<p class="ks-sub">Pesanan ini dibatalkan dan dana sudah dikembalikan admin. Ada pertanyaan, hubungi admin lewat WhatsApp di bawah.</p>';
        if (o.status === "dibatalkan" && o.bisa_bukti) h += '<p><input type="file" id="ksbf" accept="image/jpeg,image/png,image/webp"></p><button class="ks-btn" id="ksbayar" type="button">Kirim bukti bayar</button><div class="ks-msg bad" id="ksbm"></div>';
        h += '<p class="ks-sub sm">Terkendala, mau konfirmasi, atau ada pertanyaan? Hubungi admin: <a target="_blank" rel="noopener" href="https://wa.me/' + (o.admin_wa || "6285722227544") + '">085722227544 (WhatsApp)</a>.</p>';
        h += '<a class="ks-call" href="https://wa.me/6285722227544?text=Halo%20admin%2C%20saya%20mau%20tanya%20pesanan%20kisi-kisi." target="_blank" rel="noopener"><span class="ks-call-sl"><svg class="ks-call-ar" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="6" cy="12" r="1.5"/><circle cx="10" cy="12" r="1.5"/><circle cx="14" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/><circle cx="14" cy="8" r="1.5"/><circle cx="10" cy="4" r="1.5"/><circle cx="14" cy="16" r="1.5"/><circle cx="10" cy="20" r="1.5"/></svg><svg class="ks-call-ph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.05 5 A 5 5 0 0 1 19 8.95"/><path d="M15.05 1 A 9 9 0 0 1 23 8.94"/><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></span><span class="ks-call-tx">Ada kendala? Tanya admin</span></a>';
        ps.innerHTML = h;
        [].forEach.call(ps.querySelectorAll(".ks-dli[data-i]"), function (host) {
          var x = o.items[+host.dataset.i], url = "/ms/kisi/pesanan/" + encodeURIComponent(token) + "/file" + (o.items.length > 1 ? "/" + encodeURIComponent(x.slug) : "");
          if (!window.Parachute) { host.innerHTML = '<a class="ks-btn" href="' + url + '">Unduh ' + esc(x.kode) + "</a>"; return; }
          window.Parachute.mount(host, { fileName: x.kode + " " + x.nama, accent: "#ff8a3d", size: "200px", job: window.Parachute.download(url, x.file || x.kode), onError: function (e) { toast(e.message || "Unduhan gagal"); } });
        });
        var cd = $("kscd"); if (cd && +cd.dataset.b) { var tick = function () { var m = Math.max(0, +cd.dataset.b - Date.now()); if (!m) { clearInterval(iv); load(); return; } cd.textContent = "(sisa waktu " + Math.floor(m / 60000) + ":" + ("0" + Math.floor(m % 60000 / 1000)).slice(-2) + ", lewat itu pesanan batal otomatis)"; }, iv = setInterval(tick, 1000); tick(); }
        var dk = $("ksdoku"); if (dk) dk.addEventListener("click", function () {
          var m = $("ksdm"); m.textContent = ""; dk.disabled = true; dk.textContent = "Membuka pembayaran…";
          fetch("/ms/kisi/pesanan/" + encodeURIComponent(token) + "/bayar", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.url) throw new Error(j.error || "Gagal membuka pembayaran."); return j; }); }).then(function (j) { location.href = j.url; }).catch(function (e) { dk.disabled = false; dk.textContent = "Bayar otomatis (QRIS, VA, e-wallet)"; m.textContent = e.message; });
        });
        var bb = $("ksbayar"); if (bb) bb.addEventListener("click", function () {
          var f = $("ksbf").files[0], m = $("ksbm"); m.textContent = "";
          if (!f) { m.textContent = "Pilih foto bukti bayar dulu."; return; }
          if (f.size > 5 * 1048576) { m.textContent = "Foto terlalu besar. Maksimal 5 MB."; return; }
          bb.disabled = true; bb.textContent = "Mengirim…";
          var fd = new FormData(); fd.append("bukti", f);
          fetch("/ms/kisi/pesanan/" + encodeURIComponent(token) + "/bukti", { method: "POST", body: fd }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Gagal mengirim."); return j; }); }).then(load).catch(function (e) { bb.disabled = false; bb.textContent = "Kirim bukti bayar"; m.textContent = e.message; });
        });
      }).catch(function (e) { ps.textContent = e.message; });
    };
    load();
  }
})();
