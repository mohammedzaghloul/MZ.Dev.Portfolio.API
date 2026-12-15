import { LanguageService } from '../../../core/services/language.service';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { SiteSettingsService } from '../../../core/services/site-settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { GoogleSigninComponent } from '../google-signin/google-signin.component';
import { FacebookSigninComponent } from '../facebook-signin/facebook-signin.component';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';
import { extractApiError } from '../../../core/utils/api-error';

/**
 * Server policy, expressed as a single pattern so the form and the meter cannot
 * drift apart: at least 8 characters, one uppercase letter, one digit, one symbol.
 */
const PASSWORD_RULES = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, GoogleSigninComponent, FacebookSigninComponent, SpinnerComponent],
  templateUrl: './register.component.html'
})
export class RegisterComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly l = inject(LanguageService);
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
    { label: 'Use at least 8 characters.', ar: 'استخدم 8 أحرف على الأقل.', test: (v: string) => v.length >= 8 },
    { label: 'Add an uppercase letter.', ar: 'أضف حرفًا كبيرًا.', test: (v: string) => /[A-Z]/.test(v) },
    { label: 'Add a number.', ar: 'أضف رقمًا.', test: (v: string) => /\d/.test(v) },
    { label: 'Add a symbol.', ar: 'أضف رمزًا.', test: (v: string) => /[^A-Za-z0-9]/.test(v) }
  ];

  /**
   * Drives the four-segment meter. Reports the highest level whose rule is unmet so
   * the label is always the next thing to do, and settles on "Strong" only when
   * every rule passes.
   */
  readonly passwordStrength = computed(() => {
    const value = this.passwordValue();

    if (!value) {
      return { level: 0, label: this.l.pick('8 أحرف على الأقل، وحرف كبير، ورقم، ورمز.', 'At least 8 characters, an uppercase letter, a number and a symbol.') };
    }

    let unmet: string | null = null;

    for (const check of this.passwordChecks) {
      if (!check.test(value)) {
        unmet = this.l.pick(check.ar, check.label);
        break;
      }
    }

    if (!unmet) {
      return { level: 4, label: this.l.pick('كلمة مرور قوية.', 'Strong password.') };
    }

    const passed = this.passwordChecks.filter((c) => c.test(value)).length;

    // 1 of 4 rules met reads as "very weak" (danger), 3 of 4 as "almost there".
    if (passed <= 1) return { level: 1, label: this.l.lang() === 'ar' ? `ضعيفة — ${unmet}` : `Weak — ${unmet.toLowerCase()}` };

    return { level: passed === 2 ? 2 : 3, label: unmet };
  });

  /** Bound from the template's (input) handler so the meter stays reactive. */
  readonly passwordValue = signal<string>('');

  onPasswordInput(event: Event): void {
    this.passwordValue.set((event.target as HTMLInputElement).value);
  }

  /** True while the emailed confirmation link is the next step. */
  readonly pendingVerification = signal<'email' | null>(null);

  get showEmailNotice(): boolean {
    return this.pendingVerification() === 'email';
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
      // so send it that way from the start.
      phoneNumber: phoneNumber.trim().replace(/[\s-]/g, '')
    };

    this.authService.register(registerDto).subscribe({
      next: (res) => {
        this.isLoading.set(false);

        // The server returns a token directly when no verification channel is
        // configured (degraded flow): the account is already active.
        if (res && res.token) {
          this.authService.saveToken(res.token, true);
          this.toast.success(res.message || this.l.pick('حسابك جاهز. أهلًا بك!', 'Your account is ready. Welcome aboard!'));
          this.router.navigate(['/dashboard']);
          return;
        }

        // The only remaining step is the emailed confirmation link.
        this.pendingVerification.set('email');
        this.toast.info(res.message || this.l.pick('تم إنشاء الحساب. تحقق من بريدك لتفعيله.', 'Account created! Check your inbox to activate it.'));
      },
      error: (err) => {
        this.isLoading.set(false);
        // Identity errors arrive as a list ("Username 'x' is already taken",
        // "Passwords must have at least one digit") — surface them all.
        const message = extractApiError(err, this.l.pick('فشل التسجيل. راجع بياناتك وحاول مرة أخرى.', 'Registration failed. Please review your details and try again.'));
        this.toast.error(message);
      }
    });
  }

  backToForm(): void {
    this.pendingVerification.set(null);
  }

  onResendVerificationEmail(): void {
    if (this.isResending()) return;

    this.isResending.set(true);

    this.authService.sendVerificationEmail(this.registerForm.controls.email.value).subscribe({
      next: (res) => {
        this.isResending.set(false);
        const message = res?.message || this.l.pick('أُرسلت رسالة التأكيد. تحقق من بريدك.', 'Verification email sent. Check your inbox.');
        this.toast.success(message);
      },
      error: (err) => {
        this.isResending.set(false);
        const message = extractApiError(err, this.l.pick('تعذر إرسال رسالة التأكيد. حاول لاحقًا.', 'Could not send the verification email. Try again later.'));
        this.toast.error(message);
      }
    });
  }
}
