#!/usr/bin/env python3
# Studi kasus #01: pasang gambar nyata di tahap yang punya bukti visual, ganti teks kosong "menyusul".
import json, re, shutil, time, sys
R = sys.argv[1] if len(sys.argv) > 1 else '/var/www/dikapriyadi'
ts = time.strftime('%Y%m%d%H%M%S')
p = R + '/cases.json'; shutil.copy(p, p + '.bak-' + ts)
J = json.load(open(p, encoding='utf-8'))
a = next(k for k in J['karya'] if k['id'] == 'analisis')
a['media'] = {
  'data': {'src': 'assets/k-analisa1.webp', 'alt': 'Tangkapan layar alat analisis akun TikTok yang dipakai untuk membaca data'},
  'hook': {'src': 'assets/v-analisis-sistem.webp', 'alt': 'Cuplikan video analisis: hook hari pertama kerja'},
}
json.dump(J, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
w = R + '/wb-flow.js'; shutil.copy(w, w + '.bak-' + ts)
s = open(w, encoding='utf-8').read()
old = 'Video atau foto untuk bagian ini menyusul'
assert s.count(old) == 1
s = s.replace(old, 'Tahap ini dibuktikan lewat angka di ringkasan, bukan gambar')
open(w, 'w', encoding='utf-8').write(s)
i = R + '/index.html'; shutil.copy(i, i + '.bak-' + ts)
t = open(i, encoding='utf-8').read()
t2, n = re.subn(r"wb-flow\.js\?v=\d+", "wb-flow.js?v=" + ts, t)
assert n >= 1
open(i, 'w', encoding='utf-8').write(t2)
print('OK media patched')
