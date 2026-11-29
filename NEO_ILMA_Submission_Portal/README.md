# NEO ILMA — Submission Portal (GAS Import-Ready)

**Version:** Submission Portal V3.7.2 + PIN gate (temporary access)

This folder is the complete Submission Portal project for **Google Apps Script**. It is **not** a React/Vite project and cannot run as a standalone web app inside the AI Studio preview because `google.script.run` / `HtmlService` require the Apps Script runtime. Google AI Studio can be used to inspect and edit these files.

## Folder map

```text
NEO_ILMA_Submission_Portal/
├── apps_script/           <-- ONLY these files belong to the GAS project
│   ├── Code.gs
│   ├── Index.html
│   ├── Scripts.html
│   ├── Styles.html
│   └── appsscript.json
├── tests/                 <-- Node tests; NEVER copy into GAS
├── tools/                 <-- local helper scripts; NEVER copy into GAS
├── docs/                  <-- import and release instructions
├── .clasp.json.example    <-- configuration template, not a credential
├── .gitignore
├── package.json           <-- local tests only (no dependencies)
└── README.md
```

### Recommended route 1 — Google Apps Script web editor
Open the **existing Submission Portal project**, create a backup, and replace only the contents of `Code.gs`, `Index.html`, `Scripts.html` and `Styles.html` with the matching files from `apps_script/`. Keep your **existing** `appsscript.json` manifest if it contains custom settings. Save, then Deploy > Manage deployments > Edit > New version > Deploy.

### Optional route 2 — clasp import/sync
`clasp` can synchronize the `apps_script/` directory to an existing GAS project. It requires your own Script ID and Google login; this ZIP does **not** contain an authenticated connection. See `docs/03_CLASP_IMPORT.md` before issuing a push. **IMPORTANT:** `clasp push` replaces the online project source with your local source; make a backup and compare all files first.

### Testing without installing dependencies

```bash
npm run check
npm test
```

These are static and simulated tests; final acceptance requires opening the deployed Apps Script web app and checking PIN access, upload, approval and revision.

### Source preservation
The four Apps Script source files in the PERSONAL build were copied **byte-for-byte** from the most recent PIN-enabled portal release. No UI or business-logic changes were made during folder reorganization.

### Private vs shareable
- **PERSONAL:** retains the original spreadsheet configuration, portal PIN and admin PIN. Keep private.
- **SHAREABLE:** does not include spreadsheet ID, access PIN, admin PIN or private WhatsApp destination. Configure these before use; not deploy-ready as-is.
- **PATCH:** same four actual GAS files with the original configuration, for selectively replacing your GAS project. Keep private.
