/* Saklar jasa pengerjaan tugas. Default TUTUP (kebijakan Google: enabling dishonest behavior).
   Pesanan lama tetap terbaca dan revisi gratisnya tetap jalan. Hanya JASA_TUGAS=1 yang membuka lagi. */
"use strict";
const buka = () => process.env.JASA_TUGAS === "1";
const PESAN = "Layanan ini sudah ditutup. Panduan belajar gratis ada di /tugas-ut.";
const KE = "/tugas-ut";

/* Buang ajakan jasa dari HTML halaman statis (satu tempat, bukan di tiap file). */
function bersihkan(h) {
  if (buka()) return h;
  return h
    .replace(/<p class="note"[^>]*>Butuh bantuan tugas, diskusi, atau metopen\?[\s\S]*?<\/p>/g, "")
    .replace(/<div class="card"[^>]*><b>Butuh pendampingan\?<\/b>[\s\S]*?<\/div>/g, "")
    .replace(/<div class="card" id="ctaPar"[\s\S]*?<\/div>/, "")
    .replace(/<nav class="alur"[\s\S]*?<\/nav>/g, "")
    .replace(/<a [^>]*href="\/ruangakademikut\/cek-parafrase-mandiri"[^>]*>[\s\S]*?<\/a>/g, '<a href="/ruangakademikut/bedah-laporan" style="color:var(--link);font-weight:700">Bedah Laporan</a>')
    .replace(/<section class="s" id="layanan">[\s\S]*?(?=<section class="s" id="faq">)/, "")
    .replace(/<section class="s" id="ulasan" hidden>[\s\S]*?<\/section>/, "")
    .replace(/<a [^>]*href="[^"]*#(?:ulasan|layanan)"[^>]*>[\s\S]*?<\/a>/g, "")
    .replace(/<div><b data-to="(?:2100|17400)"[\s\S]*?<\/div>/g, "")
    .replace(/<div class="card rule rv"><b>(?:Bagaimana cara bayarnya|Berapa lama hasil dikirim)\?<\/b>[\s\S]*?<\/div><\/div>/g, "")
    .replace("Catatan Akademik adalah layanan pendamping mahasiswa yang berdiri sendiri.", "Catatan Akademik adalah situs panduan belajar independen. Kami tidak mengerjakan tugas atau ujian.");
}
module.exports = { buka, bersihkan, PESAN, KE };
