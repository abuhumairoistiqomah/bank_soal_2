<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/eb57d953-69cb-4965-a876-a0703bf8349e

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## NEO ILMA V3.7.2c — Kartu Materi Berwarna

- **Hijau / Untuk Dikerjakan:** Worksheet, Quiz, latihan, LKPD, dan tugas.
- **Krem / Untuk Dipelajari:** Bahan ajar, modul, PPT/slides, dan bahan belajar.
- **Putih / Netral:** jenis materi belum jelas (contoh: `Type=PDF` tanpa judul yang menandakan tugas atau bahan belajar).

Warna ini aktif di tampilan kelas, pencarian bebas, dan materi tahun sebelumnya.
Tidak perlu perubahan pada Google Apps Script, MASTER, API, cache, atau PIN Portal Guru.
Baca `README_V3_7_2c_CARD_PURPOSE.txt` untuk detail dan skenario uji.


## V3.7.2d — Resource API 500 Diagnostics

- Retains V3.7.2c green/cream cards, filters, caches, and teacher PIN shortcut.
- Adds /api/health and clearer API error diagnostics; does not alter the GAS
  data source or the /api/worksheets contract.
- The source diff proves the card coloring release did not modify the Resource API.
- Live HTTP 500 root cause still requires an AI Studio/Vercel deployment log.
- The PERSONAL archive uses the same server-side PIN configuration as V3.7.2c.
  No .env.local was present in the source archive and none has been invented.
- The SHAREABLE archive keeps the previous release's sanitized portal URL/PIN.

See README_V3_7_2d_API_500_DIAGNOSTIC.txt for debugging steps.


## V3.7.2f — Stable teacher portal link
See `README_V3_7_2f_STABLE_SUBMISSION_LINK.txt` before deploying. The teacher PIN remains enforced in the separate GAS portal.


## V3.7.2g — Vercel Node ESM & PIN Gate (Current)

The V3.7.2f direct-link behavior is superseded. This release restores the
**server-verified PIN dialog on the NEO ILMA homepage** and fixes extensionless
relative imports that crashed Vercel `/api/worksheets` before request handling.
See `README_V3_7_2g_VERCEL_ESM_PIN_RESTORE.md` for the security limitation and
deployment tests. `/api/health` reports `3.7.2g`.
