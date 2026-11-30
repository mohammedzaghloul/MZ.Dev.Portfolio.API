import { isPlatformBrowser, DOCUMENT } from '@angular/common';
import {
  Component,
  NgZone,
  PLATFORM_ID,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { extractApiError } from '../../../core/utils/api-error';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';

declare global {
  interface Window {
    FB?: {
      init(params: { appId: string; cookie: boolean; xfbml: boolean; version: string }): void;
      login(cb: (r: { authResponse?: { accessToken: string; grantedScopes?: string } | null; status: string }) => void, opts?: { scope: string; auth_type?: string; return_scopes?: boolean }): void;
    };
    fbAsyncInit?: () => void;
  }
}

/**
 * Facebook sign-in button with an email fallback. When Facebook shares no
 * email address (e.g. phone-based accounts), the backend returns a one-time
 * linkToken and this component shows a "Complete your registration" step that
 * collects the email, creates the account linked by Facebook ID, and asks the
 * user to verify the inbox before signing in.
 */
@Component({
  selector: 'app-facebook-signin',
  standalone: true,
  imports: [SpinnerComponent, FormsModule],
  template: `
    @if (available()) {
      <div class="fb-shell" [class.is-busy]="busy()">
        <button type="button" class="fb-btn" [class.icon-only]="iconOnly()"
                [attr.aria-label]="iconOnly() ? 'Continue with Facebook' : null"
                (click)="signIn()" [disabled]="busy() || disabled() || needsEmail()">
          @if (busy()) {
            <app-spinner [size]="18" />
            @if (!iconOnly()) {
              <span>Signing you in…</span>
            }
          } @else {
            <svg class="fb-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
            @if (!iconOnly()) {
              <span>Continue with Facebook</span>
            }
          }
        </button>
      </div>

      @if (needsEmail()) {
        <div class="fb-complete" role="dialog" aria-label="Complete your registration">
          <h3 class="fb-complete-title">Complete your registration</h3>
          <p class="fb-complete-sub">
            Facebook name: <strong>{{ fbName() }}</strong><br>
            Facebook did not share an email address, so please provide one.
          </p>
          <label class="fb-label" for="fb-email">Email</label>
          <input id="fb-email" type="email" class="fb-input" [(ngModel)]="pendingEmail"
                 placeholder="you@example.com" autocomplete="email" [disabled]="completing()" />
          <div class="fb-complete-actions">
            <button type="button" class="fb-continue" (click)="complete()" [disabled]="completing()">
              @if (completing()) {
                <app-spinner [size]="16" />
                <span>Creating…</span>
              } @else {
                <span>Continue</span>
              }
            </button>
            <button type="button" class="fb-cancel" (click)="cancelComplete()" [disabled]="completing()">
              Cancel
            </button>
          </div>
        </div>
      }

    }
  `,
  styles: [`
    :host { display: block; margin-top: 0.75rem; }
    .fb-shell { display: flex; justify-content: center; }
    /* White sibling of the official Google button: same height, radius and
       hairline border, with the official blue badge + dark text. */
    .fb-btn {
      width: 100%;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      border: 1px solid #dadce0;
      border-radius: 12px;
      background: #ffffff;
      color: #3c4043;
      font-size: 0.875rem;
      font-weight: 500;
      letter-spacing: 0.01em;
      cursor: pointer;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.22);
      transition: background 0.2s ease, box-shadow 0.25s ease;
    }
    .fb-btn:hover:not(:disabled) {
      background: #f7f8f8;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3);
    }
    .fb-btn:disabled { opacity: 0.7; cursor: not-allowed; }
    .fb-logo { width: 20px; height: 20px; flex-shrink: 0; }

    /* Icon-only mode: transparent — just the blue f glyph on the page
       background, matching the Google icon (no white circle, border or shadow). */
    .fb-btn.icon-only {
      width: 40px;
      height: 40px;
      min-height: 0;
      padding: 0;
      gap: 0;
      border-radius: 50%;
      background: transparent;
      border: none;
      box-shadow: none;
    }
    /* Same hover treatment as the Google icon next to it. */
    .fb-btn.icon-only:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.07);
      box-shadow: none;
      opacity: 1;
    }
    .fb-shell.is-busy { pointer-events: none; }

    .fb-complete {
      margin-top: 0.85rem;
      padding: 1rem 1.1rem 1.1rem;
      border-radius: 14px;
      background: rgba(0, 0, 0, 0.28);
      border: 1px solid rgba(var(--accent-rgb, 217, 160, 102), 0.22);
    }
    .fb-complete-title {
      margin: 0 0 0.4rem;
      color: var(--accent3, #ffd9a8);
      font-size: 1rem;
      font-weight: 800;
    }
    .fb-complete-sub {
      margin: 0 0 0.8rem;
      color: var(--text-dim, #c9b69f);
      font-size: 0.85rem;
      line-height: 1.6;
    }
    .fb-complete-sub strong { color: var(--text, #fff); }
    .fb-label {
      display: block;
      margin-bottom: 0.35rem;
      color: var(--text-dim, #c9b69f);
      font-size: 0.8rem;
      font-weight: 600;
    }
    .fb-input {
      width: 100%;
      box-sizing: border-box;
      height: 3rem;
      padding: 0 1rem;
      background: rgba(0, 0, 0, 0.28);
      border: 1px solid rgba(var(--accent-rgb, 217, 160, 102), 0.20);
      border-radius: 12px;
      color: var(--text, #fff);
      font-size: 0.92rem;
      outline: none;
    }
    .fb-input:focus {
      border-color: var(--accent, #d9a066);
      box-shadow: 0 0 0 4px rgba(var(--accent-rgb, 217, 160, 102), 0.14);
    }
    .fb-complete-actions {
      display: flex;
      gap: 0.6rem;
      margin-top: 0.85rem;
    }
    .fb-continue {
      flex: 1;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      border: 0;
      border-radius: 12px;
      background: #1877f2;
      color: #fff;
      font-size: 0.9rem;
      font-weight: 700;
      cursor: pointer;
    }
    .fb-continue:disabled { opacity: 0.7; cursor: not-allowed; }
    .fb-cancel {
      min-height: 44px;
      padding: 0 1rem;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 12px;
      background: transparent;
      color: var(--muted, #9c836d);
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
    }
  `]
})
export class FacebookSigninComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly toast = inject(ToastService);
  private readonly doc = inject(DOCUMENT);

  readonly disabled = input<boolean>(false);
  readonly error = output<string>();

  /**
   * Icon-only mode: circular 40px icon button (matches Google's official
   * circular icon) instead of the full-width button, for side-by-side icons.
   */
  readonly iconOnly = input<boolean>(false);

  readonly busy = signal(false);
  readonly available = signal<boolean>(!!environment.facebookAppId);
  readonly isConfigured = signal<boolean>(
    !!environment.facebookAppId && environment.facebookAppId !== 'TEMP_FACEBOOK_APP_ID'
  );

  /** Second step: collect an email when Facebook shared none. */
  readonly needsEmail = signal(false);
  readonly fbName = signal('');
  readonly pendingEmail = signal('');
  readonly completing = signal(false);
  private linkToken = '';

  private sdkLoaded = false;

  signIn(): void {
    if (this.busy() || !isPlatformBrowser(this.platformId)) return;
    if (!this.isConfigured()) {
      const msg = 'Facebook sign-in is not configured yet (temporary App ID).';
      this.error.emit(msg);
      this.toast.error(msg);
      return;
    }
    this.busy.set(true);
    this.error.emit('');

    this.ensureSdk()
      .then(() => this.zone.runOutsideAngular(() => {
        window.FB!.login((r) => {
          this.zone.run(() => {
            const token = r.authResponse?.accessToken;
            if (!token) {
              this.busy.set(false);
              this.error.emit('Facebook sign-in was cancelled.');
              return;
            }
            this.authService.loginWithFacebook(token).subscribe({
              next: (res) => {
                this.busy.set(false);
                // No email shared: show the complete-registration step.
                if (res?.needsEmail) {
                  this.linkToken = res.linkToken || '';
                  this.fbName.set(res.name || 'Facebook user');
                  this.pendingEmail.set('');
                  this.needsEmail.set(true);
                  return;
                }
                this.toast.success(res?.message || 'Signed in with Facebook. Welcome!');
                this.router.navigate(['/dashboard']);
              },
              error: (err) => {
                this.busy.set(false);
                const message = extractApiError(err, 'Facebook sign-in failed. Please try again.');
                this.error.emit(message);
                this.toast.error(message);
              }
            });
          });
        }, { scope: 'public_profile,email', auth_type: 'rerequest', return_scopes: true });
      }))
      .catch(() => {
        this.busy.set(false);
        const message = 'Facebook SDK failed to load. Check your connection and App ID.';
        this.error.emit(message);
        this.toast.error(message);
      });
  }

  complete(): void {
    const email = this.pendingEmail().trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.toast.error('Enter a valid email address.');
      return;
    }
    if (!this.linkToken) {
      this.toast.error('This registration link has expired. Please press the Facebook button again.');
      return;
    }
    this.completing.set(true);

    this.authService.completeFacebookRegistration({ linkToken: this.linkToken, email }).subscribe({
      next: (res) => {
        this.completing.set(false);
        this.needsEmail.set(false);
        const message = res?.message || 'Account created. Please check your email and click the verification link.';
        this.toast.success(message);
      },
      error: (err) => {
        this.completing.set(false);
        this.toast.error(extractApiError(err, 'Could not complete registration. Please try again.'));
      }
    });
  }

  cancelComplete(): void {
    this.needsEmail.set(false);
    this.linkToken = '';
  }

  private ensureSdk(): Promise<void> {
    if (this.sdkLoaded && window.FB) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const appId = environment.facebookAppId;
      window.fbAsyncInit = () => {
        window.FB!.init({ appId, cookie: true, xfbml: false, version: 'v21.0' });
        this.sdkLoaded = true;
        resolve();
      };
      const existing = this.doc.getElementById('facebook-jssdk');
      if (existing) {
        if (window.FB) { this.sdkLoaded = true; resolve(); }
        return;
      }
      const s = this.doc.createElement('script');
      s.id = 'facebook-jssdk';
      s.src = 'https://connect.facebook.net/en_US/sdk.js';
      s.async = true;
      s.defer = true;
      s.onload = () => { /* fbAsyncInit fires automatically */ };
      s.onerror = () => reject(new Error('sdk load failed'));
      this.doc.head.appendChild(s);
      setTimeout(() => { if (!this.sdkLoaded && !window.FB) reject(new Error('sdk timeout')); }, 8000);
    });
  }
}
