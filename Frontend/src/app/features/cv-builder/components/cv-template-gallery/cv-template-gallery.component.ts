import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Output, computed, inject, signal } from '@angular/core';

import { CvData, SAMPLE_CV } from '../../models/cv-data.model';
import { DEFAULT_EXECUTIVE_PHOTO } from '../../models/default-person-photo';
import { DEFAULT_DESIGN, DesignSettings, defaultAccentForTemplate } from '../../models/design-settings.model';
import { CvThumbnailComponent } from '../cv-thumbnail/cv-thumbnail.component';
import { TEMPLATE_IDS, TEMPLATE_INFO, isTemplateReady, pickableTemplateIds } from '../templates';

export type TemplateCategory = 'all' | 'simple' | 'modern' | 'creative';

/**
 * Authentic FlowCV Template Gallery & Modal Component.
 *
 * Recreates the exact layout from FlowCV:
 * - Category filter pills (All templates, Simple, Modern, Creative) + Import button
 * - Clean document cards with uppercase captions (CLASSIC CLEAR, ATLANTIC BLUE, MERCURY FLOW)
 * - Two-column details modal dialog with live preview, feature checklist, and CTA.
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

  sampleFor(id: string): CvData {
    if (id === 'template4') {
      return {
        ...this.sample,
        photo: {
          url: DEFAULT_EXECUTIVE_PHOTO,
          shape: 'circle'
        }
      };
    }
    return this.sample;
  }

  readonly activeCategory = signal<TemplateCategory>('all');
  readonly available = pickableTemplateIds();
  readonly reserved = TEMPLATE_IDS.filter((id) => !isTemplateReady(id));
  readonly info = TEMPLATE_INFO;

  readonly selectedId = signal<string | null>(null);

  /** Maps templates to their FlowCV style uppercase titles */
  templateName(id: string): string {
    switch (id) {
      case 'classic': return 'CLASSIC ATS';
      case 'template2': return 'ATLANTIC BLUE';
      case 'template3': return 'MERCURY FLOW';
      case 'template4': return 'EXECUTIVE BAR';
      default: return (this.info[id]?.name || id).toUpperCase();
    }
  }

  /** Provides the signature design for each template preview so colors are authentic and non-black. */
  templateDesign(id: string): DesignSettings {
    return {
      ...this.design,
      accent: defaultAccentForTemplate(id)
    };
  }

  templateCategory(id: string): TemplateCategory {
    switch (id) {
      case 'classic': return 'simple';
      case 'template2': return 'modern';
      case 'template3': return 'creative';
      case 'template4': return 'modern';
      default: return 'all';
    }
  }

  readonly filteredTemplates = computed(() => {
    const cat = this.activeCategory();
    if (cat === 'all') return this.available;
    return this.available.filter((id) => this.templateCategory(id) === cat);
  });

  readonly selected = computed(() => {
    const id = this.selectedId();
    if (!id) return null;
    return {
      id,
      name: this.templateName(id),
      description: 'Each template has been crafted with care to make designing your resume an absolute breeze for you.',
    };
  });

  openDetails(id: string): void {
    this.selectedId.set(id);
  }

  closeDetails(): void {
    this.selectedId.set(null);
  }

  @Output() readonly templateChosen = new EventEmitter<string>();
  @Output() readonly importChosen = new EventEmitter<void>();

  use(id: string): void {
    this.closeDetails();
    this.templateChosen.emit(id);
  }
}