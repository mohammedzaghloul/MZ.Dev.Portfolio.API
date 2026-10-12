import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Self-contained ring spinner sized by the caller. Replaces the ad-hoc
 * .ld-ring spans so loading states look identical everywhere.
 */
@Component({
  selector: 'app-spinner',
  standalone: true,
  template: `
    <span
      class="spinner"
      role="status"
      aria-label="Loading"
      [style.width.px]="size()"
      [style.height.px]="size()"
      [style.border-width.px]="borderWidth()"
    ></span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .spinner {
      display: inline-block;
      vertical-align: middle;
      border-style: solid;
      border-color: rgba(var(--accent-rgb), 0.25);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spinner-rotate 0.8s linear infinite;
    }

    @keyframes spinner-rotate {
      to { transform: rotate(360deg); }
    }
  `]
})
export class SpinnerComponent {
  readonly size = input<number>(20);

  readonly borderWidth = computed(() => Math.max(2, Math.round(this.size() / 10)));
}
