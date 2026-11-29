#!/usr/bin/env python3
# Patch teks portofolio live. Aman: backup, assert tiap penggantian, tulis hanya jika semua cocok.
import re, sys, shutil, time
P = sys.argv[1] if len(sys.argv) > 1 else '/var/www/dikapriyadi/index.html'
s = open(P, encoding='utf-8').read()
shutil.copy(P, P + '.bak-' + time.strftime('%Y%m%d%H%M%S'))
errs = []

def rep(old, new, n=1):
    global s
    c = s.count(old)
    if c != n:
        errs.append('count=%d (want %d): %s' % (c, n, old[:70]))
        return
    s = s.replace(old, new)

def rx(pat, new):
    global s
    s2, c = re.subn(pat, lambda m: new, s, count=1, flags=re.S)
    if c != 1:
        errs.append('regex miss: ' + pat[:70]); return
    s = s2

# hero
rep('<span>✦</span> AI Social Media Analyst &amp; AI Video Production Specialist',
    '<span>✦</span> AI Social Media Analyst · AI Video Production Specialist')
rep('Sistem Konten &amp; Website Berbasis AI, <em>dari riset sampai siap tayang.</em>',
    'Mengubah Data Analitik Jadi <em>Konten Video AI yang Terukur.</em>')
rep('Saya mengevaluasi konten media sosial dari data analitik dan memproduksi video pendek lewat alur kerja AI yang terstruktur. 12+ tahun di operasional dan facility management; proyek AI dan digital independen sejak Agustus 2026.',
    'Saya membantu tim memahami kenapa sebuah konten berhenti ditonton, lalu membangun sistem produksi video AI dari riset hingga siap tayang, berbekal 12+ tahun disiplin facility management dan alur kerja AI terstruktur.')
rx(r'<a href="sistem-kerja/" class="btn btn-primary">.*?Lihat demo</span></a>',
   '<a href="#proyek" class="btn btn-primary"><span>Lihat Studi Kasus &amp; Karya</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>\n<a href="assets/CV_Dika_Priyadi.pdf" download class="btn btn-outline"><span>Unduh CV (PDF)</span></a>')
# switcher
rep('data-rt="0">Untuk rekruter</button>', 'data-rt="0">Untuk HRD &amp; Rekruter</button>')
rep('data-rt="1">Untuk klien</button><button role="tab" aria-selected="false" data-rt="2">Untuk kolaborator</button>',
    'data-rt="1">Untuk Klien</button><button role="tab" aria-selected="false" data-rt="2">Untuk Kolaborator</button><button role="tab" aria-selected="false" data-rt="3">Untuk Pembelajar</button>')
rep('rekam jejak operasional. <a href="#tentang">', 'rekam jejak facility management. <a href="#tentang">')
rep('<a href="#cara-kerja">Lihat cara kerja</a></p>\n</div>',
    '<a href="#cara-kerja">Lihat cara kerja</a></p>\n<p class="rt-p" data-rtp="3" hidden>Belajar audit retensi dan alur produksi video AI. <a href="#belajar">Buka jalur belajar</a></p>\n</div>')
rep('<li>12+ tahun operasional dan facility management</li>', '<li>12+ tahun facility management</li>')
# tentang
rep('Disiplin operasional, dibawa ke kerja konten dan AI', 'Disiplin facility management, dibawa ke kerja konten dan AI')
rep('12+ tahun pengalaman kepemimpinan operasional</strong>, memimpin tim operasional di', '12+ tahun pengalaman kepemimpinan facility management</strong>, memimpin tim facility management di')
rep('pengawasan operasional harian dan pelatihan tim', 'pengawasan facility management harian dan pelatihan tim')
# kartu angka
rep('<div class="stat-label">Kepemimpinan &amp; SOP</div>',
    '<div class="stat-label">Facility management &amp; kepemimpinan tim (24–93 staf). Best Employee ISS Indonesia dan Project MRT Jakarta 2023</div>')
