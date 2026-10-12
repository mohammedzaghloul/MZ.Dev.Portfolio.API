# Google Sign-In setup

The CV Builder signs users in with Google **and** with email/password. Both return the same
JWT and the same browser session — there is only one auth system.

This file lists what **you** must do in the Google Cloud Console, and which configuration
keys must match on both sides of the wire.

---

## 1. What the code already does (nothing to do here)

| Concern | Where | What it does |
|---|---|---|
| Renders the button | `Frontend/src/app/features/auth/google-signin/google-signin.component.ts` | Loads Google Identity Services and renders the official button |
| Sends the credential | `Frontend/src/app/core/services/auth.service.ts` → `loginWithGoogle()` | POSTs the ID token to `POST /api/OAuth/Google` |
| Validates it | `backend/.../Services/AccountServicse.cs` → `LoginWithGoogleAsync()` | `GoogleJsonWebSignature.ValidateAsync` with `Audience = Google:ClientId` |
| Creates or links the user | same method | Looks up by **normalised, verified** email; creates the account only if none exists |
| Issues the session | same method | `IssueTokenForAsync` — the identical JWT the password login returns |

Validation is server-side and complete:

- **Audience** must equal our Client ID, so a token minted for another app is rejected.
- **Signature, issuer and expiry** are verified by Google's own library against Google's
  public keys.
- **`email_verified` must be true.** An unverified Google address cannot provision an account.
- A failed credential returns **401 Unauthorized**, so the frontend knows to clear the stale
  token and let the user sign in again.

A real Google sign-in cannot be automated in a test (it requires a human and a real Google
account). The end-to-end run is therefore verified as far as automation allows: the button
renders, and the backend is shown to reject a forged token with 401.

---

## 2. What you must do in Google Cloud Console

1. Open **APIs & Services → Credentials**.
2. Select the OAuth 2.0 client used by this project
   (`979804670349-4ffivumhmbd56la07esa7vfgbqnlak0j.apps.googleusercontent.com`).
3. Under **Authorized JavaScript origins**, add every origin the app is served from:

   | Origin | When |
   |---|---|
   | `http://localhost:4200` | local Angular dev server |
   | `http://127.0.0.1:4200` | local, if you open the site by IP |
   | `https://<your-production-domain>` | production |

4. Under **Authorized redirect URIs**, add the same values (GSI accepts them as URIs too).
5. **Save**. The change takes effect within a few minutes.

> **This is the only thing that can make the button work locally.** Google rejects the
> request before any of our code runs if the origin is not listed. No amount of code
> change can fix that.

### Why you may have seen a Google error for `localhost`

Google reports `Error 400: invalid_request` / `origin_mismatch` in the browser console when
the page origin is not in the list above. The exact origin must match — `http://localhost:4200`
and `http://127.0.0.1:4200` are **different origins** and both need to be listed.

---

## 3. Configuration keys that must match

The Client ID appears in three places. All three must be the **same value**.

| Key | File | Type |
|---|---|---|
| `googleClientId` | `Frontend/src/environments/environment.ts` | public (safe in a browser) |
| `googleClientId` | `Frontend/src/environments/environment.prod.ts` | public |
| `Google:ClientId` | `backend/Link.Dev.Portfolio.Api/appsettings.Development.json` (or user-secrets) | public |

Only the **Client ID** is a public value. The **Client Secret** is never needed: Google
Identity Services returns a signed ID token that is verified against Google's public keys,
so the backend does not exchange a code for a token and never needs the secret.

If `googleClientId` is empty, the frontend hides the button and the backend refuses the
request with *"Google sign-in is not configured on the server."* — by design, so a
half-configured deployment fails visibly rather than silently.

To set the backend value without editing a committed file:

```powershell
cd backend
dotnet user-secrets set "Google:ClientId" "<YOUR_CLIENT_ID>"
```

---

## 4. How to confirm it works

1. `npm run verify:cv` — the Google step checks the button renders and that the backend
   answers **401** to a forged ID token.
2. Manually: start the API and the frontend, open `http://localhost:4200/login`, click
   **Continue with Google**.
   - Button visible and clickable → origins are configured, go to step 3.
   - Greyed-out button → `googleClientId` is empty in the environment file.
   - Google error in the console → the origin is missing from step 2.

After a successful sign-in the user lands back on the page they originally asked for, for
example `/cv/create`.