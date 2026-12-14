import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  effect,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { LoadingService } from '../../../core/services/loading.service';

/**
 * Indeterminate progress bar pinned to the top of the viewport while any HTTP
 * request is in flight. Waits briefly before appearing so fast requests do
 * not make it flicker.
 */
@Component({
  selector: 'app-loading-bar',
  standalone: true,
  template: `<div #bar class="loading-bar" [class.visible]="visible()"><span class="loading-thumb"></span></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .loading-bar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      z-index: 10001;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.25s ease;
    }

    .loading-bar.visible {
      opacity: 1;
    }

    .loading-thumb {
      display: block;
      height: 100%;
      width: 40%;
      border-radius: 0 3px 3px 0;
      /* One flat bar in the theme accent. It was a blue-to-lighter-blue gradient
         with a coloured glow, which is the only place on the site that used a
         shadow as light. */
      background: var(--accent, #0f766e);
      animation: loading-sweep 1.1s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }

    @keyframes loading-sweep {
      0% { transform: translateX(-100%); }
      100% { transform: translateX(350%); }
    }
  `]
})
export class LoadingBarComponent implements OnDestroy {
  private readonly loading = inject(LoadingService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly bar = viewChild.required<ElementRef<HTMLDivElement>>('bar');

  readonly visible = signal(false);

  private revealTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const active = this.loading.isActive();

      if (this.revealTimer !== null) {
        clearTimeout(this.revealTimer);
        this.revealTimer = null;
      }

      if (active && isPlatformBrowser(this.platformId)) {
        this.revealTimer = setTimeout(() => this.visible.set(true), 250);
      } else {
        this.visible.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.revealTimer !== null) {
      clearTimeout(this.revealTimer);
    }
  }
}
