#!/usr/bin/env bash
# Rilis Catatan Akademik "koin": sistem koin & akun gratis, Audit/Cek/Parafrase terbaru, impor artikel .md,
# peta warna mode gelap, daftar temuan Audit ringkas, Kalkulator/Sitasi/Pas Foto, dsb. (branch feat/koin).
#
# Aman (pola sama dengan update-ca-final.sh):
#  - Setiap berkas kode di VPS harus SAMA dengan salah satu versi yang dikenal atau belum ada.
#    Ada perubahan lain -> berhenti tanpa mengubah apa pun.
#  - package.json (dependensi) di VPS harus sama dengan rilis; bila beda -> berhenti (npm install tidak dijalankan otomatis).
#  - Backup berkas kode + database dulu; cek sintaks; verifikasi setelah restart; rollback otomatis bila gagal.
#  - Bila ca-lock terpasang: dibuka hanya selama rilis, lalu dikunci lagi (juga saat rollback).
#  - Tidak menyentuh panel/landing nextaja (admin/index.html, public/index.html) maupun data/.
# Jalankan sebagai root di VPS:  bash update-koin.sh <commit>
set -euo pipefail
REF="${1:?pakai: update-koin.sh <commit>}"
APP="${APP:-/var/www/mahyra-serv}"
KNOWN=(c36b8d7 cb1219b f1488f3 9058f62 5d485f9 6b3235e 584f923 7f9b3c0 15ae031 9f8394f f615645 64745cd b9539c7 e240e11 1934b48 af30edc dc7920b 1100bee 8152b86 3f22729 3b4a4ad 4a8173f 5e916ef a9a3d0e 6b8eb1a cb563df 45986a1 4dbb308 febcad2 acc76f4 e92d00f b89b9d4 d3321cb ea4b557 4a8953e 3f29ccc e31a933 08cf5f2 12cfe4a dc31d36 c7f60c8 1b5c15a ec8523c 091972e 54d72bc 1574580 b623210 b3ad6ff 40d7848 bc2a821 256add9 1c861f1 8aaef92 4adfff0 ac04263 fbd0646 c5aed04 1366e15 3520907 beee9ca 30de5e8 8430614 e9dc347 24d1beb c8ef2a9 6c293b0 1dd323d 394b043 453b928 07d62b2 25df56b feabda8 cc24c43 728e5dd a5060eb bef8f54 c2a6ac3 4e42d58 825ff86 2857817 8b3ca4a 2857817 697e6cf 0253bf6)
# Versi yang pernah sukses dirilis oleh skrip ini dicatat otomatis di VPS dan ikut dianggap dikenal: tidak perlu menambah daftar KNOWN lagi.
REL=/root/.koin-released; [ -f "$REL" ] && while read -r k; do [ -n "$k" ] && KNOWN+=("$k"); done < "$REL"
GH="${GH:-https://codeload.github.com/akihabara-fuji/akihabara-store/tar.gz}"
cd "$APP"

T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
# Unduhan disimpan di cache (commit tidak pernah berubah) dan diulang otomatis bila koneksi ke GitHub putus-putus.
# Bila gagal di tengah jalan, jalankan lagi: yang sudah terunduh tidak diunduh ulang.
CACHE=/var/cache/update-koin; mkdir -p "$CACHE"
dl(){ local f="$CACHE/$1.tar.gz"; if [ ! -s "$f" ]; then curl -fsSL --retry 8 --retry-delay 4 --retry-all-errors --connect-timeout 25 -o "$f.part" "$GH/$1" || { rm -f "$f.part"; echo "BERHENTI: gagal mengunduh $1 dari GitHub. Tidak ada yang diubah. Jalankan lagi sebentar lagi."; exit 1; }; mv "$f.part" "$f"; fi; mkdir -p "$2"; tar xzf "$f" -C "$2" --strip-components=1; }
dl "$REF" "$T/new"
for k in "${KNOWN[@]}"; do dl "$k" "$T/$k"; done

