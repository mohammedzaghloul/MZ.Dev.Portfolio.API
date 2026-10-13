import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Output, computed, inject, signal } from '@angular/core';

import { SAMPLE_CV } from '../../models/cv-data.model';
import { DEFAULT_DESIGN } from '../../models/design-settings.model';
import { PERSONAL_DETAIL_LABELS, manifestFor, photoBadgeLabel } from '../../models/template-manifest';
import { CvThumbnailComponent } from '../cv-thumbnail/cv-thumbnail.component';
import { TEMPLATE_IDS, TEMPLATE_INFO, isTemplateReady, pickableTemplateIds } from '../templates';

/**
 * The template picker shown before a CV is created.
 *
 * Each card renders the real template with `SAMPLE_CV`, so what the user picks
 * is exactly what the editor opens with. Choosing a template stores nothing but
 * its id on a new blank CV — no markup is ever copied from here.
 *
 * Clicking a card opens what that template actually offers — photo slot, link
 * limit, which personal details it renders, which sections — read from the
 * same manifest the editor and the renderers use. Choosing a template is a
 * separate, deliberate act behind "Use this template": looking at a layout
 * should never create a resume.
 */
@Component({
  selector: 'app-cv-template-gallery',
  standalone: true,
  imports: [CvThumbnailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-template-gallery.component.html',
  styleUrls: ['./cv-template-gallery.component.css', '../../cv-builder.tokens.css']
})
export class CvTemplateGalleryComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly sample = SAMPLE_CV;
  readonly design = DEFAULT_DESIGN;

  /**
   * Only slots that have a component behind them are offered, so a template
   * that is registered but not yet written never shows as a dead card.
   */
  readonly available = pickableTemplateIds();

  /** The reserved slots, so the layout does not look broken while they wait. */
  readonly reserved = TEMPLATE_IDS.filter((id) => !isTemplateReady(id));

  readonly info = TEMPLATE_INFO;

  /** The template whose details are open, or null when the panel is closed. */
  readonly selectedId = signal<string | null>(null);

  /** Everything the panel shows about the selected template, from its manifest. */
  readonly selected = computed(() => {
    const id = this.selectedId();
    if (!id) return null;
    const manifest = manifestFor(id);
    return {
      id,
      name: this.info[id]?.name ?? manifest.name,
      description: this.info[id]?.description ?? manifest.description,
      photo: manifest.capabilities.photo,
      photoBadge: photoBadgeLabel(id),
      linksMax: manifest.capabilities.links.max,
      details: manifest.capabilities.personalDetails.map((key) =>
        (PERSONAL_DETAIL_LABELS as Record<string, string>)[key] ?? key),
      sections: manifest.capabilities.sections,
    };
  });

  /** The photo capability badge for a template, read from its manifest. */
  photoBadge(id: string): string {
    return photoBadgeLabel(id);
  }

  /** Opens the detail panel for a template. */
  openDetails(id: string): void {
    this.selectedId.set(id);
  }

  closeDetails(): void {
    this.selectedId.set(null);
  }

  /** Fires when the user picks a template; the parent creates the blank CV. */
  @Output() readonly templateChosen = new EventEmitter<string>();

  /** Fires when the user chooses to bring an existing resume instead. */
  @Output() readonly importChosen = new EventEmitter<void>();

  /** Creates a blank CV on the chosen template and opens the editor. */
  use(id: string): void {
    this.closeDetails();
    this.templateChosen.emit(id);
  }
}