import { ChangeDetectionStrategy, Component, EventEmitter, Output } from '@angular/core';

import { SAMPLE_CV } from '../../models/cv-data.model';
import { DEFAULT_DESIGN } from '../../models/design-settings.model';
import { photoBadgeLabel } from '../../models/template-manifest';
import { CvPreviewComponent } from '../cv-preview/cv-preview.component';
import { TEMPLATE_IDS, TEMPLATE_INFO, isTemplateReady, readyTemplateIds } from '../templates';

/** Gallery thumbnails sit in the same 143x202 frame as the list. */
const THUMB_SCALE = 0.18;

/**
 * The template picker shown before a CV is created.
 *
 * Each card renders the real template with `SAMPLE_CV`, so what the user picks
 * is exactly what the editor opens with. Choosing a template stores nothing but
 * its id on a new blank CV — no markup is ever copied from here.
 */
@Component({
  selector: 'app-cv-template-gallery',
  standalone: true,
  imports: [CvPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-template-gallery.component.html',
  styleUrls: ['./cv-template-gallery.component.css', '../../cv-builder.tokens.css']
})
export class CvTemplateGalleryComponent {
  readonly sample = SAMPLE_CV;
  readonly design = DEFAULT_DESIGN;
  readonly thumbScale = THUMB_SCALE;

  /**
   * Only slots that have a component behind them are offered, so a template
   * that is registered but not yet written never shows as a dead card.
   */
  readonly available = readyTemplateIds();

  /** The reserved slots, so the layout does not look broken while they wait. */
  readonly reserved = TEMPLATE_IDS.filter((id) => !isTemplateReady(id));

  readonly info = TEMPLATE_INFO;

  /** The photo capability badge for a template, read from its manifest. */
  photoBadge(id: string): string {
    return photoBadgeLabel(id);
  }

  /**
   * Fires when the user picks a template; the parent creates the blank CV.
   *
   * A plain string so a registered test fixture can be chosen without the
   * production `TemplateId` union growing to know about it.
   */
  @Output() readonly templateChosen = new EventEmitter<string>();

  /** Fires when the user chooses to bring an existing resume instead. */
  @Output() readonly importChosen = new EventEmitter<void>();

  /** Creates a blank CV on the chosen template and opens the editor. */
  use(id: string): void {
    this.templateChosen.emit(id);
  }
}
