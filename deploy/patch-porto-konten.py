#!/usr/bin/env python3
# Patch konten.json portofolio (teks hero, angka, facility management). Backup + assert.
import json, sys, shutil, time
P = sys.argv[1] if len(sys.argv) > 1 else '/var/www/dikapriyadi/konten.json'
J = json.load(open(P, encoding='utf-8'))
shutil.copy(P, P + '.bak-' + time.strftime('%Y%m%d%H%M%S'))
h, t = J['hero'], J['tentang']
h['badge'] = 'AI Social Media Analyst · AI Video Production Specialist'
h['judul'] = 'Mengubah Data Analitik Jadi'
h['miring'] = 'Konten Video AI yang Terukur.'
h['sub'] = 'Saya membantu tim memahami kenapa sebuah konten berhenti ditonton, lalu membangun sistem produksi video AI dari riset hingga siap tayang, berbekal 12+ tahun disiplin facility management dan alur kerja AI terstruktur.'
h['tombol'] = [
    {'gaya': 'utama', 'href': '#proyek', 'teks': 'Lihat Studi Kasus & Karya'},
    {'gaya': 'garis', 'href': 'assets/CV_Dika_Priyadi.pdf', 'teks': 'Unduh CV (PDF)'},
]
assert h['bukti'][0].startswith('12+ tahun operasional')
h['bukti'][0] = '12+ tahun facility management'
assert 'operasional' in h['jalur'][0]['teks']
h['jalur'][0]['teks'] = h['jalur'][0]['teks'].replace('operasional', 'facility management')
t['judul'] = 'Disiplin facility management, dibawa ke kerja konten dan AI'
assert 'kepemimpinan operasional' in t['paragraf'][0]
t['paragraf'][0] = t['paragraf'][0].replace('kepemimpinan operasional', 'kepemimpinan facility management').replace('tim operasional', 'tim facility management')
o = t['rekam']['item'][4]['org']
assert 'pengawasan operasional harian' in o
t['rekam']['item'][4]['org'] = o.replace('pengawasan operasional harian', 'pengawasan facility management harian')
t['angka'] = [
    {'nilai': '12+ Tahun', 'label': 'Facility management & kepemimpinan tim (24–93 staf). Best Employee ISS Indonesia dan Project MRT Jakarta 2023'},
    {'nilai': '13+ Karya', 'label': 'Video AI di galeri'},
    {'nilai': '3 Produk', 'label': 'Digital live: CatatanAkademik.com, heyaipeople.site, Bot WA VPS'},
]
json.dump(J, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('OK konten patched')
