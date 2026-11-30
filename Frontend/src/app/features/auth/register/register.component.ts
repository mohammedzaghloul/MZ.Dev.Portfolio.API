import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { SiteSettingsService } from '../../../core/services/site-settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { GoogleSigninComponent } from '../google-signin/google-signin.component';
import { FacebookSigninComponent } from '../facebook-signin/facebook-signin.component';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';
import { OtpInputComponent } from '../otp-input/otp-input.component';
import { extractApiError } from '../../../core/utils/api-error';

/**
 * Server policy, expressed as a single pattern so the form and the meter cannot
 * drift apart: at least 8 characters, one uppercase letter, one digit, one symbol.
 */
const PASSWORD_RULES = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, GoogleSigninComponent, FacebookSigninComponent, SpinnerComponent, OtpInputComponent],
  templateUrl: './register.component.html'
})
export class RegisterComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly siteSettings = inject(SiteSettingsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly registerForm = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.maxLength(30)]],
    email: ['', [Validators.required, Validators.email]],
    // Matches the server policy exactly (IdentityServices): 8+ characters with an
    // uppercase letter, a digit and a symbol. Previously the client demanded only
    // 6 chars + a digit, so a user could satisfy the form and be rejected by the API.
    password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(PASSWORD_RULES)]],
    // Optional: the verification code is emailed, so a number is only contact detail.
    phoneNumber: ['', [Validators.pattern(/^\+?[1-9]\d(?:[\s-]?\d){5,13}$/)]]
  });

  readonly otpForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
  });

  readonly isLoading = signal<boolean>(false);
  readonly isResending = signal<boolean>(false);

  /**
   * Admin switch from the dashboard. When it is closed the form is replaced by
   * a closed notice; the API enforces the same rule server-side.
   */
  readonly registrationOpen = signal<boolean>(true);
  readonly showPassword = signal<boolean>(false);

  /**
   * Mirrors the server's password rules so the strength meter can name exactly what
   * is still missing instead of showing a vague "weak".
   */
  private readonly passwordChecks = [
    { label: 'Use at least 8 characters.', test: (v: string) => v.length >= 8 },
    { label: 'Add an uppercase letter.', test: (v: string) => /[A-Z]/.test(v) },
    { label: 'Add a number.', test: (v: string) => /\d/.test(v) },
    { label: 'Add a symbol.', test: (v: string) => /[^A-Za-z0-9]/.test(v) }
  ];

  /**
   * Drives the four-segment meter. Reports the highest level whose rule is unmet so
   * the label is always the next thing to do, and settles on "Strong" only when
   * every rule passes.
   */
  readonly passwordStrength = computed(() => {
    const value = this.passwordValue();

    if (!value) {
      return { level: 0, label: 'At least 8 characters, an uppercase letter, a number and a symbol.' };
    }

    let unmet: string | null = null;

    for (const check of this.passwordChecks) {
      if (!check.test(value)) {
        unmet = check.label;
        break;
      }
    }

    if (!unmet) {
      return { level: 4, label: 'Strong password.' };
    }

    const passed = this.passwordChecks.filter((c) => c.test(value)).length;

    // 1 of 4 rules met reads as "very weak" (danger), 3 of 4 as "almost there".
    if (passed <= 1) return { level: 1, label: `Weak — ${unmet.toLowerCase()}` };

    return { level: passed === 2 ? 2 : 3, label: unmet };
  });

  /** Bound from the template's (input) handler so the meter stays reactive. */
  readonly passwordValue = signal<string>('');

  onPasswordInput(event: Event): void {
    this.passwordValue.set((event.target as HTMLInputElement).value);
  }

  /**
   * What the backend says is still pending after registration: "otp"
   * (show the emailed-code boxes), "email" (show the check-your-inbox panel)
   * or "both" (code boxes plus the email-link reminder).
   */
  readonly pendingVerification = signal<'otp' | 'email' | 'both' | null>(null);

  /** Seconds left before "Resend code" becomes clickable again. */
  readonly resendCooldown = signal<number>(0);
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  get showOtpVerification(): boolean {
    const pending = this.pendingVerification();
    return pending === 'otp' || pending === 'both';
  }

  get showEmailNotice(): boolean {
    const pending = this.pendingVerification();
    return pending === 'email' || pending === 'both';
  }

  ngOnInit(): void {
    this.siteSettings.registrationStatus().subscribe({
      next: (open) => this.registrationOpen.set(open),
      // A failed check must not lock people out: the API still rejects a
      // closed registration, so default to showing the form.
      error: () => this.registrationOpen.set(true)
    });
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((value) => !value);
  }

  private startResendCooldown(seconds = 60): void {
    this.resendCooldown.set(seconds);
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
    }
    this.cooldownTimer = setInterval(() => {
      const next = this.resendCooldown() - 1;
      this.resendCooldown.set(Math.max(0, next));
      if (next <= 0 && this.cooldownTimer) {
        clearInterval(this.cooldownTimer);
        this.cooldownTimer = null;
      }
    }, 1000);
  }

  ngOnDestroy(): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
    }
  }

  onSubmit(): void {
    if (!this.registrationOpen() || this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);

    // getRawValue returns the concrete nonNullable types, so the trims below
    // are safe without null checks.
    const { username, email, password, phoneNumber } = this.registerForm.getRawValue();
    const registerDto = {
      userName: username.trim(),
      email: email.trim().toLowerCase(),
      password,
      // The server stores the number in normalised form (no +, spaces or dashes),
      // and matches it back on the OTP lookup, so send it that way from the start.
      phoneNumber: phoneNumber.trim().replace(/[\s-]/g, '')
    };

    this.authService.register(registerDto).subscribe({
      next: (res) => {
        this.isLoading.set(false);

        // The server returns a token directly when no verification channel is
        // configured (degraded flow): the account is already active.
        if (res && res.token) {
          this.authService.saveToken(res.token, true);
          this.toast.success(res.message || 'Your account is ready. Welcome aboard!');
          this.router.navigate(['/dashboard']);
          return;
        }

        // Otherwise the API tells us exactly what is still pending — show the
        // matching next step instead of always assuming an emailed code.
        const pending: 'otp' | 'email' | 'both' = res?.pendingVerification ?? 'otp';
        this.pendingVerification.set(pending);
        this.otpForm.controls.code.reset();
        this.toast.info(res.message || 'Account created! Complete the verification to continue.');
        if (pending === 'otp' || pending === 'both') {
          this.startResendCooldown();
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        // Identity errors arrive as a list ("Username 'x' is already taken",
        // "Passwords must have at least one digit") — surface them all.
        const message = extractApiError(err, 'Registration failed. Please review your details and try again.');
        this.toast.error(message);
      }
    });
  }

  backToForm(): void {
    this.pendingVerification.set(null);
  }

  onResendOtp(): void {
    if (this.isResending() || this.resendCooldown() > 0) {
      return;
    }

    this.isResending.set(true);

    const email = this.registerForm.controls.email.value.trim().toLowerCase();

    this.authService.resendRegisterOtp(email).subscribe({
      next: (res) => {
        this.isResending.set(false);
        this.toast.success(res?.message || 'A new code has been sent.');
        this.startResendCooldown();
      },
      error: (err) => {
        this.isResending.set(false);
        const message = extractApiError(err, 'Could not resend the code. Please try again.');
        this.toast.error(message);
        if (err?.status !== 429) {
          this.startResendCooldown(30);
        }
      }
    });
  }

  onVerifyOtp(): void {
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);

    const email = this.registerForm.controls.email.value.trim().toLowerCase();
    const code = this.otpForm.controls.code.value;

    this.authService.verifyRegisterOtp({ email, code }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res?.token) {
          this.authService.saveToken(res.token, true);
        }
        this.toast.success(res?.message || 'Email verified. Welcome aboard!');
        setTimeout(() => {
          this.router.navigate(['/dashboard']);
        }, 1500);
      },
      error: (err) => {
        this.isLoading.set(false);
        const message = extractApiError(err, 'That code is invalid or expired. Request a new one.');
        this.toast.error(message);
      }
    });
  }

  onResendVerificationEmail(): void {
    if (this.isResending()) return;

    this.isResending.set(true);

    this.authService.sendVerificationEmail(this.registerForm.controls.email.value).subscribe({
      next: (res) => {
        this.isResending.set(false);
        const message = res?.message || 'Verification email sent. Check your inbox.';
        this.toast.success(message);
      },
      error: (err) => {
        this.isResending.set(false);
        const message = extractApiError(err, 'Could not send the verification email. Try again later.');
        this.toast.error(message);
      }
    });
  }
}
