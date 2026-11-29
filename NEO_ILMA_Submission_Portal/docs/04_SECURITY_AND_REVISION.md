# Operational notes — PIN gate and revision

- PIN access is a **temporary shared gate** (not identity proof). The source checks the PIN on the server and issues a short-lived session token.
- Admin approval uses a separate PIN. The browser uploader dropdown is **not** authenticated teacher identity.
- Files created before admin approval may still occupy Google Drive storage. Rate limiting and scanner/admin RPC hardening are future work.
- PENDING/REJECTED submissions do not update `NEO_ILMA_REVISION`.
- Revision is updated after a successful MASTER append. The global coverage flag remains FALSE until scanner/manual-edit pathways are covered.
- The revision reader and main React/Vite NEO ILMA project are separate projects; don't paste them into this Submission Portal.
- Never publish PERSONAL or PATCH code on public GitHub or upload it to an untrusted shared environment; it contains server-side private configuration.
