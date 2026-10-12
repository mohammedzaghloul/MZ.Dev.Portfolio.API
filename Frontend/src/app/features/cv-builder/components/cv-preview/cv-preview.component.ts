import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  NgZone,
  OnDestroy,
  Output,
  computed,
  inject,
  input,
  signal
} from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { CvData } from '../../models/cv-data.model';
import { DEFAULT_DESIGN, DesignSettings } from '../../models/design-settings.model';
import { PAGE_HEIGHT, PAGE_WIDTH, fitScale } from '../../models/cv-fit';
import { CV_TEMPLATES } from '../templates';

/**
 * The one place the CV page is shown inside the app.
 *
 * Gallery thumbnails, the editor's live pane, the public page and the print
 * route all render the very same template component through here, so there is
 * no second copy of a layout to keep in sync.
 *
 * Two things happen here and nowhere else:
 *  - the sheet is scaled to fit whatever box it is given (never past 1:1), and
 *  - the real content height is measured so the editor can warn about a CV that
 *    will not fit on a single page.
 *
 * Measurement reads `scrollHeight` of the page element itself. The page is a
 * fixed 1123px box with `overflow: hidden`, and a CSS transform does not change
 * layout, so that value is the unscaled natural height of the content — exactly
 * what decides whether the CV is one page or two.
 */
@Component({
  selector: 'app-cv-preview',
  standalone: true,
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./cv-preview.component.css', '../../cv-builder.tokens.css'],
  templateUrl: './cv-preview.component.html'
})
export class CvPreviewComponent implements AfterViewInit, OnDestroy {
  /**
   * These are signal inputs, not `@Input()` properties, and that is load-bearing.
   *
   * `renderer` and `scale` below are `computed()`s. A computed only tracks the
   * *signals* read inside it — reading a plain class property registers no
   * dependency at all, so the value is computed once and then cached forever.
   * With `@Input()` fields that made both of them stale: changing the template
   * did not re-render it, and the editor's zoom buttons moved the percentage
   * label without ever resizing the sheet. As signal inputs, each read is a
   * tracked dependency and both recompute when the value they depend on changes.
   */

  /** The structured CV to render. */
  readonly data = input.required<CvData>();

  /**
   * Which template slot to render. Unknown ids fall back to `classic`.
   *
   * A plain string rather than the `TemplateId` union so a test fixture
   * template can be rendered without the production type knowing it exists.
   */
  readonly templateId = input<string>('classic');

  /** The saved design. Defaults reproduce the reference look. */
  readonly design = input<DesignSettings>(DEFAULT_DESIGN);

  /**
   * `fit` scales the sheet to the available box. `fixed` renders at 1:1, which
   * is what the print route and the PDF exporter need.
   */
  readonly mode = input<'fit' | 'fixed'>('fit');

  /**
   * Forces a specific scale instead of fitting the pane.
   *
   * Used by the gallery and the list thumbnails, which want a fixed frame
   * rather than one that responds to the container.
   */
  readonly scaleOverride = input<number | null>(null);

  /** Emits whenever the natural content height changes. */
  @Output() readonly overflowChange = new EventEmitter<boolean>();

  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly zone = inject(NgZone);

  readonly PAGE_WIDTH = PAGE_WIDTH;
  readonly PAGE_HEIGHT = PAGE_HEIGHT;

  private resizeObserver: ResizeObserver | null = null;
  private measureFrame = 0;

  /** Pane size in CSS pixels; zero until the first observer callback. */
  readonly paneSize = signal({ width: 0, height: 0 });

  /** The scale handed to the template. */
  readonly scale = computed(() => {
    const forced = this.scaleOverride();
    if (forced != null && forced > 0) return forced;
    if (this.mode() === 'fixed') return 1;

    const { width, height } = this.paneSize();
    if (!width || !height) return 1;
    return fitScale(width, height);
  });

  /** The component that actually renders this template, if it is written yet. */
  readonly renderer = computed(() => CV_TEMPLATES[this.templateId()] ?? CV_TEMPLATES['classic']);

  /** True when the CV does not fit on one A4 page at the current settings. */
  readonly overflows = signal(false);

  ngAfterViewInit(): void {
    // Measured once up front rather than waiting for the observer's first
    // callback. A ResizeObserver is not guaranteed to deliver an initial event
    // promptly, and in a headless browser it may not fire at all — which would
    // leave the sheet stuck at 1:1, overflowing the pane it is supposed to fit.
    this.measurePane();
    this.observePane();
    this.scheduleMeasure();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.measureFrame) cancelAnimationFrame(this.measureFrame);
  }

  /**
   * Re-measures after the next render. Called by the editor whenever the data
   * or the design changes, so the warning tracks what the user is typing.
   */
  refresh(): void {
    this.scheduleMeasure();
  }

  private observePane(): void {
    if (typeof ResizeObserver === 'undefined') return;

    // Measured outside Angular: a resize callback fires on every frame of a
    // drag, and running change detection for each one is what makes a preview
    // feel heavy.
    this.zone.runOutsideAngular(() => {
      this.resizeObserver = new ResizeObserver((entries) => {
        const box = entries[0]?.contentRect;
        if (!box) return;

        this.zone.run(() => {
          this.applyPaneSize(box.width, box.height);
          this.scheduleMeasure();
        });
      });

      this.resizeObserver.observe(this.hostRef.nativeElement);
    });
  }

  /** Reads the host element's box directly and applies it. */
  private measurePane(): void {
    const rect = this.hostRef.nativeElement.getBoundingClientRect();
    this.applyPaneSize(rect.width, rect.height);
  }

  /** Writes a new pane size, skipping the update when nothing changed. */
  private applyPaneSize(width: number, height: number): void {
    const current = this.paneSize();
    if (current.width === width && current.height === height) return;

    this.paneSize.set({ width, height });
  }

  private scheduleMeasure(): void {
    if (typeof requestAnimationFrame === 'undefined') {
      this.measure();
      return;
    }
    if (this.measureFrame) return;

    // Coalesce to one measurement per frame: a burst of editor updates
    // (autosave, a paste, a slider drag) costs exactly one layout read.
    this.measureFrame = requestAnimationFrame(() => {
      this.measureFrame = 0;
      this.measure();
    });
  }

  private measure(): void {
    const page = this.hostRef.nativeElement.querySelector('.page') as HTMLElement | null;
    if (!page) return;

    const overflows = page.scrollHeight > PAGE_HEIGHT + 1;
    if (overflows !== this.overflows()) {
      this.overflows.set(overflows);
      this.overflowChange.emit(overflows);
    }
  }
}