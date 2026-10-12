import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  PLATFORM_ID,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { extractApiError } from '../../../core/utils/api-error';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }): void;
          renderButton(element: HTMLElement, options: Record<string, unknown>): void;
        };
      };
    };
  }
}

/**
 * Renders the official Google Identity Services button and exchanges the returned
 * ID-token credential for the application's JWT.
 *
 * Why the real button rather than a styled imitation
 * --------------------------------------------------
 * The GSI iframe is cross-origin and cannot be restyled from the page, and Google's
 * branding rules require the button to be Google's own. So the button they render is
 * used verbatim — wrapped in a white pill so it sits correctly on the dark card and
 * lines up with the primary action above it. What the page owns is the container:
 * width, alignment, the divider, and the loading state.
 *
 * Renders nothing until a client id is configured, so the auth pages stay clean
 * before the Google credential is set up.
 */
@Component({
  selector: 'app-google-signin',
  standalone: true,
  imports: [SpinnerComponent],
  template: `
    @if (available() || iconOnly()) {
      @if (!iconOnly()) {
        <div class="gs-divider" aria-hidden="true">
          <span class="gs-or">or</span>
        </div>
      }

      <!--
        The wrapper is a white surface because the GSI iframe paints its own
        transparent background; giving it a white host is what makes the button
        read as one crisp, official-looking control against the dark card.
      -->
      <div class="gs-shell" [class.is-busy]="busy()" [class.is-disabled]="disabled()"
           [class.icon-mode]="iconOnly()" [attr.aria-disabled]="disabled() || busy()"
           [attr.inert]="disabled() || busy() ? '' : null">
        @if (available()) {
          <div #host class="gs-host" [style.maxWidth.px]="hostWidth()"></div>
        } @else {
          <span class="gs-fallback-icon" role="img"
                aria-label="Google sign-in unavailable in this local environment"
                title="Configure a Google OAuth client ID to enable sign-in">
            <span aria-hidden="true">G</span>
          </span>
        }

        @if (busy()) {
          <div class="gs-busy" role="status" aria-live="polite">
            <app-spinner [size]="18" />
            @if (!iconOnly()) {
              <span>Signing you in…</span>
            }
          </div>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: block; }

    .gs-divider {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      margin: 1.15rem 0 1rem;
      color: var(--muted, #9c836d);
      font-size: 0.78rem;
      font-weight: 500;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    .gs-divider::before,
    .gs-divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: linear-gradient(
        90deg,
        transparent,
        rgba(var(--accent-rgb, 217, 160, 102), 0.28),
        transparent
      );
    }

    /*
      The GSI iframe renders its own white button. We only provide the container
      with a subtle shadow — no extra background or padding that would create
      a double-border effect.
    */
    .gs-shell {
      position: relative;
      display: flex;
      justify-content: center;
      border-radius: 12px;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.22);
      transition: box-shadow 0.25s ease, transform 0.25s ease;
    }

    .gs-shell:hover:not(.is-busy):not(.icon-mode) {
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3);
      transform: translateY(-1px);
    }

    .gs-host {
      width: 100%;
      min-height: 44px;
      overflow: hidden;
      border-radius: 12px;
    }

    /* Icon-only mode: no white pill — the official circular G icon stands
       alone next to the Facebook icon. */
    .gs-shell.icon-mode {
      background: transparent;
      box-shadow: none;
      padding: 0;
    }

    /*
      GSI markup is authored for content-box, but the app-wide border-box reset
      leaks into its dynamically-created DOM and collapses the 18px G-logo box
      under its 10px padding (logo renders 0x0). Restore Google's assumption.
    */
    .gs-host ::ng-deep * { box-sizing: content-box; }

    /* Icon-only mode keeps the button transparent: just the coloured G on the
       page background — no white circle, outline ring or shadow. */
    .gs-host ::ng-deep .nsm7Bb-HzV7m-LgbsSe {
      background: transparent !important;
      box-shadow: none !important;
      border: none !important;
    }

    .gs-fallback-icon {
      display: flex;
      width: 40px;
      height: 40px;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: transparent;
      opacity: 0.78;
    }

    .gs-fallback-icon span {
      background: conic-gradient(
        from -45deg,
        #4285f4 0deg 90deg,
        #34a853 90deg 180deg,
        #fbbc05 180deg 250deg,
        #ea4335 250deg 315deg,
        #4285f4 315deg 360deg
      );
      background-clip: text;
      color: transparent;
      font-family: Arial, sans-serif;
      font-size: 30px;
      font-weight: 700;
      line-height: 1;
      -webkit-background-clip: text;
    }

    .gs-shell.icon-mode .gs-host {
      min-height: 0;
      border-radius: 50%;
    }

    .gs-shell.icon-mode .gs-busy {
      border-radius: 50%;
      min-width: 40px;
      min-height: 40px;
      background: transparent;
    }

    /* Disable the control while the credential is being exchanged, so a double
       click cannot fire two sign-in requests. */
    .gs-shell.is-busy,
    .gs-shell.is-disabled { pointer-events: none; opacity: 0.6; }

    .gs-busy {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.6rem;
      border-radius: 9px;
      background: #ffffff;
      color: #3c4043;
      font-size: 0.88rem;
      font-weight: 600;
    }
  `]
})
export class GoogleSigninComponent implements OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly toast = inject(ToastService);
  private readonly host = viewChild<ElementRef<HTMLDivElement>>('host');

  /** Disables the button while the host form is submitting. */
  readonly disabled = input<boolean>(false);

  /**
   * Icon-only mode: renders Google's official circular "G" icon (GSI
   * type:'icon') instead of the full button, for side-by-side social icons.
   */
  readonly iconOnly = input<boolean>(false);

  /** Human-readable failure message for the host page to display. */
  readonly error = output<string>();

  readonly available = signal<boolean>(!!environment.googleClientId);
  readonly busy = signal<boolean>(false);

  /**
   * Width passed to renderButton, in pixels. Kept in a signal so the host element
   * can be given a max-width that the iframe then matches exactly — without it the
   * button defaults to ~320px and sits narrower than the field above it.
   */
  readonly hostWidth = signal(360);

  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private bootstrapped = false;
  private initialized = false;
  private warnedNoClientId = false;
  private renderFailureNotified = false;

  constructor() {
    // Watching the viewChild signal instead of relying only on ngAfterViewInit:
    // when dev-server HMR replaces the component view, the query re-resolves and
    // this effect re-fires, so the GSI button recovers instead of vanishing.
    effect(() => {
      const host = this.host();

      if (!environment.googleClientId) {
        this.available.set(false);
        if (!this.warnedNoClientId) {
          this.warnedNoClientId = true;
          console.warn(
            'Google sign-in is unavailable because environment.googleClientId is empty. ' +
            'See AUTH_SETUP.md for the setup steps.'
          );
        }
        return;
      }

      this.available.set(true);

      if (!isPlatformBrowser(this.platformId) || !host || this.bootstrapped) {
        return;
      }
      this.bootstrapped = true;
      this.bootstrap(host.nativeElement);
    });
  }

  private bootstrap(hostEl: HTMLDivElement): void {
    // Track the card's width so the button always fills it, and re-render when it
    // changes meaningfully (a rotated phone, a resized window).
    this.resizeObserver = new ResizeObserver((entries) => {
      const width = Math.round(entries[0]?.contentRect.width ?? 0);
      if (width > 0 && Math.abs(width - this.hostWidth()) > 8) {
        this.zone.run(() => this.hostWidth.set(width));
      }
    });
    this.resizeObserver.observe(hostEl);

    // The GSI script is loaded with async defer from index.html, so it may not
    // have executed yet — and even once `window.google` exists, renderButton can
    // silently no-op while the script is still finishing its own setup. Keep
    // polling until a button is actually present in the host, with a cap.
    let attempts = 0;
    let renderAttempted = false;
    const tryRender = () => {
      const rendered = () =>
        hostEl.querySelector('[role="button"], iframe') !== null;

      if (!rendered() && !renderAttempted && window.google?.accounts?.id) {
        renderAttempted = true;
        try {
          this.renderButton(hostEl);
        } catch {
          renderAttempted = false;
        }
      }

      if (rendered()) {
        return;
      }

      if (++attempts > 40) {
        console.warn('Google Identity Services button did not render; the Google button stays hidden.');
        if (!this.renderFailureNotified) {
          this.renderFailureNotified = true;
          this.toast.error('Google sign-in could not load. Check your connection and try again.');
        }
        return;
      }

      this.pollTimer = setTimeout(tryRender, 200);
    };

    this.zone.runOutsideAngular(tryRender);
  }

  ngOnDestroy(): void {
    if (this.pollTimer !== null) {
      clearTimeout(this.pollTimer);
    }

    this.resizeObserver?.disconnect();
  }

  private renderButton(hostEl: HTMLDivElement): void {
    const google = window.google;

    if (!google) {
      return;
    }

    if (!this.initialized) {
      google.accounts.id.initialize({
        client_id: environment.googleClientId,
        callback: (response) => this.zone.run(() => this.onCredential(response.credential))
      });
      this.initialized = true;
    }

    // Fill the white pill exactly, so the button shares edges with the submit
    // button above it instead of floating at a fixed width.
    const measured = Math.round(hostEl.getBoundingClientRect().width);
    const width = measured > 0 ? measured : this.hostWidth();

    // Clear the host element before rendering to avoid duplicate iframes
    hostEl.innerHTML = '';

    // Icon-only mode: Google's official circular "G" (fixed 40px, no width).
    if (this.iconOnly()) {
      google.accounts.id.renderButton(hostEl, {
        type: 'icon',
        theme: 'outline',
        size: 'large',
        shape: 'circle'
      });
      return;
    }

    google.accounts.id.renderButton(hostEl, {
      // The official white outline button: white surface, grey hairline border,
      // the coloured G, and the "Continue with Google" wording every major site
      // uses. `color_scheme: 'light'` is explicit so the iframe cannot inherit a
      // dark scheme from the page and render the grey variant that looked wrong
      // before.
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'rectangular',
      text: 'continue_with',
      logo_alignment: 'left',
      color_scheme: 'light',
      width
    });

    // After the iframe loads, re-measure and re-render if the width drifted.
    // The ResizeObserver can fire before the iframe settles, causing a mismatch.
    setTimeout(() => {
      const finalWidth = Math.round(hostEl.getBoundingClientRect().width);
      if (finalWidth > 0 && Math.abs(finalWidth - width) > 8) {
        this.zone.run(() => {
          this.hostWidth.set(finalWidth);
          this.renderButton(hostEl);
        });
      }
    }, 500);
  }

  private onCredential(idToken: string): void {
    if (this.busy()) {
      return;
    }

    this.busy.set(true);
    this.error.emit('');

    this.authService.loginWithGoogle(idToken).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.toast.success(res?.message || 'Signed in with Google. Welcome!');
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.busy.set(false);
        const message = extractApiError(err, 'Google sign-in failed. Please try again or use email and password.');
        this.error.emit(message);
        this.toast.error(message);
      }
    });
  }
}
