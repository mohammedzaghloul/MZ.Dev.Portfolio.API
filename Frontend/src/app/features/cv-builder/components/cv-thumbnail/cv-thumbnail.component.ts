import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  AfterViewInit,
  ViewEncapsulation,
  computed,
  inject,
  input,
  signal
} from '@angular/core';
import { NgComponentOutlet } from '@angular/common';

import { CvData } from '../../models/cv-data.model';
import { DEFAULT_DESIGN, DesignSettings } from '../../models/design-settings.model';
import { PAGE_WIDTH } from '../../models/cv-fit';
import { CV_TEMPLATES } from '../templates';

/**
 * The one thumbnail, used by My CVs, the Templates gallery and the editor's
 * template picker.
 *
 * Why it does not reuse `CvPreviewComponent`: the preview is built to fill a
 * pane and to be *scrolled and zoomed*. Reusing it for a thumbnail therefore
 * imports a scroll container into every card (the native scrollbars seen in
 * the gallery), and its fit-scale depends on a measured pane that a card does
 * not really have. Here the A4 page is scaled to an explicit pixel size,
 * clipped by the box that holds it, and never scrolls.
 *
 * The scale is `boxWidth / PAGE_WIDTH`, so the page is always exactly as wide
 * as its box: no leak, no leftover strip, no column that a too-wide card can
 * stretch.
 */
@Component({
  selector: 'app-cv-thumbnail',
  standalone: true,
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.Emulated,
  template: `
    <div class="cv-thumb" #box [attr.data-scale]="scale().toFixed(4)">
      @if (visible()) {
        <div class="cv-thumb__host">
          @if (renderer(); as component) {
            <ng-container
              *ngComponentOutlet="
                component;
                inputs: { data: data(), design: design(), scale: scale(), templateId: templateId() }
              " />
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      /* The clip is the whole point: it is what stops an oversized page from
         painting outside its card and stretching the grid column. */
      .cv-thumb {
        position: relative;
        width: 100%;
        aspect-ratio: 794 / 1123;
        overflow: hidden;
        contain: layout paint;
        pointer-events: none;
        background: #fff;
      }

      .cv-thumb__host {
        position: absolute;
        top: 0;
        left: 0;
        transform-origin: top left;
      }

      /* Nothing inside a thumbnail may scroll: a scrollbar in a 240px card is
         both a visual defect and a stray focusable/scrollable box. */
      .cv-thumb__host ::ng-deep * {
        overflow: visible !important;
        scrollbar-width: none;
      }
      .cv-thumb__host ::ng-deep *::-webkit-scrollbar {
        display: none;
      }
    `
  ]
})
export class CvThumbnailComponent implements AfterViewInit, OnDestroy {
  /** The document to draw. */
  readonly data = input.required<CvData>();

  /** Which template slot to render. */
  readonly templateId = input<string>('classic');

  /** The saved design. */
  readonly design = input<DesignSettings>(DEFAULT_DESIGN);

  /**
   * Scale until the first measurement lands.
   *
   * Deliberately small rather than 1: a first paint at scale 1 is what let the
   * unscaled 794px page escape its card before the observer ran.
   */
  static readonly DEFAULT_SCALE = 0.2;

  readonly scale = signal(CvThumbnailComponent.DEFAULT_SCALE);

  /** Off-screen cards are not rendered at all until they scroll close. */
  readonly visible = signal(false);

  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);

  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;

  /** The component that renders this template, if it is registered. */
  readonly renderer = computed(() => CV_TEMPLATES[this.templateId()] ?? CV_TEMPLATES['classic']);

  ngAfterViewInit(): void {
    // Measured outside Angular: a resize fires on every frame of a window drag,
    // and change detection for each one is what makes a grid of cards feel heavy.
    this.zone.runOutsideAngular(() => {
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver((entries) => {
          const width = entries[0]?.contentRect.width ?? 0;
          if (width > 0) {
            this.zone.run(() => this.applyWidth(width));
          }
        });
        this.resizeObserver.observe(this.hostRef.nativeElement);
      }

      if (typeof IntersectionObserver !== 'undefined') {
        this.intersectionObserver = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
              this.zone.run(() => this.visible.set(true));
              this.intersectionObserver?.disconnect();
              this.intersectionObserver = null;
            }
          },
          // A little lead-in, so a card is drawn before it is scrolled to.
          { rootMargin: '200px' }
        );
        this.intersectionObserver.observe(this.hostRef.nativeElement);
      }
    });

    // First measure straight from the element: a ResizeObserver is not
    // guaranteed to deliver an initial event promptly, and in a headless
    // browser it may not fire at all.
    this.applyWidth(this.hostRef.nativeElement.clientWidth);
    if (typeof IntersectionObserver === 'undefined') this.visible.set(true);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
  }

  /** Scales the A4 page to exactly the width of its box. */
  private applyWidth(width: number): void {
    const next = Math.max(0.01, width / PAGE_WIDTH);
    if (Math.abs(next - this.scale()) < 0.0001) return;
    this.scale.set(next);
  }
}