# Auth Setup (Login / Register / Google Sign-In)

## Where the secrets live now

The credentials this API needs used to be committed to `appsettings.json`. That
file is public the moment the repo is, so anything in it — the JWT signing key,
the Google OAuth secret, the Gmail app password — is
burned and must be rotated. They have been moved out:

| What | Where it lives now |
| --- | --- |
| `Jwt:Secret`, `Google:*`, `EmailSettings:Password`, AI provider keys | `backend/Link.Dev.Portfolio.Api/appsettings.Secrets.json` (gitignored), or environment variables |
| Non-secret defaults (connection string, issuer/audience, CORS origins) | `appsettings.json` / `appsettings.Development.json`, committed as normal |

**Rotate every credential listed above.** History in the repository still contains
them, so removing them from the working tree does not make them secret.

Environment variables use the `Section__Key` form and take precedence over the JSON
files, which is the right choice for the deployed host:

```bash
Jwt__Secret=...  Google__ClientId=...  Google__ClientSecret=...
EmailSettings__Password=...
```

`appsettings.Secrets.json` is loaded only when the environment is **not**
Production, so it is never read from a published output folder.

If `Jwt:Secret` is missing or shorter than 32 characters the API now **refuses to
start** with a clear message. That is intentional: previously the issuer silently
fell back to a hardcoded key that is also published here.

## Fixing "The given origin is not allowed for the given client ID"

Google refuses to mint a credential until the development origin is explicitly
allowed in Google Cloud Console; this is an OAuth client setting, not something
the frontend can bypass. Local development keeps the Google button hidden until
that setup is complete, rather than showing a sign-in option that cannot work.

1. Open <https://console.cloud.google.com/apis/credentials>.
2. Select the OAuth 2.0 client whose id matches `Google:ClientId`.
3. Under **Authorized JavaScript origins**, add each origin exactly, including the
   scheme and port — no trailing slash, no path:
   - `http://localhost:4200`
   - `https://your-production-domain`
4. Save, then hard-reload (`Ctrl+Shift+R`). Google caches the credential list, so
   it can take a minute or two to take effect.
5. Set `googleClientId` in `Frontend/src/environments/environment.ts` to the
   same client ID configured as `Google:ClientId` by the backend.

The console entry you are looking for is:

```
[GSI_LOGGER]: The given origin is not allowed for the given client ID.
```

## Degraded behaviour when a channel is not configured

Login and register no longer strand the user when email (SMTP)
delivery is unavailable:

- `POST /api/OAuth/Login` returns the JWT directly, skipping the OTP step.
- `POST /api/OAuth/Register` activates the account and returns the JWT directly.
- The frontend detects a token in the response and goes straight to the dashboard.

Two things to be aware of:

- Verification is the **emailed confirmation link and nothing else**. The 6-digit
  code channel was removed from login and registration, so `/admin/auth-settings`
  and the admin dashboard offer only `EmailLink`; `PUT /api/AdminSettings` rejects
  `PhoneOtp` and `Both`, and a row stored with either value is reported as
  `EmailLink`.
- When email delivery is not configured, the code cannot be sent at all, so the
  flow degrades instead of gating the account: login signs the user in directly and
  registration marks the address confirmed. Set `EmailSettings:Password` (a Gmail
  app password) or `EMAIL_APP_PASSWORD` to enable the email channel.
- The dashboard's `IsActive` flag controls whether the public portfolio is
  published. Hiding a portfolio does not disable its owner's account or invalidate
  existing login tokens; it only removes the portfolio from public profile routes
  and the sitemap.

## Password policy

The client and the server now agree: **8+ characters, at least one uppercase
letter, one digit and one symbol.** Previously the register form asked for only 6
characters plus a digit while Identity demanded something else, so a user could
satisfy the form and still be rejected by the API.

## Admin accounts

`POST /api/OAuth/Register-Admin` has been **removed**. It had no `[Authorize]`
attribute, so any anonymous caller could create an account holding the `Admin`
role and receive a signed JWT carrying it — which made the app's only
`[Authorize(Roles = "Admin")]` surface completely bypassable.

To promote someone, do it against the database:

```sql
-- Find the roles that exist
SELECT Name FROM AspNetRoles;

-- Attach the Admin role to a user (Id from AspNetUsers)
INSERT INTO AspNetUserRoles (UserId, RoleId)
SELECT u.Id, r.Id
FROM AspNetUsers u, AspNetRoles r
WHERE u.Email = 'someone@example.com' AND r.Name = 'Admin';
```

They must sign in again to receive a token carrying the new role.

## Demo content

`DemoData:Enabled` in `appsettings.Development.json` seeds a demo account
(`mohammed@example.com` / `<E2E_PASSWORD from the environment>`) with content and generated cover images
for every public and CV section. Set `DemoData:Overwrite` to reseed, or
`DemoData:Enabled` to `false` to skip it. It only runs outside Production.

## Deploy

`backend/deploy.ps1` publishes from source. After changing configuration,
re-run it — and remember to set the secrets as **environment variables** on the
host rather than in a file that ships inside the published folder.
