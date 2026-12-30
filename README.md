# HPP & Margin UMKM (web-hpp)

Kalkulator HPP per porsi, margin kotor/bersih, susut bahan, perbandingan kanal jual, simulasi bundling, dan BEP bulanan yang berjalan penuh di browser (localStorage, tanpa server dan tanpa akun).

## Fitur
- HPP & Susut: hitung modal bahan mentah + persentase susut per batch, dibagi per porsi.
- Margin Kotor vs Bersih: pisahkan laba terhadap bahan dari laba bersih setelah operasional dan fee kanal.
- Target Harga & BEP: rekomendasi harga minimal sesuai target margin serta estimasi unit impas bulanan.
- Perbandingan Kanal & Bundling: bandingkan jual langsung/QRIS dengan marketplace, plus uji paket isi ganda dan diskon.
- Manajemen Resep: multi-resep, duplikat, bulatkan harga (500/1.000), undo snapshot 1x, salin ringkasan, ekspor CSV, Backup/Import JSON, dan mode cetak.

## Teknologi
- HTML, CSS, dan Vanilla JavaScript (tanpa framework/build step).
- Font: Plus Jakarta Sans & JetBrains Mono.
- Penyimpanan lokal di browser (localStorage).

## Menjalankan di Lokal
Jalankan: python3 -m http.server 8000 lalu buka http://localhost:8000/index.html.

## Catatan
Penulisan kode dan debugging dibantu AI; perancangan rumus, integrasi, serta pengujian dilakukan mandiri oleh Danang Widi Kusuma.
