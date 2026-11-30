# Production deploy artifacts (orphan branch)

This branch contains **ready-to-run build output** — it is NOT source code.
MonsterASP (`mohammedzaghloul.runasp.net`, site `site112657`) deploys it with
the **Static** git-deploy type, which copies the branch content to `/wwwroot`
exactly as committed.

- Structure: ASP.NET Core API binaries at the root + the built Angular SPA in
  `wwwroot/` (the API serves the SPA from its own origin).
- Regenerate from source: run `deploy.bat` at the repo root, then refresh this
  branch with the new contents of `deploy\Backend\`.

## appsettings.json is intentionally absent

The repository is **public**, so the real configuration (JWT signing secret,
SQL Server connection string with its password) is never committed here —
leaking a JWT secret would let anyone forge valid auth tokens.

Provisioning: patch a local copy with `scripts\patch-prod-appsettings.ps1`
(set `DB_CONNECTION_STRING` first) and upload `appsettings.json` to the server
root via FTP/WebFTP once, after the first deploy. Redo it if a redeploy wipes it.
