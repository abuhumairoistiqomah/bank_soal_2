NEO ILMA V3.7.2e — FIX PIN ERROR [object Object]
================================================

Perubahan:
- src/components/SubmissionPinDialog.tsx: tidak lagi memaksa objek error
  menjadi teks [object Object]. Menampilkan diagnosis yang sesuai.
- src/utils/submissionAccessResponse.ts: parser JSON terstruktur, pesan
  HTTP 401/403/404/405/429/5xx, deteksi HTML fallback pada Preview.
- scripts/test_v3_7_2e_submission_response.mjs: 13 skenario tes.
- package.json: menambahkan tes pada rangkaian npm test.

Tidak berubah:
- api/submission-access.ts (verifikasi PIN tetap di server)
- src/utils/submissionPortal.server.ts (PIN/URL tetap memakai konfigurasi lama)
- api/worksheets.ts, server.ts, Code.gs, cache, Refresh, ResourceCard.

PENTING:
- Fix ini menyelesaikan pesan [object Object], bukan mengklaim semua
  kegagalan endpoint di AI Studio/Vercel telah diperbaiki.
- Jika setelah update tertulis HTTP 404/500/HTML, salin pesan lengkap untuk
  menelusuri deployment backend /api/submission-access.
- PIN 6 digit tetap diverifikasi di backend aplikasi NEO ILMA utama.
  Portal GAS juga harus mempertahankan perlindungannya sendiri.

CARA PASANG:
1. Cadangkan project AI Studio NEO ILMA terakhir.
2. Impor ZIP full sesuai kebutuhan atau terapkan PATCH ke project sekarang.
3. Jalankan npm test dan npm run build di environment yang memiliki dependencies.
4. Buka Portal Guru, coba PIN salah dan benar.
5. Jika gagal, catat pesan error baru; jangan menggabungkan Code.gs ke Index.html.

VERSION: V3.7.2e / PIN response hotfix
