import { LanguageService } from '../../../core/services/language.service';
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { GoogleSigninComponent } from '../google-signin/google-signin.component';
import { FacebookSigninComponent } from '../facebook-signin/facebook-signin.component';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';
import { extractApiError } from '../../../core/utils/api-error';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, GoogleSigninComponent, FacebookSigninComponent, SpinnerComponent],
  templateUrl: './login.component.html'
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly l = inject(LanguageService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly toast = inject(ToastService);

  /** Which panel is visible: credentials or forgot-password. */
  readonly view = signal<'login' | 'forgot'>('login');

  ngOnInit(): void {
    // Language and direction are a global, app-wide decision: src/index.html
    // declares dir="rtl" lang="ar" and PublicSiteComponent keeps it that way.
    // This page used to force dir="ltr" lang="en" on <html>, which flipped the
    // whole document the moment it opened and left it flipped on the way out.
    // The English copy still reads left-to-right because the template wraps its
    // own content in <div dir="ltr">, so nothing global needs changing here.
  }

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    // No client-side length/complexity rule: accounts created before the 8-char
    // policy must still be able to sign in, and the server is the real judge.
    password: ['', [Validators.required]]
  });

  readonly forgotForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]]
  });

  readonly isLoading = signal<boolean>(false);
  readonly isResending = signal<boolean>(false);
  readonly showPassword = signal<boolean>(false);
  readonly rememberMe = signal<boolean>(true);

  /** True when the API rejected the login because the email is unconfirmed. */
  readonly needsEmailVerification = signal<boolean>(false);

  togglePasswordVisibility(): void {
    this.showPassword.update((value) => !value);
  }

  openForgotPassword(): void {
    this.forgotForm.controls.email.setValue(this.loginForm.controls.email.value);
    this.needsEmailVerification.set(false);
    this.view.set('forgot');
  }

  backToLogin(): void {
    this.needsEmailVerification.set(false);
    this.view.set('login');
  }

  /** After signing in, return the user to the page the guard redirected from. */
  private navigateAfterLogin(): void {
    const raw = this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';
    // Only follow in-app paths — never an absolute URL injected via the query.
    const target = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/dashboard';
    this.router.navigateByUrl(target);
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.needsEmailVerification.set(false);
    this.isLoading.set(true);

    // Trim the email — a trailing space from mobile autocorrect fails lookups.
    const email = this.loginForm.controls.email.value.trim().toLowerCase();
    this.loginForm.controls.email.setValue(email);

    this.authService.login({ email, password: this.loginForm.controls.password.value }).subscribe({
      next: (res) => {
        this.isLoading.set(false);

        // Sign-in is a single step: the API returns the JWT with the login
        // response, so there is no emailed code to wait for.
        if (res && res.token) {
          this.authService.saveToken(res.token, this.rememberMe());
          this.toast.success(res.message || this.l.pick('تم تسجيل الدخول. أهلًا بعودتك!', 'Signed in successfully. Welcome back!'));
          this.navigateAfterLogin();
          return;
        }

        this.toast.error(this.l.pick('فشل تسجيل الدخول. حاول مرة أخرى.', 'Sign-in failed. Please try again.'));
      },
      error: (err) => {
        this.isLoading.set(false);
        const message = extractApiError(err, this.l.pick('البريد أو كلمة المرور غير صحيحة. حاول مرة أخرى.', 'Invalid email or password. Please try again.'));
        this.toast.error(message);
        if (/verify your email/i.test(message)) {
          this.needsEmailVerification.set(true);
        }
        // A locked-out account needs a different next step than a typo.
        if (/temporarily locked/i.test(message)) {
          this.toast.warning(this.l.pick('انتظر بضع دقائق قبل المحاولة مرة أخرى.', 'Wait a few minutes before trying again.'));
        }
      }
    });
  }

  onResendVerificationEmail(): void {
    if (this.isResending()) return;

    this.isResending.set(true);

    this.authService.sendVerificationEmail(this.loginForm.controls.email.value).subscribe({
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

  onForgotPassword(): void {
    if (this.forgotForm.invalid) {
      this.forgotForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);

    const email = this.forgotForm.controls.email.value.trim().toLowerCase();
    this.forgotForm.controls.email.setValue(email);

    this.authService.forgotPassword(email).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.toast.success(this.l.pick('إن كان الحساب موجودًا فقد أرسلنا رسالة إعادة التعيين.', 'Password reset email sent if the account exists.'));
      },
      error: (err) => {
        this.isLoading.set(false);
        const message = extractApiError(err, this.l.pick('تعذر إرسال رسالة إعادة التعيين. حاول لاحقًا.', 'Could not send the reset email. Try again later.'));
        this.toast.error(message);
      }
    });
  }
}
