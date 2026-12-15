import { LanguageService } from '../../../core/services/language.service';
import { Component, OnInit, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { extractApiError } from '../../../core/utils/api-error';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [CommonModule, RouterLink, SpinnerComponent],
  templateUrl: './verify-email.component.html'
})
export class VerifyEmailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  readonly l = inject(LanguageService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  // Lifecycle hooks are not injection contexts, so the DestroyRef is captured
  // here rather than relying on the parameterless takeUntilDestroyed().
  private readonly destroyRef = inject(DestroyRef);

  readonly status = signal<'loading' | 'success' | 'error'>('loading');
  readonly message = signal('');

  ngOnInit(): void {
    this.message.set(this.l.pick('نتحقق من بريدك الإلكتروني...', 'Verifying your email...'));
    // See LoginComponent: <html>'s dir/lang belong to the app shell (index.html
    // declares rtl/ar). Forcing ltr/en here flipped the whole document on open
    // and never restored it; the template's own dir="ltr" keeps this English
    // copy reading correctly without touching the global attribute.

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const userId = params.get('userId');
      const token = params.get('token');

      if (!userId || !token) {
        this.status.set('error');
        this.message.set(this.l.pick('رابط التأكيد غير صالح أو منتهي.', 'The verification link is invalid or expired.'));
        return;
      }

      this.authService.verifyEmail(userId, token).subscribe({
        next: (res) => {
          this.status.set('success');
          this.message.set(res?.message || this.l.pick('تم تأكيد بريدك الإلكتروني.', 'Your email has been verified successfully.'));
          setTimeout(() => this.router.navigate(['/login']), 2000);
        },
        error: (err) => {
          this.status.set('error');
          this.message.set(extractApiError(err, this.l.pick('تعذر تأكيد بريدك الإلكتروني. اطلب رابطًا جديدًا.', 'Unable to verify your email. Please request a new link.')));
        }
      });
    });
  }
}
