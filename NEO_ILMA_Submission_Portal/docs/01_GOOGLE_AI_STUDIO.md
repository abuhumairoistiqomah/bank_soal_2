# Google AI Studio — how to use this ZIP

1. Extract the ZIP and keep the top-level folder `NEO_ILMA_Submission_Portal` intact when importing the folder or attaching its files to AI Studio.
2. The only live portal source is `apps_script/`; tell AI Studio to edit `apps_script/Code.gs`, `apps_script/Index.html`, `apps_script/Scripts.html`, or `apps_script/Styles.html` as needed.
3. `tests/`, `tools/` and `docs/` are developer-only. Do not deploy them to Apps Script.
4. This is a **Google Apps Script HTML Service** app. A local/static AI Studio preview cannot execute Apps Script server globals such as `SpreadsheetApp`, `DriveApp`, `CacheService`, `HtmlService` or client `google.script.run`. Preview behavior in AI Studio is not a substitute for GAS deployment.
5. To go live, use the Apps Script editor (manual copy of four files) or `clasp` (optional advanced import). Follow the corresponding guide.

**Do not** rename `Index`, `Scripts`, or `Styles` within GAS: the backend calls `createTemplateFromFile('Index')` and HTML includes `Styles` and `Scripts` by name.
