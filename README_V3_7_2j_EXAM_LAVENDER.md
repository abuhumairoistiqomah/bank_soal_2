# NEO ILMA V3.7.2j — Exam Preparation Lavender Cards

## Baseline
Based strictly on **V3.7.2i — Vercel ESM Stable Fix** (PERSONAL / SHAREABLE).

## What changes
- Purple/lavender resource cards (`#F1ECFF`) for all exam-preparation resources whose `Type`, `Task_Name`, `Topic`, or `Chapter` contains a **complete token** of: **STS, ASTS, SAS, ASAS, SAT, ASAT, Try Out, Try-out, Tryout**.
- Supports mixed case, punctuation/separators, and plural `Tryouts`.
- Card badge: **PERSIAPAN UJIAN**. This context controls the *background color* only.
- Existing purpose information is retained independently as a secondary label, **UNTUK DIKERJAKAN** or **UNTUK DIPELAJARI**, when supported by the resource metadata.
- Primary button remains **Kerjakan / Pelajari / Buka** depending on resource purpose, but turns violet on exam cards.
- Non-exam resources retain **green** for work, **cream** for study, **white** for ambiguous/unknown.
- Shared `ResourceCard` means this change applies to semester resources, Historical Journey, and Free Search.
- No new MASTER columns, backend requests, GAS code, caches or submission integration.

## Classification examples

| Type | Task_Name | Chapter/Topic | Color | Badge(s) |
|---|---|---|---|---|
| Worksheet | Latihan STS Matematika | - | Lavender | Persiapan Ujian + Untuk Dikerjakan |
| Quizizz | Try-out Bahasa Inggris | - | Lavender | Persiapan Ujian + Untuk Dikerjakan |
| Learning Material | Rangkuman ASAS | - | Lavender | Persiapan Ujian + Untuk Dipelajari |
| PPTX | Presentasi ASTS | - | Lavender | Persiapan Ujian + Untuk Dipelajari |
| PDF | Tryout | - | Lavender | Persiapan Ujian (intent not inferred) |
| Worksheet | Multiplication Practice | - | Green | Untuk Dikerjakan |
| Modul | Sistem Pencernaan | - | Cream | Untuk Dipelajari |
| PDF | Bilangan Bulat | - | White | none — unspecified |

`Saturday` does not match SAT and `Sasaran` does not match SAS. Because matching is case-insensitive, a standalone Indonesian word "asas" in a title is ambiguous; review such cases manually if they occur. This display-only classification does **not** indicate official exam status or compulsory homework.

## Deployment procedure
1. Back up V3.7.2i first. Import the **PERSONAL** full-source ZIP to your AI Studio project (or merge the PATCH **only onto V3.7.2i**).
2. Check Node ESM: `npm run test:vercel-esm`.
3. Check new exam classifier: `node scripts/test_v3_7_2j_exam_cards.mjs`.
4. Run `npm test` and `npm run build` in a machine with dependencies installed.
5. In Preview, verify a worksheet STS, module ASAT, Try Out and an ordinary non-exam file.
6. Verify context filters/history/free search, teacher PIN/link, cached data, `/api/worksheets?view=metadata`.
7. Deploy to Vercel only after previews pass. V3.7.2j does not change a failing GAS reader URL or Vercel deployment configuration.

## Isolation contract
The following files must remain byte-identical to V3.7.2i:
`api/worksheets.ts`, `api/index.ts`, `server.ts`, `Code.gs`, `src/assets/apps-script/Code.gs`, `src/utils/smartCache.ts`, `src/components/SubmissionPinDialog.tsx`, `src/config/submissionBridge.ts`, `src/utils/submissionBridge.ts`.

## Security
PERSONAL contains the existing frontend PIN and Submission GAS URL and is for private use. SHAREABLE blanks those values. Client-side PIN does not protect direct GAS URL access; this limitation is unchanged.

## Testing limits
- Exam classification tests and offline Node ESM smoke tests run without live GAS.
- Full `npm run build` and `npm test` need installed npm dependencies and live deployment/preview must be verified by the operator.
