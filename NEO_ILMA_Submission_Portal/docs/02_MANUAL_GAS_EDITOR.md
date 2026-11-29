# Manual import into an existing Google Apps Script project

**Important:** The Apps Script web editor does not provide a reliable one-click ZIP-project import. These files are **copy/paste ready**; use `clasp` if you want directory-to-project sync.

1. Open your existing Submission Portal at script.google.com and make a backup/version first.
2. Confirm the editor has script file `Code.gs` and HTML files `Index.html`, `Scripts.html`, `Styles.html`.
3. Open `apps_script/Code.gs` from this package. Replace contents of the GAS `Code` file (do not paste the `.gs` extension into the UI name).
4. Replace contents of the three HTML files with their respective `apps_script/*.html` contents. Do not rename files because the template uses `include('Styles')` and `include('Scripts')`.
5. Keep the current project's manifest if it has special permissions/settings. Our `apps_script/appsscript.json` is a **minimal generic manifest**, not a copy of your existing manifest.
6. Save and select **Deploy > Manage deployments > Edit > New version > Deploy** to update the existing `/exec` URL.
7. Open the `/exec` URL. Test an incorrect PIN, the correct PIN, Quick Add (PENDING), an admin approval, and `NEO_ILMA_REVISION` update.

**Security:** The PERSONAL/PATCH versions include private values in server-side code. Never share them publicly or paste them in prompts or source-control repositories. Consider migrating credentials to Script Properties later.