# nama proses PM2: boleh diisi PM_NAME, kalau kosong dicari sendiri (catatanakademik di VPS Contabo)
PM_NAME="${PM_NAME:-}"
if [ -z "$PM_NAME" ]; then for n in catatanakademik nextaja; do pm2 describe "$n" >/dev/null 2>&1 && { PM_NAME="$n"; break; }; done; fi
[ -n "$PM_NAME" ] && pm2 describe "$PM_NAME" >/dev/null 2>&1 || { echo "BERHENTI: proses PM2 tidak ditemukan. Tidak ada yang diubah."; exit 1; }
CWD=$(pm2 jlist | PM_NAME="$PM_NAME" node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const p=JSON.parse(s.slice(s.indexOf('[{'))).find(x=>x.name===process.env.PM_NAME);console.log(p?p.pm2_env.pm_cwd:'')})")
[ "$(readlink -f "$CWD")" = "$(readlink -f "$APP")" ] || { echo "BERHENTI: PM2 $PM_NAME berjalan di $CWD, bukan $APP. Tidak ada yang diubah."; exit 1; }
# situs harus sudah terjangkau lewat nginx server ini dan berjalan sebagai domain akademik, SEBELUM apa pun diubah
CA="${CA_HOST:-catatanakademik.com}"
x=$(curl -s -o /dev/null -w '%{http_code}' --resolve "$CA:443:127.0.0.1" "https://$CA/ads.txt" || true)
[ "$x" = 200 ] || { echo "BERHENTI: https://$CA/ads.txt lewat nginx lokal = $x (harus 200). Cek nginx, sertifikat, atau ACAD_URL. Tidak ada yang diubah."; exit 1; }
echo "PM2: $PM_NAME di $APP"

# dependensi harus sama (rilis ini tidak menambah paket)
dep(){ node -e "const p=require('$1');console.log(JSON.stringify([p.dependencies,p.optionalDependencies]))"; }
[ "$(dep "$APP/package.json")" = "$(dep "$T/new/package.json")" ] || { echo "BERHENTI: dependensi package.json di VPS beda dengan rilis. Tidak ada yang diubah."; exit 1; }

mapfile -t FILES < <(cd "$T/new" && { ls server.js sitemap.js blog-akun.js blog-import.js blog-seo.js blog-cover.js rev-metopen.png; find parafrase admin-ca public/assets/galeri public/assets/fonts -type f; ls public/assets/ca-blog.css public/assets/blog.css public/assets/admin-blog-seo.css public/assets/admin-blog-seo.js; } | sort)
echo "Memeriksa ${#FILES[@]} berkas…"
bad=0
for f in "${FILES[@]}"; do
  [ -e "$f" ] || continue
  cmp -s "$f" "$T/new/$f" && continue
  ok=0; for k in "${KNOWN[@]}"; do [ -f "$T/$k/$f" ] && cmp -s "$f" "$T/$k/$f" && ok=1 && break; done
  [ $ok = 1 ] || { echo "  TIDAK DIKENAL: $f (diubah $(stat -c %y "$f" | cut -d. -f1))"; bad=1; }
done
[ $bad = 0 ] || { echo "BERHENTI: ada berkas di VPS yang berubah di luar versi yang dikenal. Tidak ada yang diubah. Kirim daftar di atas untuk dicek."; exit 1; }
echo "Semua berkas dikenal."

STAMP=$(date +%Y%m%d-%H%M%S)
BK=/root/koin-backup-$STAMP.tgz
BKDB=/root/koin-parafrase-$STAMP.db
EXIST=(); for f in "${FILES[@]}"; do [ -e "$f" ] && EXIST+=("$f"); done
# berkas jasa pengerjaan tugas yang dihapus permanen di rilis ini (ikut dicadangkan, lalu dibuang)
GONE=(parafrase/pages/hub.html parafrase/pages/cek.html parafrase/pages/cek.js parafrase/pages/layanan.html parafrase/pages/layanan.js parafrase/pages/tutorial-online.html parafrase/pages/tutorial.js parafrase/pages/tutorial.css)
for f in "${GONE[@]}"; do [ -e "$f" ] && EXIST+=("$f"); done
tar czf "$BK" -C "$APP" "${EXIST[@]}"
printf '%s\n' "${FILES[@]}" > "$BK.files"
node -e "require('$APP/node_modules/better-sqlite3')('$APP/data/parafrase.db',{readonly:true}).backup('$BKDB').then(()=>console.log('backup database ok'))"
echo "Backup berkas: $BK"; echo "Backup database: $BKDB"

LOCK=0; command -v ca-lock >/dev/null && LOCK=1
relock(){ [ $LOCK = 1 ] && ca-lock lock >/dev/null && echo "Kode dikunci lagi (ca-lock)." || true; }
rollback(){
  echo "GAGAL -> rollback dari $BK"
  for f in "${FILES[@]}"; do case " ${EXIST[*]} " in *" $f "*) ;; *) rm -f "$APP/$f";; esac; done
  tar xzf "$BK" -C "$APP"
  pm2 restart "$PM_NAME" --update-env >/dev/null || true
  relock
  echo "Berkas dikembalikan. Database: server baru menambah tabel/kolom saja; bila perlu pulihkan dari $BKDB (hentikan app dulu)."
}
trap 'echo "GAGAL di baris $LINENO: $BASH_COMMAND"; rollback; rm -rf "$T"' ERR

