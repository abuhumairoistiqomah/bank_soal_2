# NEO ILMA V3.7.2h — Clean Frontend Bridge

## Basis yang dipakai
Dibangun ulang dari full-source **V3.7.1 Revision Foundation** yang telah lolos 11/11 pengujian pengguna di AI Studio. Perubahan hanya pada frontend dan file pengujian/dokumentasi.

## Fitur baru
1. Kartu materi hijau `Untuk Dikerjakan` untuk worksheet, quiz, dan latihan.
2. Kartu materi krem `Untuk Dipelajari` untuk modul, bahan ajar, PPT, dll.
3. Materi PDF yang ambigu tetap netral, tidak disalahartikan sebagai tugas.
4. Shortcut `Portal Guru` di bawah halaman utama serta dari dialog kunjungan pertama.
5. PIN **lokal di frontend**, kemudian tautan keluar ke Submission GAS. Kode dan data Submission GAS tetap terpisah.

## KONTRAK ISOLASI (jangan dilanggar)
- `api/worksheets.ts`, `api/index.ts`, `server.ts`, `Code.gs`, `src/utils/smartCache.ts`, `src/utils/resourceMetadata.ts`, `src/utils/contextualApi.ts` tidak diubah dari V3.7.1.
- Tidak ada endpoint `/api/submission-access`, proxy, penyimpanan PIN, atau request jaringan dari gerbang.
- Tidak ada perubahan terhadap GAS Submission Portal.
- Tombol portal hanya menampilkan PIN, lalu link HTTPS GAS di tab baru.
- Kode config satu-satunya di `src/config/submissionBridge.ts`.
- **Batas keamanan:** karena PIN dan alamat GAS tertanam dalam JavaScript publik, pengguna terampil dapat menemukannya. Ini hanya pagar antarmuka. URL GAS langsung tetap dapat diakses tanpa masuk lewat NEO ILMA. Jangan klaim sebagai autentikasi.

## Instalasi
- Gunakan **PERSONAL full** untuk mengganti project utama di Google AI Studio.
- Untuk **PATCH**, salin hanya file dari folder `src/` serta `scripts/` dan README pada posisi sama; jangan hapus backend.
- Jalankan `npm install`, `npm test`, `npm run build` pada perangkat yang dapat mengakses registry npm.
- Tes tambahan: `node scripts/test_v3_7_2h_frontend_bridge.mjs` dan `node scripts/test_v3_7_2h_resource_purpose.mjs`.
- Vercel: Deploy dan verifikasi `/api/worksheets?view=metadata` terhadap data asli. Perubahan antarmuka tidak memperbaiki konfigurasi upstream GAS atau masalah runtime Node yang sudah ada sebelumnya.

## Pengujian manual
1. Buka homepage; kartu hijau untuk worksheet/quiz, krem untuk modul/ppt, netral untuk tipe tidak jelas.
2. Periksa Resource View, Historical Journey, dan Pencarian Bebas.
3. Klik Portal Guru: PIN salah ditolak, PIN yang dikonfigurasi diterima.
4. Tautan GAS terbuka di tab baru; tab NEO ILMA tetap ada.
5. Ulangi dari dialog kunjungan pertama dan rute `/submission`.
6. Periksa bahwa pencarian, pemilihan kelas, cache, metadata, dan refresh tidak berubah.

## Catatan Vercel dan sumber data
V3.7.1 adalah baseline yang telah diverifikasi di AI Studio, **bukan bukti otomatis bahwa deployment Vercel production bebas error**. Jika di Vercel ada `ERR_MODULE_NOT_FOUND` atau respons GAS HTML alih-alih JSON, persoalan itu berasal dari Resource API/deployment terpisah; bukan jembatan Submission. Periksa log Vercel dan env `APPS_SCRIPT_URL` sebelum memodifikasi kode server.

## Paket SHAREABLE
Ubah `src/config/submissionBridge.ts` untuk mengisi PIN dan URL portal Anda sendiri. Paket shareable sengaja menonaktifkan link hingga dikonfigurasi.
