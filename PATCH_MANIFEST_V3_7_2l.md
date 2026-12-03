# NEO ILMA V3.7.2l PATCH — dari V3.7.2k

## Terapkan pada path berikut (nama file jangan diubah)
- `src/data/subjectCatalog.ts` — ganti seluruh isi: katalog mapel resmi untuk 24 kelas.
- `scripts/test_cases.ts` — satu baris: tes V3.5.1 memakai katalog kosong `{}` agar tidak terpengaruh katalog resmi.

Tidak ada file dihapus. Tidak ada perubahan pada `api/`, `server.ts`, komponen React, Apps Script, atau database.

## Aturan katalog
- Mapel ujian praktik/proyek tidak dimasukkan.
- Quran: mengikuti AL-QUR'AN / TAJWID yang sudah ada di MASTER; kelas tanpa keduanya diberi TAJWID.
- PE dan TEMATIK ada di semua kelas.
- Mapel "(PM)" terpisah dari mapel reguler. 6 Inter dan 12 AE memakai PKN (PM).
- 6 MQ = daftar 5 MQ + IPS + PKN.
- 11 AE "PKn - B. Indo" dipisah menjadi PKN dan BAHASA INDONESIA.
- Katalog bersifat tambahan: mapel yang sudah ada di MASTER tetap tampil.

## Verifikasi manual di Google AI Studio
1. Pilih 12 MQ: semua mapel katalog tampil; yang kosong bertanda "Belum ada materi".
2. Pilih 2 Inter: PE, PKN, TAJWID tampil; tidak ada kartu ganda.
3. Klik mapel kosong, lalu kembali ke daftar mapel.