for f in "${FILES[@]}"; do case "$f" in *.js) node --check "$T/new/$f";; esac; done
[ $LOCK = 1 ] && ca-lock unlock >/dev/null && echo "Kunci dibuka sementara untuk rilis."
for f in "${FILES[@]}"; do mkdir -p "$(dirname "$APP/$f")"; cp "$T/new/$f" "$APP/$f"; done
for f in "${GONE[@]}"; do rm -f "$APP/$f"; done
# nama lama di teks yang tampil (landing dan tab admin) diganti; alamat/href tidak disentuh
for f in public/index.html admin/index.html; do [ -f "$APP/$f" ] && sed -i "s/Ruang Akademik UT/Catatan Akademik/g; s/Ruang Akademik/Catatan Akademik/g" "$APP/$f"; done

pm2 restart "$PM_NAME" --update-env >/dev/null
sleep 5
# cek lewat nginx di server ini (HTTPS, seperti pengunjung)
c(){ curl -s -o /dev/null -w '%{http_code}' --resolve "$1:443:127.0.0.1" "https://$1$2"; }
cl(){ curl -sL -o /dev/null -w '%{http_code}' --resolve "$1:443:127.0.0.1" "https://$1$2"; }
get(){ curl -fsS --resolve "$1:443:127.0.0.1" "https://$1$2"; }
has(){ local b; b=$(get "$1" "$2") || return 1; [[ "$b" == *"$3"* ]]; }
CA="${CA_HOST:-catatanakademik.com}"
for u in / /blog /sitemap.xml /robots.txt /admin/ /tugas-ut /ms/privasi /ads.txt /portal-ut /kalkulator-nilai-ut /ms/layanan/config /ms/galeri /buat-cv-ats /sampul-tugas /surat-lamaran /tracker-kelulusan /kalender-akademik /panduan-maba /kisi-kisi /kisi-kisi/spin4401-filologi /kisi-kisi/ekma4111-pengantar-bisnis/ /kisi-kisi/adbi4130-pengantar-administrasi-niaga /kisi-kisi/indeks/a /kisi-kisi/prodi/akuntansi-s1 /ms/kisi/list; do x=$(c $CA "$u"); echo "$CA$u $x"; [ "$x" = 200 ] || { [ "$x" = 301 ] && case "$u" in /buat-cv-ats|/surat-lamaran) true;; *) false;; esac; }; done
for u in /ruangakademikut /ruangakademikut/layanan /ruangakademikut/assets/studio.js /ruangakademikut/assets/parachute.js; do x=$(cl $CA "$u"); echo "portal CA ${u##*/} $x"; [ "$x" = 200 ]; done
x=$(c $CA /ruangakademikut/audit); echo "portal CA audit $x"; [ "$x" = 200 ] || [ "$x" = 301 ]
for u in /layanan /layanan-ut /cek-parafrase-mandiri; do x=$(c $CA "$u"); echo "jasa lama $u $x"; [ "$x" = 301 ]; done
has $CA /ms/privasi 'adssettings.google.com' || { echo "Kebijakan privasi baru tidak tampil"; false; }
has $CA /sitemap.xml 'kisi-kisi/indeks/a</loc><lastmod>' || { echo "Sitemap tidak memuat indeks kisi-kisi"; false; }
has $CA /sitemap.xml "kisi-kisi/prodi/akuntansi-s1</loc>" || { echo "Sitemap tidak memuat prodi kisi-kisi"; false; }
has $CA /admin/ 'Admin · Catatan Akademik' || { echo "Panel admin CA tidak tampil di /admin"; false; }
has $CA /ms/layanan/config 'metopen' || { echo "Konfigurasi layanan tidak terbaca"; false; }
echo "Isi halaman: OK"
for u in /ms/admin/ca/me /ms/admin/posts /ms/admin/ca/orders /ms/admin/studio/NA-0 /ms/admin/kisi; do x=$(c $CA $u); echo "API $u tanpa login: $x"; [ "$x" = 401 ]; done
has $CA /ms/admin/studio-page 'id="mB"' || { echo "Halaman Studio tidak tampil"; false; }
x=$(c $CA /halaman-tidak-ada); echo "404: $x"; [ "$x" = 404 ]
trap - ERR
relock
echo "$REF" >> "$REL"

echo
echo "SELESAI. Versi $REF aktif."
# permintaan pemilik: cadangan kode dan unduhan dibuang; cadangan database (data pelanggan) disimpan
rm -f /root/koin-backup-*.tgz /root/koin-backup-*.tgz.files; rm -rf "$CACHE"
echo "Cadangan kode dihapus. Data pelanggan: $BKDB"
