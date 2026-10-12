import { ChangeDetectionStrategy, Component, EventEmitter, Output } from '@angular/core';

import { SAMPLE_CV } from '../../models/cv-data.model';
import { DEFAULT_DESIGN } from '../../models/design-settings.model';
import { CvPreviewComponent } from '../cv-preview/cv-preview.component';
import { TEMPLATE_IDS, TEMPLATE_INFO, TemplateId, isTemplateReady, readyTemplateIds } from '../templates';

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
   * Only slots that have a component behind them are offered. `template2` and
   * `template3` are registered but empty, so they stay out of the gallery
   * until a template is actually written for them.
   */
  readonly available = readyTemplateIds();

  /** The reserved slots, so the layout does not look broken while they wait. */
  readonly reserved = TEMPLATE_IDS.filter((id) => !isTemplateReady(id));

  readonly info = TEMPLATE_INFO;

  /** Fires when the user picks a template; the parent creates the blank CV. */
  @Output() readonly templateChosen = new EventEmitter<TemplateId>();

  /** Fires when the user chooses to bring an existing resume instead. */
  @Output() readonly importChosen = new EventEmitter<void>();

  /** Creates a blank CV on the chosen template and opens the editor. */
  use(id: TemplateId): void {
    this.templateChosen.emit(id);
  }
}
