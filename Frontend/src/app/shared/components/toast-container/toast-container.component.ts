import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" [class]="'toast-' + toast.type" [attr.role]="toast.type === 'error' ? 'alert' : 'status'">
          <i class="fas toast-icon"
             [class.fa-circle-check]="toast.type === 'success'"
             [class.fa-circle-exclamation]="toast.type === 'error'"
             [class.fa-triangle-exclamation]="toast.type === 'warning'"
             [class.fa-circle-info]="toast.type === 'info'"
             aria-hidden="true"></i>
          <span class="toast-message">{{ toast.message }}</span>
          <button type="button" class="toast-close" (click)="toastService.dismiss(toast.id)" aria-label="Dismiss notification">
            <i class="fas fa-xmark" aria-hidden="true"></i>
          </button>
          <span class="toast-progress" [style.animation-duration.ms]="toast.duration"></span>
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .toast-stack {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 10000;
      display: flex;
      flex-direction: column-reverse;
      gap: 10px;
      width: min(380px, calc(100vw - 36px));
      pointer-events: none;
    }

    @media (max-width: 768px) {
      .toast-stack {
        bottom: 20px;
        right: 16px;
        left: 16px;
        width: auto;
      }
    }

    .toast {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px 14px;
      border-radius: 14px;
      background: color-mix(in srgb, var(--surface, #08121E) 92%, transparent);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, 0.09);
      box-shadow: 0 14px 40px rgba(0, 0, 0, 0.45);
      color: var(--text, #e8eff5);
      font-size: 0.9rem;
      line-height: 1.5;
      overflow: hidden;
      pointer-events: auto;
      animation: toast-in 0.35s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .toast-icon {
      margin-top: 2px;
      font-size: 1rem;
      flex-shrink: 0;
    }

    .toast-message {
      flex: 1;
      overflow-wrap: anywhere;
    }

    .toast-close {
      flex-shrink: 0;
      border: 0;
      background: transparent;
      color: var(--muted, #64748b);
      cursor: pointer;
      font-size: 0.85rem;
      padding: 2px 4px;
      border-radius: 6px;
      transition: color 0.2s ease, background 0.2s ease;
    }

    .toast-close:hover {
      color: var(--text, #fff);
      background: rgba(255, 255, 255, 0.08);
    }

    .toast-success { border-left: 3px solid var(--success, #22d3a5); }
    .toast-success .toast-icon { color: var(--success, #22d3a5); }

    .toast-error { border-left: 3px solid var(--danger, #f43f5e); }
    .toast-error .toast-icon { color: var(--danger, #f43f5e); }

    .toast-info { border-left: 3px solid var(--accent, #2196f3); }
    .toast-info .toast-icon { color: var(--accent, #2196f3); }

    .toast-warning { border-left: 3px solid #f59e0b; }
    .toast-warning .toast-icon { color: #f59e0b; }

    .toast-progress {
      position: absolute;
      left: 0;
      bottom: 0;
      height: 2.5px;
      width: 100%;
      transform-origin: left;
      background: currentColor;
      opacity: 0.35;
      animation-name: toast-countdown;
      animation-timing-function: linear;
      animation-fill-mode: forwards;
    }

    .toast-success .toast-progress { color: var(--success, #22d3a5); }
    .toast-error .toast-progress { color: var(--danger, #f43f5e); }
    .toast-info .toast-progress { color: var(--accent, #2196f3); }
    .toast-warning .toast-progress { color: #f59e0b; }

    @keyframes toast-in {
      from { opacity: 0; transform: translateY(20px) scale(0.96); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes toast-countdown {
      from { transform: scaleX(1); }
      to { transform: scaleX(0); }
    }

    @media (prefers-reduced-motion: reduce) {
      .toast { animation: none; }
      .toast-progress { animation: none; opacity: 0; }
    }
  `]
})
export class ToastContainerComponent {
  protected readonly toastService = inject(ToastService);

}
