import { LanguageService } from '../../../core/services/language.service';
import { Component, OnInit, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DOCUMENT } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { extractApiError } from '../../../core/utils/api-error';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';

/**
 * Server policy, identical to RegisterDto.Password and the register form:
 * 8+ characters with an uppercase letter, a digit and a symbol.
 */
const PASSWORD_RULES = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, SpinnerComponent],
  templateUrl: './reset-password.component.html'
})
export class ResetPasswordComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly l = inject(LanguageService);
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  // Lifecycle hooks are not injection contexts, so the DestroyRef is captured
  // here rather than relying on the parameterless takeUntilDestroyed().
  private readonly destroyRef = inject(DestroyRef);

  readonly email = signal('');
  readonly token = signal('');
  readonly isLoading = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly successMsg = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    // Was minLength(6) with no complexity rule, so a reset could set a password the
    // registration form would have refused — and weaker than the server now demands.
    password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(PASSWORD_RULES)]],
    confirmPassword: ['', [Validators.required]]
  }, { validators: this.passwordMatchValidator });

  /** Bound from the template so the strength meter stays reactive. */
  readonly passwordValue = signal('');

  onPasswordInput(event: Event): void {
    this.passwordValue.set((event.target as HTMLInputElement).value);
  }

  /** Same rules as the register form, so the meter reads identically on both pages. */
  private readonly passwordChecks = [
    { label: 'Use at least 8 characters.', ar: 'استخدم 8 أحرف على الأقل.', test: (v: string) => v.length >= 8 },
    { label: 'Add an uppercase letter.', ar: 'أضف حرفًا كبيرًا.', test: (v: string) => /[A-Z]/.test(v) },
    { label: 'Add a number.', ar: 'أضف رقمًا.', test: (v: string) => /\d/.test(v) },
    { label: 'Add a symbol.', ar: 'أضف رمزًا.', test: (v: string) => /[^A-Za-z0-9]/.test(v) }
  ];

  readonly strength = computed(() => {
    const value = this.passwordValue();

    if (!value) {
      return { level: 0, label: this.l.pick('8 أحرف على الأقل، وحرف كبير، ورقم، ورمز.', 'At least 8 characters, an uppercase letter, a number and a symbol.') };
    }

    const failed = this.passwordChecks.find((check) => !check.test(value));
    const unmet = failed ? this.l.pick(failed.ar, failed.label) : undefined;

    if (!unmet) {
      return { level: 4, label: this.l.pick('كلمة مرور قوية.', 'Strong password.') };
    }

    const passed = this.passwordChecks.filter((c) => c.test(value)).length;

    if (passed <= 1) return { level: 1, label: this.l.lang() === 'ar' ? `ضعيفة — ${unmet}` : `Weak — ${unmet.toLowerCase()}` };

    return { level: passed === 2 ? 2 : 3, label: unmet };
  });

  private passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password');
    const confirmPassword = control.get('confirmPassword');
    if (password && confirmPassword && password.value !== confirmPassword.value) {
      return { passwordMismatch: true };
    }
    return null;
  }

  ngOnInit(): void {
    // See LoginComponent: <html>'s dir/lang belong to the app shell (index.html
    // declares rtl/ar). Forcing ltr/en here flipped the whole document on open
    // and never restored it; the template's own dir="ltr" keeps this English
    // copy reading correctly without touching the global attribute.

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const email = params.get('email') ?? '';
      const token = params.get('token') ?? '';
      this.email.set(email);
      this.token.set(token);

      if (!email || !token) {
        this.errorMsg.set(this.l.pick('رابط إعادة التعيين غير مكتمل. اطلب رابطًا جديدًا من صفحة تسجيل الدخول.', 'This reset link is incomplete. Request a new one from the sign-in page.'));
      }
    });
  }

  togglePasswordVisibility(field: 'password' | 'confirmPassword'): void {
    if (field === 'password') {
      this.showPassword.update(value => !value);
      return;
    }

    this.showConfirmPassword.update(value => !value);
  }

  onSubmit(): void {
    if (this.form.invalid || !this.email() || !this.token()) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMsg.set(null);
    this.successMsg.set(null);
    this.isLoading.set(true);

    this.authService.resetPassword({
      email: this.email().trim().toLowerCase(),
      token: this.token(),
      newPassword: this.form.controls.password.value
    }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.successMsg.set(res?.message || this.l.pick('تم تحديث كلمة المرور. ننقلك إلى تسجيل الدخول…', 'Password updated. Taking you to sign in…'));
        setTimeout(() => this.router.navigate(['/login']), 2000);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMsg.set(extractApiError(err, this.l.pick('تعذر تعيين كلمة المرور. اطلب رابطًا جديدًا.', 'We could not reset your password. Request a new link.')));
      }
    });
  }
}
