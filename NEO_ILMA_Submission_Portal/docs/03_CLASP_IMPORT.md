# Optional: import/sync with Google clasp

`clasp` is the official Apps Script command-line tool. This setup targets an **existing** project. The package intentionally does NOT include `.clasp.json` because your Script ID is private and was not supplied.

## Setup (requires internet, Node.js and a Google account authorized to edit the GAS project)

From the folder `NEO_ILMA_Submission_Portal`:

```bash
npm run check
node tools/configure-clasp.mjs YOUR_EXISTING_GAS_SCRIPT_ID
npx @google/clasp login
npx @google/clasp status
```

**BEFORE PUSHING:** back up the script currently in GAS. If its `appsscript.json` has custom settings, merge those into `apps_script/appsscript.json` first. If the script has extra GAS files outside the four listed here, **DO NOT PUSH** until they are included in `apps_script/`; `clasp push` can replace/remove online files that aren't present locally.

Only after reviewing the list of files and confirming the target Script ID:

```bash
npx @google/clasp push
```

Then publish via **Deploy > Manage deployments > Edit > New version > Deploy** in GAS; source sync does not automatically publish a new web app version.

The generated `.clasp.json` is ignored by git and does not belong inside the `apps_script/` directory. `rootDir` is `apps_script`.

Official references:
- Google Developers, *Use the command-line interface with clasp* (accessed 2026): https://developers.google.com/apps-script/guides/clasp
- google/clasp config file documentation (accessed 2026): https://github.com/google/clasp/blob/master/docs/config-files.md
