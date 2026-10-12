import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { getApiBaseUrl } from '../constants/api-url';

const isBrowser = typeof window !== 'undefined';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly baseUrl = getApiBaseUrl();

  readonly token = signal<string | null>(isBrowser ? AuthService.readStoredToken() : null);
  readonly userId = signal<string | null>(isBrowser ? localStorage.getItem('ld_userId') : null);
  readonly role = signal<string | null>(isBrowser ? localStorage.getItem('ld_role') : null);
  readonly isLoggedIn = signal<boolean>(!!this.token());

  readonly isAdmin = signal<boolean>(isBrowser ? localStorage.getItem('ld_role') === 'Admin' : false);

  /**
   * "Remember me" decides where the session lives: localStorage survives
   * browser restarts, sessionStorage dies with the tab. Both are checked on
   * startup so an unchecked session still survives client-side navigation.
   */
  private static readStoredToken(): string | null {
    return localStorage.getItem('ld_token') ?? sessionStorage.getItem('ld_token');
  }

  login(dto: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Login`, dto);
  }

  verifyLoginOtp(dto: { email: string; code: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Verify-Login`, dto).pipe(
      tap(res => {
        if (res && res.token) {
          this.saveToken(res.token);
        }
      })
    );
  }

  resendLoginOtp(email: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Resend-Login-Otp`, { email });
  }

  resendRegisterOtp(phoneNumber: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Resend-Register-Otp`, { phoneNumber });
  }

  /**
   * Exchanges a Google Identity Services credential (ID token) for the app's JWT.
   * The backend validates the token with Google, then signs the user in — creating
   * the account on first use.
   */
  loginWithGoogle(idToken: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Google`, { idToken }).pipe(
      tap(res => {
        if (res && res.token) {
          this.saveToken(res.token);
        }
      })
    );
  }

  /**
   * Temporary Facebook login: sends the FB SDK user access token to the
   * backend, which validates it with Graph API. AppId placeholder replaced later.
   */
  loginWithFacebook(accessToken: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Facebook`, { accessToken }).pipe(
      tap(res => {
        if (res && res.token) {
          this.saveToken(res.token);
        }
      })
    );
  }

  /**
   * Step 2 of Facebook sign-in when no email was shared: pairs the one-time
   * linkToken with a user-typed email. Returns needsVerification — the client
   * must show the check-inbox step, not a session.
   */
  completeFacebookRegistration(dto: { linkToken: string; email: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Facebook/Complete`, dto);
  }

  register(dto: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Register`, dto);
  }

  verifyPhone(dto: { phoneNumber: string; code: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Verify-Phone`, dto).pipe(
      tap(res => {
        if (res && res.token) {
          this.saveToken(res.token);
        }
      })
    );
  }

  verifyEmail(userId: string, token: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/OAuth/Confirm-Email`, {
      params: { userId, token }
    });
  }

  /** Asks the API to re-send the account-confirmation email. */
  sendVerificationEmail(email: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/Send-Verification-Email`, { email });
  }

  forgotPassword(email: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/ForgotPassword`, { email });
  }

  resetPassword(dto: { email: string; token: string; newPassword: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/OAuth/ResetPassword`, dto);
  }

  logout(): void {
    this.token.set(null);
    this.userId.set(null);
    this.role.set(null);
    this.isLoggedIn.set(false);
    this.isAdmin.set(false);
    if (isBrowser) {
      for (const storage of [localStorage, sessionStorage]) {
        storage.removeItem('ld_token');
        storage.removeItem('ld_userId');
        storage.removeItem('ld_role');
      }
    }
  }

  /**
   * Decodes the payload segment of a JWT. Handles both base64url (RFC 7515) and
   * plain base64, and decodes UTF-8 correctly, since `atob` alone produces mojibake
   * for non-Latin characters in claims such as a user's name.
   */
private decodeJwtPayload(token: string): string {
    const segment = token.split('.')[1] ?? '';
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const binary = atob(padded);

    // Rebuild the UTF-8 string from the byte string atob() returns.
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  /**
   * Persists a JWT and decodes its claims into the session signals. Public so
   * flows that receive a token directly (the degraded no-OTP login, Google
   * sign-in) can establish the session without duplicating the decoding.
   */
  saveToken(t: string, remember = true): void {
    this.token.set(t);
    if (isBrowser) {
      // Clear the other storage first so switching the checkbox between
      // sessions never leaves two conflicting copies of the session.
      sessionStorage.removeItem('ld_token');
      localStorage.removeItem('ld_token');
      (remember ? localStorage : sessionStorage).setItem('ld_token', t);
    }
    try {
      // Decode JWT safely. The payload is base64url encoded, so the URL-safe
      // alphabet ('-' and '_') has to be mapped back to standard base64 and
      // the padding restored, otherwise atob() throws on ~1 in 6 real tokens.
      const payload = JSON.parse(this.decodeJwtPayload(t));
      const NAMEID_LONG = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier';
      const ROLE_LONG = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
      const extracted = payload.nameid || payload[NAMEID_LONG] || payload.sub || null;
      const uid = (extracted && extracted !== 'null') ? extracted : null;
      if (uid) {
        this.userId.set(uid);
        if (isBrowser) {
          localStorage.setItem('ld_userId', uid);
        }
      } else {
        this.userId.set(null);
        if (isBrowser) {
          localStorage.removeItem('ld_userId');
        }
      }

      // The role claim gates the admin area, so it is read once alongside the id.
      const ROLE_SHORT = 'role';
      const role = payload[ROLE_LONG] || payload[ROLE_SHORT] || null;
      if (role && role !== 'null') {
        this.role.set(role);
        this.isAdmin.set(role === 'Admin');
        if (isBrowser) {
          localStorage.setItem('ld_role', role);
        }
      } else {
        this.role.set(null);
        this.isAdmin.set(false);
        if (isBrowser) {
          localStorage.removeItem('ld_role');
        }
      }
    } catch {
      this.userId.set(null);
      this.role.set(null);
      this.isAdmin.set(false);
      if (isBrowser) {
        localStorage.removeItem('ld_userId');
        localStorage.removeItem('ld_role');
      }
    }
    this.isLoggedIn.set(true);
  }
}