rep('<div class="stat-value">2 Konten</div> <div class="stat-label">dianalisis dari data bawaan Instagram dan TikTok</div>',
    '<div class="stat-value">13+ Karya</div> <div class="stat-label">Video AI di galeri</div>')
rep('<div class="stat-value">1 Episode</div> <div class="stat-label">seri Build with AI (37 detik), dirender dengan Remotion; dampak ke penonton belum diukur</div>',
    '<div class="stat-value">3 Produk</div> <div class="stat-label">Digital live: CatatanAkademik.com, heyaipeople.site, Bot WA VPS</div>')
rep('<div class="exp-wrap" id="pengalaman"',
    '<p class="stats-note" style="font-size:13px;color:#a3a3a3;margin:14px 0 0">Catatan metodologi: studi kasus saat ini pilot, yaitu 2 konten dianalisis dari data bawaan Instagram dan TikTok, dan 1 episode seri Build with AI (37 detik, dirender dengan Remotion). Dampak ke penonton belum diukur.</p>\n      <div class="exp-wrap" id="pengalaman"')
# jalur 04
rx(r'(Kirim Email</a>\s*</div>\s*</div>)',
   'Kirim Email</a>\n            </div>\n          </div>\n          <div class="lane" data-reveal style="--rd: 240ms">\n            <span class="lane-num">JALUR 04</span>\n            <h3>Belajar &amp; Mentoring</h3>\n            <p>Request breakdown: bedah alur video AI atau audit retensi konten untuk dipelajari.</p>\n            <div class="lane-actions">\n              <a class="btn btn-primary" target="_blank" rel="noopener noreferrer" data-wa="Halo Dika, saya ingin belajar alur video AI dan audit retensi konten. Boleh request breakdown?">Request breakdown</a>\n            </div>\n          </div>')
# section belajar
rep('<section class="section cta" id="kolaborasi">',
    '''<section class="section showcase" id="belajar">
      <div class="section-head">
        <span class="eyebrow" data-reveal style="--rd: 0ms">06 — BELAJAR</span>
        <h2 data-reveal style="--rd: 80ms">Belajar video AI dan analisis konten dengan alur yang sama.</h2>
      </div>
      <div class="collab-lanes">
        <div class="lane" data-reveal style="--rd: 0ms"><span class="lane-num">MODUL 1</span><h3>Audit Retensi &amp; Hook</h3><p>Membaca data analitik untuk menemukan di detik berapa penonton pergi, lalu menyusun ulang hook.</p></div>
        <div class="lane" data-reveal style="--rd: 60ms"><span class="lane-num">MODUL 2</span><h3>Alur Produksi Video AI</h3><p>GPT / Gemini, lalu Flow, ElevenLabs, dan CapCut / Remotion.</p></div>
        <div class="lane" data-reveal style="--rd: 120ms"><span class="lane-num">MODUL 3</span><h3>Interactive SOP &amp; Blueprint Belajar</h3><p>Ruang kerja demo dengan data contoh.</p><div class="lane-actions"><a class="btn btn-outline" href="sistem-kerja/">Buka Sistem Kerja</a></div></div>
      </div>
    </section>

    <section class="section cta" id="kolaborasi">''')
rep('<a href="#tentang">Tentang</a>\n          <a href="#kolaborasi">Kontak</a>\n        </div>',
    '<a href="#tentang">Tentang</a>\n          <a href="#belajar">Belajar</a>\n          <a href="#kolaborasi">Kontak</a>\n        </div>')
# hamburger <1024, teks hero tampil langsung
rep('</head>', '<style id="rev-nav">.hero [data-reveal]{opacity:1!important;transform:none!important}@media(max-width:1023px){.nav-links{display:none!important}.nav-toggle{display:inline-flex!important}}</style>\n</head>')
# video overview: preload metadata
s = re.sub(r'<video(?![^>]*preload)([^>]*v-overview)', r'<video preload="metadata"\1', s)

if errs:
    print('GAGAL, file tidak diubah:'); [print(' -', e) for e in errs]; sys.exit(1)
open(P, 'w', encoding='utf-8').write(s)
print('OK patched', P)
